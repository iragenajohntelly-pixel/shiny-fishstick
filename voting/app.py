import os
import re
import secrets
import sqlite3
from contextlib import closing
from datetime import date, timedelta
from functools import wraps
from pathlib import Path

from flask import (
    Flask,
    abort,
    flash,
    g,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from werkzeug.security import check_password_hash, generate_password_hash


MINIMUM_VOTING_AGE = 18
SCHEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS voters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    birth_date TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS candidates (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ballots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    voter_id INTEGER NOT NULL UNIQUE REFERENCES voters(id),
    candidate_id INTEGER NOT NULL REFERENCES candidates(id),
    cast_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO candidates (id, name, description) VALUES
    (1, 'Candidate A', 'Synthetic candidate for demonstration only.'),
    (2, 'Candidate B', 'Synthetic candidate for demonstration only.'),
    (3, 'Candidate C', 'Synthetic candidate for demonstration only.');
"""


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_mapping(
        SECRET_KEY=os.environ.get("FLASK_SECRET_KEY", "local-demo-key-change-before-use"),
        DATABASE=os.environ.get(
            "VOTING_DATABASE", str(Path(__file__).with_name("voting.sqlite3"))
        ),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.environ.get("COOKIE_SECURE", "").lower() == "true",
        PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
    )
    if test_config:
        app.config.update(test_config)

    def connect_db():
        db = sqlite3.connect(app.config["DATABASE"])
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        return db

    def init_db():
        with closing(connect_db()) as db, db:
            db.executescript(SCHEMA)

    app.extensions["init_voting_db"] = init_db
    init_db()

    @app.before_request
    def load_voter():
        voter_id = session.get("voter_id")
        g.voter = None
        if voter_id is not None:
            with closing(connect_db()) as db, db:
                g.voter = db.execute(
                    "SELECT id, name, email, birth_date FROM voters WHERE id = ?",
                    (voter_id,),
                ).fetchone()
            if g.voter is None:
                session.clear()

    @app.context_processor
    def provide_template_helpers():
        def csrf_token():
            if "csrf_token" not in session:
                session["csrf_token"] = secrets.token_hex(32)
            return session["csrf_token"]

        return {
            "csrf_token": csrf_token,
            "minimum_voting_age": MINIMUM_VOTING_AGE,
            "today": date.today().isoformat(),
        }

    def require_csrf():
        expected = session.get("csrf_token", "")
        submitted = request.form.get("csrf_token", "")
        if not expected or not secrets.compare_digest(expected, submitted):
            abort(400, description="The form could not be verified. Please try again.")

    def login_required(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            if g.voter is None:
                flash("Please sign in to continue.", "error")
                return redirect(url_for("login"))
            return view(*args, **kwargs)

        return wrapped

    def voter_age(birth_date):
        born = date.fromisoformat(birth_date)
        today = date.today()
        return today.year - born.year - (
            (today.month, today.day) < (born.month, born.day)
        )

    def is_eligible(birth_date):
        return voter_age(birth_date) >= MINIMUM_VOTING_AGE

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.route("/register", methods=["GET", "POST"])
    def register():
        if g.voter is not None:
            return redirect(url_for("vote"))
        if request.method == "POST":
            require_csrf()
            name = request.form.get("name", "").strip()
            email = request.form.get("email", "").strip().lower()
            password = request.form.get("password", "")
            birth_date = request.form.get("birth_date", "")
            try:
                parsed_birth_date = date.fromisoformat(birth_date)
            except ValueError:
                parsed_birth_date = None

            if not name or len(name) > 80:
                flash("Enter a name between 1 and 80 characters.", "error")
            elif len(email) > 254 or not re.fullmatch(
                r"[^@\s]+@[^@\s]+\.[^@\s]+", email
            ):
                flash("Enter a valid email address.", "error")
            elif len(password) < 12:
                flash("Use a password with at least 12 characters.", "error")
            elif parsed_birth_date is None or parsed_birth_date > date.today():
                flash("Enter a valid date of birth that is not in the future.", "error")
            else:
                try:
                    with closing(connect_db()) as db, db:
                        db.execute(
                            """
                            INSERT INTO voters (name, email, birth_date, password_hash)
                            VALUES (?, ?, ?, ?)
                            """,
                            (
                                name,
                                email,
                                parsed_birth_date.isoformat(),
                                generate_password_hash(password),
                            ),
                        )
                except sqlite3.IntegrityError:
                    flash("An account with that email already exists.", "error")
                else:
                    flash("Your demo account has been created. Please sign in.", "success")
                    return redirect(url_for("login"))
        return render_template("register.html")

    @app.route("/login", methods=["GET", "POST"])
    def login():
        if g.voter is not None:
            return redirect(url_for("vote"))
        if request.method == "POST":
            require_csrf()
            email = request.form.get("email", "").strip().lower()
            password = request.form.get("password", "")
            with closing(connect_db()) as db, db:
                voter = db.execute(
                    "SELECT id, password_hash FROM voters WHERE email = ?", (email,)
                ).fetchone()
            if voter is None or not check_password_hash(voter["password_hash"], password):
                flash("Email or password is incorrect.", "error")
            else:
                session.clear()
                session["voter_id"] = voter["id"]
                session.permanent = True
                return redirect(url_for("vote"))
        return render_template("login.html")

    @app.post("/logout")
    @login_required
    def logout():
        require_csrf()
        session.clear()
        flash("You have signed out.", "success")
        return redirect(url_for("index"))

    @app.route("/vote", methods=["GET", "POST"])
    @login_required
    def vote():
        if not is_eligible(g.voter["birth_date"]):
            return render_template(
                "ineligible.html",
                age=voter_age(g.voter["birth_date"]),
                required_age=MINIMUM_VOTING_AGE,
            ), 403

        with closing(connect_db()) as db, db:
            existing_ballot = db.execute(
                "SELECT candidate_id, cast_at FROM ballots WHERE voter_id = ?",
                (g.voter["id"],),
            ).fetchone()
            candidates = db.execute(
                "SELECT id, name, description FROM candidates ORDER BY id"
            ).fetchall()

        if request.method == "POST":
            require_csrf()
            if existing_ballot is not None:
                flash("Your demo vote has already been recorded.", "error")
                return redirect(url_for("vote"))
            try:
                candidate_id = int(request.form.get("candidate_id", ""))
            except ValueError:
                flash("Choose one of the listed candidates.", "error")
                return redirect(url_for("vote"))
            if candidate_id not in {candidate["id"] for candidate in candidates}:
                flash("Choose one of the listed candidates.", "error")
                return redirect(url_for("vote"))
            try:
                with closing(connect_db()) as db, db:
                    db.execute(
                        "INSERT INTO ballots (voter_id, candidate_id) VALUES (?, ?)",
                        (g.voter["id"], candidate_id),
                    )
            except sqlite3.IntegrityError:
                flash("Your demo vote could not be recorded. Please check your selection.", "error")
                return redirect(url_for("vote"))
            return redirect(url_for("vote"))

        return render_template(
            "vote.html", candidates=candidates, ballot=existing_ballot
        )

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", "5000")), debug=False)
