import os
import pymysql
from pymysql.cursors import DictCursor
from dotenv import load_dotenv

load_dotenv()


def get_db():
    return pymysql.connect(
        host=os.getenv("DB_HOST", "database"),
        port=int(os.getenv("DB_PORT", "3306")),
        database=os.getenv("MYSQL_DATABASE", "productos_db"),
        user=os.getenv("MYSQL_USER", "admin"),
        password=os.getenv("MYSQL_PASSWORD", "admin123"),
        cursorclass=DictCursor,
        charset="utf8mb4",
    )


def check_db() -> None:
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS total FROM productos")
            total = int(cur.fetchone()["total"])
            print(f"[db] Conectado a MySQL ({total} productos registrados).")
    finally:
        conn.close()