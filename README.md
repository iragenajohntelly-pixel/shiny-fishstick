# Kora | Business Control Room

Kora is a React, TypeScript, and Vite dashboard prototype for reviewing example financial, sales and marketing, operations, team, and strategic-growth indicators. Every figure and activity shown in the dashboard is synthetic sample data. The prototype is not connected to a business, accounting, customer, staff, or other live system and must not be used to make operational or financial decisions.

## Run locally

Requirements: Node.js 22.13+, npm, and XAMPP with MySQL/MariaDB.

```bash
npm install
npm run build
```

1. Start **MySQL** in the XAMPP Control Panel.
2. In phpMyAdmin, import `database/mysql-schema.sql`. This creates the `kora_control_room` database and application tables.
3. Create a dedicated local MySQL account in phpMyAdmin or the MySQL console; do not use the MySQL root account for the app. For example, in the MySQL console, create a unique password and grant only database access:

   ```sql
   CREATE USER 'kora_app'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-long-unique-password';
   GRANT SELECT, INSERT, UPDATE, DELETE ON kora_control_room.* TO 'kora_app'@'127.0.0.1';
   ```

4. Copy `.env.example` to `.env` and set `MYSQL_USER` and `MYSQL_PASSWORD` to that database account. Keep `.env` private; it is ignored by Git.
5. To migrate existing Imboni accounts and catalogue history, back up `data/imboni.sqlite` and run `npm run db:migrate-sqlite` once against an empty Kora account/history database. The source SQLite file is opened read-only. User passwords remain hashed; active sessions are not migrated, so users must sign in again. Do not run this migration repeatedly.
6. To enable account-created email notifications, configure `GMAIL_USER`, `GMAIL_APP_PASSWORD`, and `GMAIL_NOTIFY_TO` in `.env`. Use a Google App Password, never your normal Gmail password. The message contains no account name, email, password, financial details, or application data. Without all three values, signup still works and reports that notifications are not configured.
7. For an existing database, import `database/migrations/20261112_add_master_class_registrations.sql` in phpMyAdmin. For a new database, the table is included in `database/mysql-schema.sql`.
8. For earlier Kora-stored Digital Master Class applications, set `MASTER_CLASS_ADMIN_EMAILS` in `.env` to the comma-separated email address(es) of existing Kora organizer accounts. Only those signed-in accounts can review or delete those earlier applications. New registrations use the published Google Form linked from Kora.
9. Start the app with `npm run dev` and open `http://127.0.0.1:5173`. In Windows PowerShell, use `npm.cmd` commands if script execution policy blocks `npm`.

## Dashboard prototype

- Review synthetic revenue, pipeline, operating-margin, and satisfaction indicators.
- Change the chart's displayed time period and explore the financial, sales, operations, team, and growth sections.
- Export a CSV containing clearly illustrative sample metrics.
- Create, review, and delete account-private financial entries, sales opportunities, operational tasks, team workstreams, and growth goals under **My business data**. Values entered there are stored in MySQL; use team roles instead of employee names and do not enter customer personal details.
- Review the Controller Qualification Form overview and continue to the original Google Form. Kora does not receive or store application answers or uploaded files.
- Open the Digital Master Class page to review topics and continue to the published Google registration form. New responses are collected in the owner’s Google Forms account and are not copied into Kora’s MySQL database. Earlier Kora-stored applications remain available to configured organizers.
- Use the responsive navigation on smaller screens.

Dashboard overview values, charts, activity, and sample team labels remain illustrative and are not calculated from the MySQL business records. Do not treat them as your actual performance. Account passwords are stored as scrypt hashes; sessions use an HttpOnly cookie. User-entered business records are filtered by the signed-in account.

The Controller Qualification page summarizes the external form's questions and links to Google Forms. Application answers and files are submitted directly to the form owner, not to Kora. The original form says account details may be recorded when uploading a file and submitting, and that response copies are emailed to the owner. Review the current Google Form privacy notice before sharing sensitive business or contact details.

New Digital Master Class registrations are submitted directly to the published Google Form. Response data is held by Google Forms under the owner’s Google account; it is not synchronized to Kora’s MySQL database. New-response email notifications are enabled for the form owner; manage them under **Responses → More options → Get email notifications for new responses**. The organizer can review responses in the Google Form editor. Earlier Kora-stored applications remain in `master_class_registrations` and are available only to accounts in the `MASTER_CLASS_ADMIN_EMAILS` allowlist. Do not collect sensitive personal information in free-text fields.

## Existing demo components

The optional migration source `data/imboni.sqlite` and `database/schema.sql` belong to the earlier Imboni demo. Current account, session, catalogue-history, and Kora business-record APIs use MySQL.

The separate `voting/` folder contains a local Flask demonstration of a registration, sign-in, age-eligibility, and one-time sample ballot flow. It is not connected to Kora. Candidate names and ballot records are synthetic; this is not an official voting service or secure election system.

To run the voting demo locally, install Flask with `python -m pip install -r voting/requirements.txt`, then start it with `python voting/app.py`. Open `http://127.0.0.1:5000`. Accounts must be at least 18 years old to open or submit a ballot; age is checked on the server. Candidate names and votes are synthetic examples stored in `voting/voting.sqlite3`. To run its tests, use `python -m unittest discover -s voting -p "test_*.py"`. Before any deployment, configure a strong `FLASK_SECRET_KEY`, enable HTTPS and secure cookies with `COOKIE_SECURE=true`, and obtain appropriate security, privacy, accessibility, and legal reviews.

