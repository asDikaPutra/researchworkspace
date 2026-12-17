"""Exercise migrations and RLS only in a fresh, disposable Compose database."""
import os
import subprocess
import sys
from pathlib import Path
from uuid import uuid4

name = "check_" + uuid4().hex
compose = ["docker", "compose", "exec", "-T", "db"]
password = subprocess.check_output(compose + ["printenv", "POSTGRES_PASSWORD"], text=True).strip()
subprocess.run(compose + ["createdb", "-U", "postgres", name], check=True)
try:
    for file in [*sorted(Path("database/migrations").glob("*.sql")), Path("infra/auth-grants.sql")]:
        subprocess.run(
            compose + ["psql", "-Xq", "-U", "postgres", "-d", name, "-v", "ON_ERROR_STOP=1"],
            input=file.read_bytes(), check=True,
        )
    env = {k: val for k, val in os.environ.items() if not k.startswith("PG")}
    env.update(PGHOST="127.0.0.1", PGPORT="55432", PGDATABASE=name, PGUSER="postgres",
               PGPASSWORD=password, PGCONNECT_TIMEOUT="5")
    subprocess.run([sys.executable, "database/tests/test_database.py"], env=env, check=True)
    isolated = {k: val for k, val in os.environ.items() if not k.startswith("PG")}
    isolated.update(RISETKU_TEST_DB=name, RISETKU_AUTH_DB_PASSWORD=subprocess.check_output(
        compose + ["printenv", "RISETKU_AUTH_DB_PASSWORD"], text=True).strip())
    subprocess.run(["npm", "run", "test:auth", "-w", "@risetku/api"], env=isolated, check=True)
    subprocess.run(compose + ["psql", "-Xq", "-U", "postgres", "-d", name, "-v", "ON_ERROR_STOP=1"],
                   input=Path("database/tests/test_identity.sql").read_bytes(), check=True)
finally:
    subprocess.run(compose + ["dropdb", "-U", "postgres", name], check=True)
