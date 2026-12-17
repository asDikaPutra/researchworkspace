import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { z } from "zod";

const text = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .refine((s) => !s.includes("\0"));
const area = z.enum([
  "eksplorasi",
  "pustaka",
  "rancangan",
  "naskah",
  "tinjauan",
  "seminar",
]);
const chapters = [
  "Pendahuluan",
  "Kajian pustaka",
  "Metode penelitian",
] as const;
export const changeSchema = z.strictObject({
  baseVersion: z.number().int().min(0).max(2147483646),
  change: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("start"),
      entry: z.enum(["idea", "topic", "source", "draft"]),
    }),
    z.strictObject({
      kind: z.literal("topic"),
      topic: text(500),
      reason: text(4000),
    }),
    z.strictObject({
      kind: z.literal("design"),
      question: text(2000),
      objective: text(2000),
      method: text(4000),
    }),
    z.strictObject({
      kind: z.literal("source"),
      title: text(500),
      author: text(300),
      doi: text(256)
        .regex(/^10\.\d{4,9}\/\S+$/i)
        .optional(),
    }),
    z.strictObject({
      kind: z.literal("draft"),
      chapter: z.enum(chapters),
      body: text(100000),
    }),
    z.strictObject({ kind: z.literal("note"), body: text(4000) }),
    z.strictObject({ kind: z.literal("prioritize"), id: z.uuid() }),
    z.strictObject({ kind: z.literal("addTask"), title: text(200), area }),
    z.strictObject({
      kind: z.literal("task"),
      id: z.uuid(),
      outcome: text(2000).nullable(),
    }),
  ]),
});
export type ChangeInput = z.infer<typeof changeSchema>;

const plan = [
  ["eksplorasi", "Tentukan topik dan alasan pemilihan"],
  ["pustaka", "Kumpulkan sumber utama"],
  ["rancangan", "Rumuskan pertanyaan dan tujuan"],
  ["rancangan", "Tentukan metode penelitian"],
  ["naskah", "Susun draf proposal"],
  ["tinjauan", "Tinjau catatan bimbingan"],
  ["seminar", "Periksa kesiapan seminar"],
];

