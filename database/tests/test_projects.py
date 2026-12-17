"""Run against a disposable database with 005 applied, never against user data."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

import psycopg as pg

from test_database import context, one, reject

create = "SELECT create_project(%s,%s,'S1',NULL,'id','explore')"
update = "SELECT update_project(%s,%s,%s,%s,'proposal',%s)"
confirm = "SELECT confirm_guideline(%s,%s,%s,%s,'Fakultas','review',%s)"


def race(actor, project, sql, attempts):
    barrier = Barrier(len(attempts), timeout=10)

    def run(args):
        with pg.connect() as c:
            context(c, actor, project)
            c.execute("SET LOCAL statement_timeout='5s'")
            barrier.wait()
            try:
                return one(c, sql, *args)
            except pg.errors.RaiseException as error:
                c.rollback()
                return error.diag.message_primary

    with ThreadPoolExecutor(max_workers=len(attempts)) as pool:
        return list(pool.map(run, attempts))


def check():
    rani, arif, key = uuid4(), uuid4(), uuid4()
    with pg.connect() as c:
        for actor in (rani, arif):
            c.execute(
                "INSERT INTO riset.accounts(id,issuer,subject) VALUES(%s,'test',%s)",
                (actor, str(actor)),
            )
            c.execute("INSERT INTO riset.tenants(owner_id) VALUES(%s)", (actor,))

    a, retry = race(rani, "", create, [(key, "Skripsi")] * 2)
    assert a == retry
    with pg.connect() as c:
        context(c, rani, "")
        assert one(c, "SELECT count(*) FROM projects") == 1
        with reject(c, "P0001", "request_conflict"):
            one(c, create, key, "Other")
        with reject(c, "P0001", "invalid_input"):
            one(c, create, uuid4(), " \t ")
        b = one(c, create, uuid4(), "Kedua")
        assert one(c, "SELECT active_project()") is None
        assert one(c, "SELECT count(*) FROM project_versions") == 0
        assert one(
            c,
            "SELECT bool_and(version=1 AND policy_version=1 AND ai_mode='manual') FROM projects",
        )
        context(c, arif, "")
        x = one(c, create, key, "Skripsi")
        y = one(c, create, uuid4(), "Keempat")
        assert {row[0] for row in c.execute("SELECT id FROM projects")} == {x, y}
        assert len({a, b, x, y}) == 4
        for actor, active in ((arif, a), (rani, b)):
            context(c, actor, active)
            with reject(c, "P0002"):
                one(c, update, a, key, 1, "Other", False)
            with reject(c, "P0002"):
                one(c, confirm, a, key, 1, True, "Other")
        context(c, rani, a)
        for sql in [
            "UPDATE projects SET name='bypass'",
            "INSERT INTO projects(tenant_id,name,degree) SELECT id,'bypass','S1' FROM tenants",
            "INSERT INTO guidelines(project_id,version,origin,rules) VALUES(active_project(),1,'x','{}')",
            "UPDATE project_versions SET name='bypass'",
            "SELECT * FROM project_requests",
        ]:
            with reject(c, "42501"):
                c.execute(sql)
        c.commit()
        c.execute("SET LOCAL ROLE riset_runtime")
        assert one(c, "SELECT count(*) FROM riset.projects") == 0
    print(
        "PASS concurrent create, four private projects, no context leakage or direct writes"
    )

    writes = [(a, uuid4(), 1, title, False) for title in ("Proposal A", "Proposal B")]
    results = race(rani, a, update, writes)
    assert sorted(map(str, results)) == ["2", "stale_version"]
    winner = writes[results.index(2)]
    proof = (a, key, 1, True, "Tinjauan saja")
    assert race(rani, a, confirm, [proof, proof]) == [2, 2]
    with pg.connect() as c:
        context(c, rani, a)
        assert one(c, update, *winner) == 2
        with reject(c, "P0001", "request_conflict"):
            one(c, update, a, winner[1], 1, "Changed", False)
        with reject(c, "P0001", "request_conflict"):
            one(c, confirm, *proof[:-1], "Changed")
        with reject(c, "P0001", "stale_version"):
            one(c, confirm, a, uuid4(), 1, True, "New")
        with reject(c, "P0001", "invalid_input"):
            one(c, confirm, a, uuid4(), 2, False, "New")
        assert (
            c.execute("""SELECT confirmed_by,confirmed_at IS NOT NULL,policy_version,
                            maximum_mode,rules->>'rules' FROM guidelines""").fetchall()
            == [(rani, True, 2, "review", "Tinjauan saja")]
        )
        assert c.execute(
            "SELECT version,policy_version,ai_mode FROM projects WHERE id=%s", (a,)
        ).fetchone() == (2, 2, "manual")
        assert one(c, "SELECT count(*) FROM project_versions") == 2
        assert one(c, "SELECT name FROM project_versions WHERE version=2") == winner[3]
        context(c, rani, b)
        assert one(c, "SELECT count(*) FROM guidelines") == 0
        assert one(c, update, b, winner[1], 1, "Changed", False) == 2
        context(c, arif, a)
        assert one(c, "SELECT count(*) FROM guidelines") == 0
        assert one(c, "SELECT count(*) FROM project_versions") == 0
        with reject(c, "P0002"):
            one(c, update, *winner)
    print("PASS two tabs, independent versions, confirmed evidence and scoped retries")

    with pg.connect() as c:
        context(c, rani, a)
        archive = (a, uuid4(), 2, winner[3], True)
        assert one(c, update, *archive) == 3
        c.rollback()
        context(c, rani, a)
        assert one(c, "SELECT count(*) FROM project_versions") == 2
        assert one(c, update, *archive) == 3
        assert one(c, update, *archive) == 3
        assert one(c, "SELECT count(*) FROM guidelines") == 0
        with reject(c, "P0002"):
            one(c, confirm, *proof)
        with reject(c, "P0001", "project_archived"):
            one(c, update, a, uuid4(), 3, "Bypass", False)
        assert one(c, update, a, uuid4(), 3, winner[3], False) == 4
        assert one(c, "SELECT count(*) FROM guidelines") == 1
        assert one(c, update, *winner) == 2
        assert one(c, "SELECT count(*) FROM project_versions") == 4
        c.commit()
        # Verified institutional guideline cannot be loosened via set_policy.
        c.execute(
            """INSERT INTO riset.guidelines(
                 project_id, version, origin, rules, confirmed_at, confirmed_by,
                 policy_version, maximum_mode, institutional
               ) VALUES (%s, 2, 'Senat Universitas', '{"rules":"Tinjauan saja"}',
                         now(), %s, 99, 'review', true)""",
            (a, rani),
        )
        context(c, rani, a)
        set_pol = "SELECT set_policy(%s,%s,%s,%s,%s,%s,%s,%s)"
        with reject(c, "P0001", "policy_restricted"):
            one(c, set_pol, a, uuid4(), 2, "draft", True, None, None, None)
        with reject(c, "P0001", "policy_restricted"):
            one(c, set_pol, a, uuid4(), 2, "review", True, "Pribadi", "draft", "Longgar")
        pol_key = uuid4()
        assert one(c, set_pol, a, pol_key, 2, "review", True, None, None, None) == 3
        assert one(c, set_pol, a, pol_key, 2, "review", True, None, None, None) == 3
        assert one(c, set_pol, a, uuid4(), 3, "manual", True, None, None, None) == 4
        c.commit()
        c.execute("UPDATE riset.projects SET deleted_at=now() WHERE id=%s", (a,))
        context(c, rani, a)
        with reject(c, "P0002"):
            one(c, create, key, "Skripsi")
        with reject(c, "P0002"):
            one(c, create, key, "Changed")
        assert one(c, "SELECT count(*) FROM project_versions") == 0
        c.commit()
        c.execute("UPDATE riset.accounts SET disabled_at=now() WHERE id=%s", (arif,))
        context(c, arif, x)
        with reject(c, "P0002"):
            one(c, create, key, "Skripsi")
        assert one(c, "SELECT count(*) FROM projects") == 0
    print("PASS rollback, archive, restoration, deleted and disabled account retries")


if __name__ == "__main__":
    check()