## Railway deployment preparation

The app now includes a Dockerfile for Railway. The untracked `render.yaml` in this workspace belongs to an earlier SQLite demo; do not deploy this MySQL app from that Render configuration. Railway's MySQL service is private by default. Never enable its public TCP proxy for the app. Railway's standard MySQL service is a single node; enable backups before accepting real registrations or business records. Follow Railway's current [MySQL guide](https://docs.railway.com/databases/mysql), [Dockerfile guide](https://docs.railway.com/builds/dockerfiles), [variable reference](https://docs.railway.com/variables/reference), and [healthcheck guide](https://docs.railway.com/deployments/healthchecks), and review plan, backup, and data-location terms in your Railway account.

This deployment starts with a **new empty cloud database**. It does not copy local Kora accounts, financial records, class applications, the SQLite demo, or Gmail credentials. Production mode adds HTTPS-only session cookies, strict same-origin checks for writes, security headers, asynchronous password hashing, and basic per-IP request limits. Keep this app at one server replica until its in-memory request limits are replaced with a shared rate limiter. The current custom account system is suitable only for a controlled prototype/beta with synthetic or low-risk records; it has no email verification or password reset and is not an audited production identity/financial system. Do not enter real financial, customer, staff, citizen, or otherwise sensitive data. Obtain security, privacy, retention, and legal review before broader use.

### Prepare the Railway project

1. Push the reviewed app code to a GitHub branch; do not include `.env` or any local database/backups. In Railway, create a project from that GitHub repository and add a separate **MySQL** service. Railway will detect the Dockerfile and `npm start`; set the app service healthcheck path to `/api/health`. Add a public domain for the app only after the database and application variables are configured. Do not create a public database TCP proxy.
2. Link the Railway project and install/use Railway CLI plus the XAMPP MySQL client locally. From PowerShell in the repository:

   ```powershell
   railway login
   railway link
   $env:PATH += ";C:\xampp\mysql\bin"
   railway connect MySQL
   ```

   In the MySQL prompt, run `SOURCE C:/xampp/htdocs/Rwanda-AI-DSS/database/mysql-schema.sql;` to initialize the **empty Railway database**. Then create a separate app user (choose a unique password in a password manager) and grant only runtime privileges:

   ```sql
   CREATE USER 'kora_app'@'%' IDENTIFIED BY 'use-a-new-long-random-password';
   GRANT SELECT, INSERT, UPDATE, DELETE ON kora_control_room.* TO 'kora_app'@'%';
   ```

   Do not use the MySQL service's root/admin account for the app. Do not reuse the local XAMPP database password. Keep the database private and run the schema only once on a fresh database.
3. Generate a one-time organizer setup code with a password manager (at least 32 characters) and create a separate strong app-user password. In the **app service** variables, add these values. Replace `MySQL` in references if you named the database service differently. Enter secrets using the provider's secret fields; do not put them in Git or chat.

   ```text
   NODE_ENV=production
   HOST=0.0.0.0
   TRUST_PROXY=true
   MYSQL_HOST=${{MySQL.MYSQLHOST}}
   MYSQL_PORT=${{MySQL.MYSQLPORT}}
   MYSQL_DATABASE=kora_control_room
   MYSQL_USER=kora_app
   MYSQL_PASSWORD=<new app-user password>
   MASTER_CLASS_ADMIN_EMAILS=<organizer email for the initial cloud account>
   MASTER_CLASS_ADMIN_BOOTSTRAP_TOKEN=<one-time random setup code>
   ```

   Set `TRUST_PROXY=true` only when requests can reach the app through Railway's trusted proxy. The in-memory rate limiter relies on the forwarded client IP and is not shared across replicas.
4. Configure the organizer allowlist before adding the public app domain. On the first visit, create the organizer's Kora account using the exact email in `MASTER_CLASS_ADMIN_EMAILS` and enter the one-time setup code in the registration form. Once the organizer can sign in and review applications, remove `MASTER_CLASS_ADMIN_BOOTSTRAP_TOKEN` from Railway variables and redeploy. Without that code, public signups cannot claim the allowlisted organizer address.
5. Test signup, login/logout, account isolation, the public class form, and organizer-only application review using synthetic data. Check that unauthenticated visitors cannot access `/api/business` or the class applicant list. Enable and test database backups, document who can review/delete applications and how long they are retained, and only then share the Railway app URL.

Railway's free/starter availability and pricing can change; confirm current costs and database backup options in your provider dashboard. This repository does not contain Railway account credentials and these changes do not publish or deploy the service by themselves.

## Build

```bash
npm run dev
npm run build
npm run preview
npm run start
```

- `npm run dev` starts the local API, MySQL connection, and Vite development server.
- `npm run build` type-checks the app and creates a production build in `dist/`.
- `npm run preview` serves the production build and API locally after building.
- `npm run start` starts the production-mode server locally; run `npm run build` first.
- `npm run db:migrate-sqlite` migrates the legacy SQLite accounts and catalogue history into an empty MySQL database.

A successful build does not make this prototype suitable for production use. Real integrations or real financial, customer, staff, or citizen data require explicit authorization, suitable privacy and security design, accessibility review, and validation of every data source.
