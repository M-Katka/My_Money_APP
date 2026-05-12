from pathlib import Path
from random import randint

from flask import Flask, jsonify, request, send_from_directory, session
from sqlalchemy import select
from werkzeug.security import check_password_hash, generate_password_hash

from finance.database import SessionLocal, init_database
from finance.manager import FinanceManager
from finance.models import User

import os
import smtplib
from email.message import EmailMessage


ROOT_DIR = Path(__file__).resolve().parent
STATIC_DIR = ROOT_DIR / "static"


app = Flask(__name__, static_folder=str(STATIC_DIR), static_url_path="")
app.secret_key = "my-money-secret-key-change-later"
SMTP_HOST = os.environ.get("MY_MONEY_SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.environ.get("MY_MONEY_SMTP_PORT", "587"))
SMTP_USER = os.environ.get("MY_MONEY_SMTP_USER")
SMTP_PASSWORD = os.environ.get("MY_MONEY_SMTP_PASSWORD")


init_database()


@app.route("/")
def index():
    return send_from_directory(STATIC_DIR, "index.html")


def get_logged_user(db_session):
    user_id = session.get("user_id")

    if not user_id:
        return None

    return db_session.get(User, user_id)


def login_required_response():
    return jsonify({"error": "Nejste přihlášený uživatel."}), 401

def send_reset_email(to_email, reset_code):
    if not SMTP_USER or not SMTP_PASSWORD:
        return False

    message = EmailMessage()
    message["Subject"] = "My Money - reset hesla"
    message["From"] = SMTP_USER
    message["To"] = to_email
    message.set_content(
        f"Tvůj resetovací kód pro My Money je: {reset_code}\n\n"
        "Pokud jsi o změnu hesla nežádala, tento email ignoruj."
    )

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as smtp:
        smtp.starttls()
        smtp.login(SMTP_USER, SMTP_PASSWORD)
        smtp.send_message(message)

    return True


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json()

    username = data.get("username", "").strip()
    email = data.get("email", "").strip()
    password = data.get("password", "")


    if not username:
        return jsonify({"error": "Vyplňte uživatelské jméno."}), 400
    if not email:
        return jsonify({"error": "Vyplňte email."}), 400

   

        
    
    if len(password) < 4:
        return jsonify({"error": "Heslo musí mít alespoň 4 znaky."}), 400

    with SessionLocal() as db:
        existing_user = db.scalar(
            select(User).where(User.username == username)
        )

        if existing_user:
            return jsonify({"error": "Tento uživatel už existuje."}), 400

        existing_email = db.scalar(
            select(User).where(User.email == email)
        )

        if existing_email:
            return jsonify({"error": "Tento email už je použitý."}), 400

        
        user = User(
            username=username,
            email=email,
            password_hash=generate_password_hash(password),
        )


        db.add(user)
        db.commit()

        session["user_id"] = user.id

        manager = FinanceManager(db, user)
        manager.seed_defaults()
        db.commit()

        return jsonify(manager.api_state())


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json()

    username = data.get("username", "").strip()
    password = data.get("password", "")

    with SessionLocal() as db:
        user = db.scalar(
            select(User).where(User.username == username)
        )

        if user is None:
            return jsonify({"error": "Uživatel neexistuje."}), 400

        if not check_password_hash(user.password_hash, password):
            return jsonify({"error": "Špatné heslo."}), 400

        session["user_id"] = user.id

        manager = FinanceManager(db, user)
        manager.seed_defaults()
        db.commit()

        return jsonify(manager.api_state())


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Odhlášeno."})

@app.route("/api/forgot-password", methods=["POST"])
def forgot_password():
    data = request.get_json()
    email = data.get("email", "").strip()

    if not email:
        return jsonify({"error": "Vyplňte email."}), 400

    with SessionLocal() as db:
        user = db.scalar(
            select(User).where(User.email == email)
        )

        if user is None:
            return jsonify({"error": "Uživatel s tímto emailem neexistuje."}), 400

        reset_code = str(randint(100000, 999999))
        user.reset_code = reset_code
        db.commit()

        email_sent = send_reset_email(user.email, reset_code)

        if email_sent:
            return jsonify({
                "message": "Resetovací kód byl poslán na email.",
            })

        return jsonify({
            "message": "Email není nastavený, používám demo režim.",
            "demo_reset_code": reset_code,
        })


@app.route("/api/reset-password", methods=["POST"])
def reset_password():
    data = request.get_json()

    email = data.get("email", "").strip()
    reset_code = data.get("reset_code", "").strip()
    new_password = data.get("new_password", "")

    if len(new_password) < 4:
        return jsonify({"error": "Nové heslo musí mít alespoň 4 znaky."}), 400

    with SessionLocal() as db:
        user = db.scalar(
            select(User).where(User.email == email)
        )

        if user is None:
            return jsonify({"error": "Uživatel s tímto emailem neexistuje."}), 400

        if user.reset_code != reset_code:
            return jsonify({"error": "Resetovací kód není správný."}), 400

        user.password_hash = generate_password_hash(new_password)
        user.reset_code = None
        db.commit()

        return jsonify({
            "message": "Heslo bylo změněno. Teď se můžeš přihlásit.",
        })


@app.route("/api/state")
def get_state():
    with SessionLocal() as db:
        user = get_logged_user(db)

        if user is None:
            return login_required_response()

        manager = FinanceManager(db, user)
        return jsonify(manager.api_state())


@app.route("/api/transactions", methods=["POST"])
def add_transaction():
    try:
        data = request.get_json()

        with SessionLocal() as db:
            user = get_logged_user(db)

            if user is None:
                return login_required_response()

            manager = FinanceManager(db, user)
            manager.add_transaction(data)
            db.commit()

            return jsonify(manager.api_state())

    except ValueError as error:
        return jsonify({"error": str(error)}), 400

@app.route("/api/transactions/<transaction_id>", methods=["PUT"])
def update_transaction(transaction_id):
    try:
        data = request.get_json()

        with SessionLocal() as db:
            user = get_logged_user(db)

            if user is None:
                return login_required_response()

            manager = FinanceManager(db, user)
            manager.update_transaction(transaction_id, data)
            db.commit()

            return jsonify(manager.api_state())

    except ValueError as error:
        return jsonify({"error": str(error)}), 400


@app.route("/api/transactions/<transaction_id>", methods=["DELETE"])
def delete_transaction(transaction_id):
    try:
        with SessionLocal() as db:
            user = get_logged_user(db)

            if user is None:
                return login_required_response()

            manager = FinanceManager(db, user)
            manager.delete_transaction(transaction_id)
            db.commit()

            return jsonify(manager.api_state())

    except ValueError as error:
        return jsonify({"error": str(error)}), 400


@app.route("/api/budget", methods=["PUT"])
def update_budget():
    try:
        data = request.get_json()

        with SessionLocal() as db:
            user = get_logged_user(db)

            if user is None:
                return login_required_response()

            manager = FinanceManager(db, user)
            manager.update_budget(data)
            db.commit()

            return jsonify(manager.api_state())

    except ValueError as error:
        return jsonify({"error": str(error)}), 400


@app.route("/api/categories", methods=["POST"])
def add_category():
    try:
        data = request.get_json()

        with SessionLocal() as db:
            user = get_logged_user(db)

            if user is None:
                return login_required_response()

            manager = FinanceManager(db, user)
            manager.add_category(data)
            db.commit()

            return jsonify(manager.api_state())

    except ValueError as error:
        return jsonify({"error": str(error)}), 400


@app.route("/api/categories/<category_id>", methods=["PUT"])
def update_category(category_id):
    try:
        data = request.get_json()

        with SessionLocal() as db:
            user = get_logged_user(db)

            if user is None:
                return login_required_response()

            manager = FinanceManager(db, user)
            manager.update_category(category_id, data)
            db.commit()

            return jsonify(manager.api_state())

    except ValueError as error:
        return jsonify({"error": str(error)}), 400


@app.route("/api/categories/<category_id>", methods=["DELETE"])
def delete_category(category_id):
    try:
        with SessionLocal() as db:
            user = get_logged_user(db)

            if user is None:
                return login_required_response()

            manager = FinanceManager(db, user)
            manager.delete_category(category_id)
            db.commit()

            return jsonify(manager.api_state())

    except ValueError as error:
        return jsonify({"error": str(error)}), 400


if __name__ == "__main__":
    app.run(debug=True)