// One statement keeps counts, draft bodies and the optimistic version consistent.
export async function readWorkspace(c: PoolClient) {
  const { rows } = await c.query(`
  SELECT coalesce(w.version,0) AS version,w.entry,w.topic,w.reason,w.question,w.objective,w.method,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'area',area,
      'done',state='done','priority',state='doing','outcome',outcome) ORDER BY created_at,id),'[]')
      FROM riset.tasks WHERE project_id=p.id AND state NOT IN ('cancelled','archived') AND mandatory) AS tasks,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'title',metadata->>'title',
      'author',metadata->>'author','doi',doi) ORDER BY id),'[]')
      FROM riset.sources WHERE project_id=p.id AND deleted_at IS NULL AND withdrawn_at IS NULL) AS sources,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'body',original_text,
      'date',recorded_at) ORDER BY recorded_at DESC),'[]')
      FROM riset.supervision_notes WHERE project_id=p.id) AS notes,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('chapter',s.title,'body',v.body->>'text',
      'version',v.version) ORDER BY s.position),'[]')
      FROM riset.sections s JOIN riset.section_versions v
        ON (s.project_id,s.id,s.current_version)=(v.project_id,v.section_id,v.version)
      WHERE s.project_id=p.id AND v.body ? 'text') AS drafts
  FROM riset.projects p LEFT JOIN riset.workspace w ON w.project_id=p.id
  WHERE p.id=riset.active_project() AND p.archived_at IS NULL`);
  if (!rows[0]) throw Object.assign(Error("not_found"), { code: "P0002" });
  return rows[0];
}
function fail(message: string): never {
  throw Object.assign(Error(message), { code: "P0001" });
}
export async function writeWorkspace(
  c: PoolClient,
  key: string,
  input: ChangeInput,
) {
  const { change: x, baseVersion } = input;
  const p = (await c.query("SELECT riset.lock_workspace() AS id")).rows[0].id;
  await c.query(
    "INSERT INTO riset.workspace(project_id) VALUES($1) ON CONFLICT DO NOTHING",
    [p],
  );
  const current = (
    await c.query(
      "SELECT version,entry FROM riset.workspace WHERE project_id=$1 FOR UPDATE",
      [p],
    )
  ).rows[0];
  const digest = createHash("sha256").update(JSON.stringify(input)).digest();
  const prior = (
    await c.query(
      "SELECT fingerprint FROM riset.workspace_requests WHERE project_id=$1 AND request_id=$2",
      [p, key],
    )
  ).rows[0];
  if (prior) {
    if (!prior.fingerprint.equals(digest)) fail("request_conflict");
    return readWorkspace(c);
  }
  if (current.version !== baseVersion) fail("stale_version");
  if (!current.entry && x.kind !== "start") fail("invalid_input");
  switch (x.kind) {
    case "start":
      if (!current.entry) {
        const existing = await c.query(
          "SELECT 1 FROM riset.tasks WHERE project_id=$1 AND mandatory AND state NOT IN ('cancelled','archived') LIMIT 1",
          [p],
        );
        if (!existing.rowCount)
          for (const [area, title] of plan)
            await c.query(
              "INSERT INTO riset.tasks(project_id,area,title) VALUES($1,$2,$3)",
              [p, area, title],
            );
      }
      await c.query("UPDATE riset.workspace SET entry=$2 WHERE project_id=$1", [
        p,
        x.entry,
      ]);
      break;
    case "topic":
      await c.query(
        "UPDATE riset.workspace SET topic=$2,reason=$3 WHERE project_id=$1",
        [p, x.topic, x.reason],
      );
      break;
    case "design":
      await c.query(
        "UPDATE riset.workspace SET question=$2,objective=$3,method=$4 WHERE project_id=$1",
        [p, x.question, x.objective, x.method],
      );
      break;
    case "source": {
      const saved = await c.query(
        "INSERT INTO riset.sources(project_id,doi,metadata) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
        [p, x.doi ?? null, { title: x.title, author: x.author }],
      );
      if (!saved.rowCount) fail("duplicate_source");
      break;
    }
    case "draft": {
      const existing = await c.query(
        "SELECT id,current_version FROM riset.sections WHERE project_id=$1 AND title=$2 FOR UPDATE",
        [p, x.chapter],
      );
      const section =
        existing.rows[0] ??
        (
          await c.query(
            "INSERT INTO riset.sections(project_id,title,position) SELECT $1,$2,coalesce(max(position),0)+1 FROM riset.sections WHERE project_id=$1 RETURNING id",
            [p, x.chapter],
          )
        ).rows[0];
      await c.query("SELECT riset.save_section($1,$2,$3,$4,$5)", [
        p,
        section.id,
        section.current_version ?? 0,
        key,
        { text: x.body },
      ]);
      break;
    }
    case "note":
      await c.query(
        "INSERT INTO riset.supervision_notes(project_id,original_text) VALUES($1,$2)",
        [p, x.body],
      );
      break;
    case "addTask":
      await c.query(
        "INSERT INTO riset.tasks(project_id,area,title) VALUES($1,$2,$3)",
        [p, x.area, x.title],
      );
      break;
    case "prioritize": {
      const changed = await c.query(
        `UPDATE riset.tasks SET state=CASE WHEN id=$2 THEN 'doing' ELSE 'todo' END
        WHERE project_id=$1 AND mandatory AND state IN ('todo','doing') AND (state='doing' OR id=$2) RETURNING id`,
        [p, x.id],
      );
      if (!changed.rows.some((row) => row.id === x.id)) fail("invalid_input");
      break;
    }
    case "task": {
      const saved = await c.query(
        `UPDATE riset.tasks SET state=CASE WHEN $3::text IS NULL THEN 'todo' ELSE 'done' END,
        outcome=$3,confirmed_at=CASE WHEN $3 IS NOT NULL THEN now() END
        WHERE project_id=$1 AND id=$2 AND mandatory AND state NOT IN ('cancelled','archived')`,
        [p, x.id, x.outcome],
      );
      if (!saved.rowCount) fail("invalid_input");
    }
  }
  await c.query(
    "UPDATE riset.workspace SET version=version+1,updated_at=now() WHERE project_id=$1",
    [p],
  );
  await c.query(
    "INSERT INTO riset.workspace_requests(project_id,request_id,fingerprint) VALUES($1,$2,$3)",
    [p, key, digest],
  );
  return readWorkspace(c);
}
