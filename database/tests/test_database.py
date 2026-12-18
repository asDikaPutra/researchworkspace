"""Integration checks for an isolated database after migrations. Leaves synthetic rows."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from threading import Barrier
from uuid import uuid4

import psycopg as pg

if not __debug__:
    raise RuntimeError("Assertions must be enabled")


def one(c, sql, *args):
    return c.execute(sql, args).fetchone()[0]


def context(c, account, project):
    c.execute("SET LOCAL search_path=riset,public")
    c.execute("SET LOCAL ROLE riset_runtime")
    one(c, "SELECT set_config('riset.actor_id',%s,true)", str(account))
    one(c, "SELECT set_config('riset.project_id',%s,true)", str(project))


@contextmanager
def reject(c, code, message=None):
    try:
        with c.transaction():
            yield
    except pg.Error as e:
        assert e.sqlstate == code and (
            not message or e.diag.message_primary == message
        ), str(e)
    else:
        raise AssertionError(f"Expected {code} {message}")


def check():
    actor, other, tenant, foreign = [uuid4() for _ in range(4)]
    a, b, x, y, sid, decision, period, sub = [uuid4() for _ in range(8)]
    with pg.connect() as c:
        c.execute("SET LOCAL search_path=riset,public")
        for uid, tid, projects in [(actor, tenant, [a, b]), (other, foreign, [x, y])]:
            c.execute(
                "INSERT INTO accounts(id,issuer,subject) VALUES (%s,'test',%s)",
                (uid, str(uid)),
            )
            c.execute("INSERT INTO tenants(id,owner_id) VALUES (%s,%s)", (tid, uid))
            for pid in projects:
                c.execute(
                    "INSERT INTO projects(id,tenant_id,name,degree,ai_mode) VALUES (%s,%s,'Demo','S2',%s)",
                    (pid, tid, "review" if pid == a else "manual"),
                )
                c.execute(
                    "INSERT INTO sections(project_id,id,title,position) VALUES (%s,%s,'Metode',1)",
                    (pid, sid),
                )
        c.execute(
            """INSERT INTO plan_versions VALUES (%s,1,'{"review":true}')""",
            (str(tenant),),
        )
        c.execute(
            """INSERT INTO subscriptions VALUES (%s,%s,%s,1,'sandbox',%s,
                    now()+interval '30 days','active')""",
            (tenant, sub, str(tenant), str(sub)),
        )
        c.execute(
            """INSERT INTO quota_periods(tenant_id,id,subscription_id,starts_at,ends_at,allowance)
                   VALUES (%s,%s,%s,now()-interval '1 hour',now()+interval '30 days',1)""",
            (tenant, period, sub),
        )
    with pg.connect() as c:
        context(c, actor, a)
        assert one(c, "SELECT count(*) FROM projects") == 2
        assert one(c, "SELECT count(*) FROM sections") == 1
        with reject(c, "42501"):
            c.execute("UPDATE quota_periods SET used=0")
        with reject(c, "42501"):
            c.execute(
                "INSERT INTO tasks(project_id,title) VALUES (%s,'wrong project')", (b,)
            )
        context(c, actor, x)
        assert one(c, "SELECT count(*) FROM sections") == 0
        with reject(c, "P0002"):
            one(c, "SELECT save_section(%s,%s,0,%s,'{}')", x, sid, uuid4())
        c.commit()
        c.execute("SET LOCAL ROLE riset_runtime")
        assert one(c, "SELECT count(*) FROM riset.projects") == 0
        context(c, actor, a)
        print("PASS isolation, no implicit session context, protected quota")
        req = uuid4()
        write = 'SELECT save_section(%s,%s,0,%s,\'{"text":"draft"}\')'
        assert one(c, write, a, sid, req) == one(c, write, a, sid, req) == 1
        with reject(c, "P0001", "stale_version"):
            one(c, write, a, sid, uuid4())
        with reject(c, "P0001", "request_conflict"):
            one(c, "SELECT save_section(%s,%s,0,%s,'{}')", a, sid, req)
        with reject(c, "42501"):
            c.execute("DELETE FROM section_versions")
        print("PASS version retries, key mismatch, stale tab and immutable history")
        c.execute(
            "INSERT INTO decisions(project_id,id,kind,current_version) VALUES (%s,%s,'population',1)",
            (a, decision),
        )
        c.execute(
            """INSERT INTO decision_versions(project_id,decision_id,version,value,rationale,origin)
                   VALUES (%s,%s,1,'"large"','initial','student')""",
            (a, decision),
        )
        ts = []
        for i in range(8):
            ts.append(
                one(
                    c,
                    """INSERT INTO tasks(project_id,title,state,outcome,confirmed_at)
                          VALUES (%s,'task',%s,'ok',now()) RETURNING id""",
                    a,
                    "done" if i < 5 else "todo",
                )
            )
        c.execute(
            "INSERT INTO task_decisions VALUES (%s,%s,%s,1)", (a, ts[0], decision)
        )
        dep = "INSERT INTO task_dependencies VALUES (%s,%s,%s)"
        for u, v in [(0, 1), (1, 2)]:
            c.execute(dep, (a, ts[u], ts[v]))
        with reject(c, "P0001", "cyclic_dependency"):
            c.execute(dep, (a, ts[2], ts[0]))
        progress = "SELECT completed,required,pct FROM progress"
        assert c.execute(progress).fetchone() == (5, 8, 63)
        revise = """SELECT revise_decision(%s,%s,1,%s,'"UMKM"','change scope')"""
        key = uuid4()
        assert one(c, revise, a, decision, key) == one(c, revise, a, decision, key) == 2
        assert c.execute(progress).fetchone() == (4, 8, 50)
        assert one(c, "SELECT body->>'text' FROM section_versions") == "draft"
        c.execute(
            "UPDATE task_decisions SET basis_version=2 WHERE task_id=%s", (ts[0],)
        )
        c.execute(
            "UPDATE tasks SET state='done',outcome='revised',confirmed_at=now() WHERE id=%s",
            (ts[0],),
        )
        assert c.execute(progress).fetchone() == (5, 8, 63)
        print("PASS task cycle and decision revision 5/8 -> 4/8 -> 5/8")
        src = one(
            c,
            "INSERT INTO sources(project_id,metadata,doi) VALUES (%s,'{}','10.0/Test') RETURNING id",
            a,
        )
        with reject(c, "23505"):
            c.execute(
                "INSERT INTO sources(project_id,metadata,doi) VALUES (%s,'{}','10.0/test')",
                (a,),
            )
        c.execute(
            "INSERT INTO source_versions(project_id,source_id,version,access_level) VALUES (%s,%s,1,'metadata')",
            (a, src),
        )
        ev = "INSERT INTO evidence(project_id,source_id,source_version,pdf_page,quotation) VALUES (%s,%s,%s,6,'quote') RETURNING id"
        with reject(c, "P0001", "unreadable_evidence"):
            one(c, ev, a, src, 1)
        c.execute(
            "INSERT INTO source_versions(project_id,source_id,version,access_level) VALUES (%s,%s,2,'full')",
            (a, src),
        )
        e = one(c, ev, a, src, 2)
        c.execute("INSERT INTO embeddings VALUES (%s,%s,'test',3,'[1,0,0]')", (a, e))
        with reject(c, "23514"):
            c.execute(
                "INSERT INTO embeddings VALUES (%s,%s,'test',2,'[1,0,0]')", (a, e)
            )
        claim = one(
            c,
            "INSERT INTO claims(project_id,section_id,version,anchor) VALUES (%s,%s,1,'p1') RETURNING id",
            a,
            sid,
        )
        c.execute(
            "INSERT INTO claim_evidence VALUES (%s,%s,%s,'partial')", (a, claim, e)
        )
        context(c, actor, b)
        assert one(c, "SELECT count(*) FROM embeddings") == 0
        one(c, write, b, sid, uuid4())
        with reject(c, "23503"):
            c.execute("INSERT INTO citations VALUES (%s,%s,1,'p1',%s,2)", (b, sid, src))
        with reject(c, "23503"):
            c.execute(
                "INSERT INTO research_links VALUES (%s,%s,1,%s,1,'requires')",
                (b, decision, uuid4()),
            )
        reserve = "SELECT reserve_ai(%s,%s,%s,'review','abc',1)"
        # The old manual flag no longer blocks a subscribed project. A plan
        # without drafting still cannot reserve a drafting unit.
        with c.transaction(force_rollback=True):
            review = one(c, reserve, b, period, uuid4())
            assert one(c, "SELECT settle_ai(%s,%s,'failed')", b, review) == "released"
        context(c, actor, a)
        with reject(c, "P0001", "quota_or_entitlement"):
            one(c, "SELECT reserve_ai(%s,%s,%s,'draft','abc',1)", a, period, uuid4())
        with c.transaction(force_rollback=True):
            review = one(
                c,
                "SELECT reserve_ai(%s,%s,%s,'review','context-v1:abc',1)",
                a,
                period,
                uuid4(),
            )
            claim_review = "SELECT claim_context_review(%s,'Ollama','fixture')"
            one(c, claim_review, review)
            with reject(c, "P0001", "request_conflict"):
                one(c, claim_review, review)
            assert one(c, "SELECT count(*) FROM outbox WHERE sent_at IS NULL") == 0
            assert one(c, "SELECT status FROM provider_attempts") == "running"
            one(
                c,
                """SELECT finish_context_review(%s,'succeeded','{"suggestions":{"topic":"UMKM"}}',20,10)""",
                review,
            )
            assert one(c, "SELECT status FROM provider_attempts") == "succeeded"
            assert c.execute("SELECT reserved,used FROM quota_periods").fetchone() == (
                0,
                1,
            )
        req = uuid4()
        job = one(c, reserve, a, period, req)
        assert job == one(c, reserve, a, period, req)
        with reject(c, "P0001", "project_busy"):
            one(c, "SELECT update_project(%s,%s,1,'Demo','explore',true)", a, uuid4())
        assert one(c, "SELECT count(*) FROM outbox") == 1
        assert one(c, "SELECT settle_ai(%s,%s,'failed')", a, job) == "released"
        print(
            "PASS DOI, evidence, vector dimensions, plan permissions, retry and release"
        )
    with pg.connect() as c:
        context(c, actor, a)
        pending = one(c, reserve, a, period, uuid4())
        c.commit()
        c.execute(
            "UPDATE riset.jobs SET state='unknown' WHERE project_id=%s AND id=%s",
            (a, pending),
        )
        context(c, actor, a)
        with reject(c, "P0001", "reconcile_first"):
            one(c, "SELECT settle_ai(%s,%s,'failed')", a, pending)
        c.commit()
        c.execute(
            "UPDATE riset.jobs SET state='running' WHERE project_id=%s AND id=%s",
            (a, pending),
        )
        c.execute(
            "UPDATE riset.subscriptions SET state='cancelled' WHERE id=%s",
            (sub,),
        )
        context(c, actor, a)
        with reject(c, "P0001", "entitlement_changed"):
            one(
                c,
                "SELECT settle_ai(%s,%s,'succeeded',jsonb_build_object('result',1))",
                a,
                pending,
            )
        assert one(c, "SELECT settle_ai(%s,%s,'stale')", a, pending) == "released"
        c.commit()
        c.execute(
            "UPDATE riset.subscriptions SET state='active' WHERE id=%s",
            (sub,),
        )
        print(
            "PASS unresolved provider attempt and subscription cancellation during processing"
        )
    gate = Barrier(2)

    def compete(_):
        with pg.connect() as c:
            context(c, actor, a)
            gate.wait(timeout=10)
            try:
                return one(c, reserve, a, period, uuid4())
            except pg.errors.RaiseException as exc:
                assert exc.diag.message_primary == "quota_or_entitlement"
                c.rollback()
                return None

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(compete, range(2)))
    assert results.count(None) == 1
    job = next(j for j in results if j)
    with pg.connect() as c:
        context(c, actor, a)
        assert one(c, "SELECT count(*) FROM jobs") == 3
        with reject(c, "P0001", "missing_result"):
            one(c, "SELECT settle_ai(%s,%s,'succeeded')", a, job)
        for _ in range(2):
            assert (
                one(
                    c,
                    "SELECT settle_ai(%s,%s,'succeeded',jsonb_build_object('result',1))",
                    a,
                    job,
                )
                == "charged"
            )
        assert one(c, "SELECT count(*) FROM job_results") == 1
        with reject(c, "P0001", "result_conflict"):
            one(
                c,
                "SELECT settle_ai(%s,%s,'succeeded',jsonb_build_object('result',2))",
                a,
                job,
            )
        with reject(c, "P0001", "terminal_conflict"):
            one(c, "SELECT settle_ai(%s,%s,'failed')", a, job)
        assert c.execute("SELECT reserved,used FROM quota_periods").fetchone() == (0, 1)
        print(
            "PASS concurrent last unit, failed transaction rollback and single settlement"
        )
    with pg.connect() as c:
        context(c, actor, a)
        one(c, "SELECT revoke_source(%s,%s)", a, src)
        assert one(c, "SELECT needs_review FROM claims")
        for relation in ("source_versions", "evidence", "embeddings"):
            assert one(c, "SELECT count(*) FROM " + relation) == 0
        assert one(c, "SELECT count(*) FROM section_versions") == 1
        c.commit()
        c.execute("UPDATE riset.projects SET deleted_at=now() WHERE id=%s", (a,))
        context(c, actor, a)
        assert one(c, "SELECT count(*) FROM sections") == 0
        print("PASS revocation after soft deletion of source and project")


if __name__ == "__main__":
    check()
