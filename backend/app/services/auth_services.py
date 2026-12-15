import hashlib
import json
import os
import sqlite3
from pathlib import Path
from ..config import settings

def _resolve_db_path() -> Path:
    local_path = Path(__file__).resolve().parent.parent.parent / "portfo_users.db"
    if os.access(local_path.parent, os.W_OK) and not os.getenv("VERCEL"):
        return local_path
    return Path("/tmp/portfo_users.db")

DB_PATH = _resolve_db_path()

DEFAULT_HOLDINGS = {"btc": 0.005, "xlm": 1500.0, "fmty": 150.0, "aapl": 12.0}
EMPTY_HOLDINGS = {"btc": 0.0, "xlm": 0.0, "fmty": 0.0, "aapl": 0.0}

DEMO_SEED_USERS = [
    (
        "inversionista@portfo.ia",
        "demo123",
        "Luis Fernando Peña",
        "Banca Privada • Perfil Dinámico",
        settings.STELLAR_PUBLIC_KEY or "GCX2K3M4N5P6Q7R8S9T0U1V2W3X4Y5Z6A7B8C9D0SOROBAN",
        1,
        json.dumps({"btc": 0.005, "xlm": 1500.0, "fmty": 150.0, "aapl": 12.0}),
    ),
    (
        "trader@portfo.ia",
        "demo123",
        "Sofía Mendoza",
        "Quant Trader • Enfoque DeFi",
        "GBV67T2P3L4M5N6O7P8Q9R0S1T2U3V4W5X6Y7Z8A9B0C1D2E3STELLAR",
        1,
        json.dumps({"btc": 0.015, "xlm": 8500.0, "fmty": 50.0, "aapl": 5.0}),
    ),
    (
        "institucional@portfo.ia",
        "demo123",
        "Fondo Patrimonial MX",
        "Cuenta Institucional • Conservador",
        "GD78A9B0C1D2E3F4G5H6I7J8K9L0M1N2O3P4Q5R6S7T8U9V0W1X2Y3Z4",
        1,
        json.dumps({"btc": 0.002, "xlm": 400.0, "fmty": 1200.0, "aapl": 35.0}),
    ),
]


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with _get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS portfo_users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                full_name TEXT NOT NULL,
                role TEXT NOT NULL,
                stellar_public_key TEXT,
                is_demo INTEGER DEFAULT 1,
                holdings TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        for user in DEMO_SEED_USERS:
            conn.execute(
                """
                INSERT OR IGNORE INTO portfo_users
                (email, password_hash, full_name, role, stellar_public_key, is_demo, holdings)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                user,
            )
        conn.commit()


init_db()


def _hash_password(password: str) -> str:
    if password == "demo123":
        return "demo123"
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


def _format_user(row: sqlite3.Row) -> dict:
    return {
        "id": f"usr_{row['id']:02d}",
        "email": row["email"],
        "name": row["full_name"],
        "role": row["role"],
        "stellar_public_key": row["stellar_public_key"] or "",
        "is_demo": bool(row["is_demo"]),
        "holdings": json.loads(row["holdings"]),
    }


def get_user_record(email: str) -> dict | None:
    clean_email = email.strip().lower()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM portfo_users WHERE email = ?", (clean_email,)
        ).fetchone()
        return _format_user(row) if row else None


def register_user(
    full_name: str,
    email: str,
    password: str,
    stellar_public_key: str = None,
    use_demo_portfolio: bool = True,
) -> dict:
    clean_email = email.strip().lower()
    clean_wallet = stellar_public_key.strip().upper() if stellar_public_key else None

    if clean_wallet and (not clean_wallet.startswith("G") or len(clean_wallet) < 20):
        raise ValueError("La llave pública de Stellar debe comenzar con 'G' y tener 56 caracteres.")

    if get_user_record(clean_email):
        raise ValueError("Este correo electrónico ya está registrado.")

    role = "Cuenta Demo Activa" if use_demo_portfolio else "Portafolio Personal • Stellar"
    holdings = DEFAULT_HOLDINGS if use_demo_portfolio else EMPTY_HOLDINGS

    with _get_conn() as conn:
        conn.execute(
            """
            INSERT INTO portfo_users
            (email, password_hash, full_name, role, stellar_public_key, is_demo, holdings)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                clean_email,
                _hash_password(password),
                full_name.strip(),
                role,
                clean_wallet,
                1 if use_demo_portfolio else 0,
                json.dumps(holdings),
            ),
        )
        conn.commit()

    return get_user_record(clean_email)


def login_user(email: str, password: str) -> dict | None:
    clean_email = email.strip().lower()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM portfo_users WHERE email = ?", (clean_email,)
        ).fetchone()
        if not row:
            return None
        hashed = _hash_password(password)
        if row["password_hash"] not in (password, hashed):
            return None
        return _format_user(row)


def update_user_wallet(email: str, stellar_public_key: str) -> dict:
    clean_email = email.strip().lower()
    clean_wallet = stellar_public_key.strip().upper() if stellar_public_key else None

    if clean_wallet and (not clean_wallet.startswith("G") or len(clean_wallet) < 20):
        raise ValueError("La llave pública de Stellar debe comenzar con 'G' y tener 56 caracteres.")

    with _get_conn() as conn:
        cur = conn.execute(
            "UPDATE portfo_users SET stellar_public_key = ? WHERE email = ?",
            (clean_wallet, clean_email),
        )
        conn.commit()
        if cur.rowcount == 0:
            raise ValueError("Usuario no encontrado.")

    return get_user_record(clean_email)