import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import mysql from "mysql2/promise";

const sourcePath = resolve(process.env.SQLITE_SOURCE || "data/imboni.sqlite");
if (!existsSync(sourcePath)) {
  throw new Error(`SQLite source database not found: ${sourcePath}`);
}

const source = new DatabaseSync(sourcePath, { readOnly: true });
const destination = await mysql.createConnection({
  host: process.env.MYSQL_HOST || "127.0.0.1",
  port: Number(process.env.MYSQL_PORT || 3306),
  database: process.env.MYSQL_DATABASE || "kora_control_room",
  user: process.env.MYSQL_USER || "kora_app",
  password: process.env.MYSQL_PASSWORD || "",
});

try {
  const [counts] = await destination.query(`
    SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM service_activity) AS activity
  `);
  if (Number(counts[0].users) || Number(counts[0].activity)) {
    throw new Error("Migration stopped because MySQL already has accounts or activity. Back up both databases and migrate into an empty Kora database.");
  }

  const users = source.prepare("SELECT id, name, email, password_hash, preferred_language, created_at FROM users ORDER BY id").all();
  const categories = source.prepare("SELECT id, name_en, name_kin FROM categories ORDER BY id").all();
  const services = source.prepare(`
    SELECT id, category_id, title_en, title_kin, requirements_en, requirements_kin,
      fee_rwf, processing_days, irembo_url, verification_status, updated_at
    FROM service_catalogue ORDER BY id
  `).all();
  const activity = source.prepare(`
    SELECT id, user_id, service_id, action, created_at
    FROM service_activity ORDER BY id
  `).all();

  await destination.beginTransaction();
  for (const category of categories) {
    await destination.execute(
      "INSERT INTO categories (id, name_en, name_kin) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_kin = VALUES(name_kin)",
      [category.id, category.name_en, category.name_kin],
    );
  }
  for (const service of services) {
    await destination.execute(`
      INSERT INTO service_catalogue
        (id, category_id, title_en, title_kin, requirements_en, requirements_kin, fee_rwf, processing_days, irembo_url, verification_status, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE category_id = VALUES(category_id), title_en = VALUES(title_en),
        title_kin = VALUES(title_kin), requirements_en = VALUES(requirements_en),
        requirements_kin = VALUES(requirements_kin), fee_rwf = VALUES(fee_rwf),
        processing_days = VALUES(processing_days), irembo_url = VALUES(irembo_url),
        verification_status = VALUES(verification_status), updated_at = VALUES(updated_at)
    `, [
      service.id, service.category_id, service.title_en, service.title_kin, service.requirements_en,
      service.requirements_kin, service.fee_rwf, service.processing_days, service.irembo_url,
      service.verification_status, service.updated_at,
    ]);
  }
  for (const user of users) {
    await destination.execute(`
      INSERT INTO users (id, name, email, password_hash, preferred_language, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [user.id, user.name, user.email, user.password_hash, user.preferred_language, user.created_at]);
  }
  for (const item of activity) {
    await destination.execute(`
      INSERT INTO service_activity (id, user_id, service_id, action, created_at)
      VALUES (?, ?, ?, ?, ?)
    `, [item.id, item.user_id, item.service_id, item.action, item.created_at]);
  }
  await destination.commit();
  console.log(`Migrated ${users.length} accounts, ${categories.length} catalogue categories, ${services.length} catalogue records, and ${activity.length} service-history records.`);
  console.log("Active sign-in sessions were not copied; users must sign in again.");
  console.log("The SQLite database was opened read-only and has not been changed.");
} catch (error) {
  await destination.rollback();
  throw error;
} finally {
  source.close();
  await destination.end();
}
