import tempfile
import unittest
from datetime import date
from pathlib import Path

from app import create_app


def years_ago(years):
    today = date.today()
    try:
        return today.replace(year=today.year - years).isoformat()
    except ValueError:
        return today.replace(year=today.year - years, day=28).isoformat()


class VotingAppTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        database = Path(self.temp_dir.name) / "test.sqlite3"
        self.app = create_app(
            {
                "TESTING": True,
                "SECRET_KEY": "test-key",
                "DATABASE": str(database),
            }
        )
        self.client = self.app.test_client()

    def tearDown(self):
        self.temp_dir.cleanup()

    def csrf_token(self, path):
        self.client.get(path)
        with self.client.session_transaction() as session:
            return session["csrf_token"]

    def register(self, email, birth_date):
        return self.client.post(
            "/register",
            data={
                "csrf_token": self.csrf_token("/register"),
                "name": "Demo Voter",
                "email": email,
                "birth_date": birth_date,
                "password": "a-secure-demo-password",
            },
            follow_redirects=True,
        )

    def sign_in(self, email):
        return self.client.post(
            "/login",
            data={
                "csrf_token": self.csrf_token("/login"),
                "email": email,
                "password": "a-secure-demo-password",
            },
            follow_redirects=True,
        )

    def test_voter_exactly_18_can_cast_only_one_ballot(self):
        self.register("adult@example.test", years_ago(18))
        page = self.sign_in("adult@example.test")
        self.assertIn(b"Choose one candidate", page.data)

        response = self.client.post(
            "/vote",
            data={
                "csrf_token": self.csrf_token("/vote"),
                "candidate_id": "1",
            },
            follow_redirects=True,
        )
        self.assertIn(b"Your demo vote is recorded", response.data)

        repeated = self.client.post(
            "/vote",
            data={
                "csrf_token": self.csrf_token("/vote"),
                "candidate_id": "2",
            },
            follow_redirects=True,
        )
        self.assertIn(b"already been recorded", repeated.data)
        with self.app.app_context():
            import sqlite3

            db = sqlite3.connect(self.app.config["DATABASE"])
            try:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM ballots").fetchone()[0], 1)
            finally:
                db.close()

    def test_underage_account_cannot_open_or_submit_ballot(self):
        self.register("young@example.test", years_ago(17))
        self.sign_in("young@example.test")

        page = self.client.get("/vote")
        self.assertEqual(page.status_code, 403)
        self.assertIn(b"not eligible to vote", page.data)
        rejected = self.client.post(
            "/vote",
            data={
                "csrf_token": self.csrf_token("/vote"),
                "candidate_id": "1",
            },
        )
        self.assertEqual(rejected.status_code, 403)

    def test_invalid_registration_and_missing_csrf_are_rejected(self):
        token = self.csrf_token("/register")
        underage_date = years_ago(17)
        response = self.client.post(
            "/register",
            data={
                "csrf_token": token,
                "name": "Demo Voter",
                "email": "invalid@example.test",
                "birth_date": underage_date,
                "password": "short",
            },
            follow_redirects=True,
        )
        self.assertIn(b"at least 12 characters", response.data)

        bad_csrf = self.client.post("/register", data={"email": "nobody@example.test"})
        self.assertEqual(bad_csrf.status_code, 400)

    def test_duplicate_email_is_rejected(self):
        self.register("duplicate@example.test", years_ago(20))
        response = self.register("DUPLICATE@example.test", years_ago(20))
        self.assertIn(b"already exists", response.data)


if __name__ == "__main__":
    unittest.main()
