"""Exercise migrations and RLS in disposable Compose databases."""

import os
import subprocess
import sys
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

compose = ["docker", "compose", "exec", "-T", "db"]
password = subprocess.check_output(
    compose + ["printenv", "POSTGRES_PASSWORD"], text=True
).strip()
migrations = sorted(Path("database/migrations").glob("*.sql"))


@contextmanager
def temporary_database():
    name = "check_" + uuid4().hex
    subprocess.run(compose + ["createdb", "-U", "postgres", name], check=True)
    try:
        yield name
    finally:
        subprocess.run(compose + ["dropdb", "-U", "postgres", name], check=True)


def apply(name, sql):
    subprocess.run(
        compose
        + ["psql", "-Xq", "-U", "postgres", "-d", name, "-v", "ON_ERROR_STOP=1"],
        input=sql,
        check=True,
    )


with temporary_database() as name:
    for file in migrations:
        if file.name.startswith("005_"):
            break
        apply(name, file.read_bytes())
    apply(name, Path("database/tests/seed_004.sql").read_bytes())
    upgrade = subprocess.check_output(["node", "tools/upgrade-db.mjs", "--sql"])
    apply(name, upgrade)
    apply(name, upgrade)
    apply(name, Path("database/tests/check_005.sql").read_bytes())
    print("PASS Sprint 1.1 upgrade and repeat startup")


with temporary_database() as name:
    for file in [*migrations, Path("infra/auth-grants.sql")]:
        apply(name, file.read_bytes())
    env = {k: val for k, val in os.environ.items() if not k.startswith("PG")}
    env.update(
        PGHOST="127.0.0.1",
        PGPORT="55432",
        PGDATABASE=name,
        PGUSER="postgres",
        PGPASSWORD=password,
        PGCONNECT_TIMEOUT="5",
    )
    subprocess.run(
        [sys.executable, "database/tests/test_database.py"], env=env, check=True
    )
    subprocess.run(
        [sys.executable, "database/tests/test_projects.py"], env=env, check=True
    )
    isolated = {k: val for k, val in os.environ.items() if not k.startswith("PG")}
    isolated.update(
        RISETKU_TEST_DB=name,
        RISETKU_DB_PASSWORD=subprocess.check_output(
            compose + ["printenv", "RISETKU_DB_PASSWORD"], text=True
        ).strip(),
        RISETKU_AUTH_DB_PASSWORD=subprocess.check_output(
            compose + ["printenv", "RISETKU_AUTH_DB_PASSWORD"], text=True
        ).strip(),
    )
    subprocess.run(
        ["npm", "run", "test:auth", "-w", "@risetku/api"], env=isolated, check=True
    )
    apply(name, Path("database/tests/test_identity.sql").read_bytes())
