"use client";
import { useState } from "react";
import { Art, LineIcon } from "../art";
import {
  areas,
  modules,
  Modal,
  useAction,
  field,
  type Area,
  type Context,
} from "../shell";
import type { Workspace } from "../api";
export type Task = Workspace["tasks"][number];
export function pending(work: Workspace) {
  const first =
    work.entry === "draft"
      ? "naskah"
      : work.entry === "source"
        ? "pustaka"
        : "eksplorasi";
  return work.tasks
    .filter((t) => !t.done)
    .sort(
      (a, b) =>
        Number(b.priority) - Number(a.priority) ||
        Number(b.area === first) - Number(a.area === first),
    );
}
function TaskDialog({
  ctx,
  item,
  area,
  close,
}: {
  ctx: Context;
  item?: Task;
  area?: Area;
  close: () => void;
}) {
  const action = useAction();
  return (
    <Modal
      title={
        !item ? "Tambah tugas" : item.done ? "Hasil tugas" : "Selesaikan tugas"
      }
      close={close}
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const change = item
            ? {
                kind: "task" as const,
                id: item.id,
                outcome: item.done ? null : field(f, "outcome"),
              }
            : {
                kind: "addTask" as const,
                area: field(f, "area") as Area,
                title: field(f, "title"),
              };
          void action.run(change, async (key) => {
            await ctx.save(change, key);
            close();
          });
        }}
      >
        {item ? (
          <>
            <b>{item.title}</b>
            {item.done ? (
              <p className="preserve">{item.outcome}</p>
            ) : (
              <label>
                Apa hasil pekerjaanmu?
                <textarea
                  required
                  maxLength={2000}
                  name="outcome"
                  rows={4}
                  placeholder="Catat hasil untuk menandai tugas ini selesai."
                />
              </label>
            )}
          </>
        ) : (
          <>
            <label>
              Nama tugas
              <input name="title" required maxLength={200} />
            </label>
            <label>
              Bagian
              <select
                name="area"
                defaultValue={area ?? pending(ctx.work)[0]?.area}
              >
                {areas.map((k) => (
                  <option key={k} value={k}>
                    {modules[k][0]}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {action.feedback}
        <div className="spread">
          <button type="button" className="text" onClick={close}>
            Batal
          </button>
          <button className="action" disabled={action.busy}>
            {item
              ? item.done
                ? "Buka kembali"
                : "Tandai selesai"
              : "Tambah tugas"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function Tasks({
  ctx,
  area,
  all = false,
}: {
  ctx: Context;
  area?: Area;
  all?: boolean;
}) {
  const priority = useAction();
  const [dialog, open] = useState<Task | "new">();
  const { work, root } = ctx;
  const list = area
    ? work.tasks.filter((t) => t.area === area)
    : all
      ? [...pending(work), ...work.tasks.filter((t) => t.done)]
      : pending(work).slice(0, 3);
  return (
    <section className="card taskbox">
      <div className="spread">
        <h2>
          {area ? "Tugas bagian ini" : all ? "Semua tugas" : "Tugas berikutnya"}
        </h2>
        <button
          className="icon add"
          aria-label="Tambah tugas"
          onClick={() => open("new")}
        >
          <LineIcon name="plus" size={22} />
        </button>
      </div>
      {priority.feedback}
      {list.map((t) => (
        <div className={"task" + (t.done ? " done" : "")} key={t.id}>
          <button
            className="tick"
            aria-label={(t.done ? "Lihat hasil " : "Selesaikan ") + t.title}
            onClick={() => open(t)}
          >
            <span>{t.done && <LineIcon name="check" size={16} />}</span>
          </button>
          {area ? (
            <button className="plain grow" onClick={() => open(t)}>
              <b>{t.title}</b>
              <small>{t.done ? t.outcome : "Catat hasil"}</small>
            </button>
          ) : (
            <a className="group grow" href={root + "/" + t.area}>
              <span className="grow">
                <b>{t.title}</b>
                <small>{modules[t.area][2]}</small>
              </span>
              <LineIcon name="chevronRight" size={16} />
            </a>
          )}
          {all &&
            !t.done &&
            (t.priority ? (
              <span className="priority">Prioritas</span>
            ) : (
              <button
                className="text"
                disabled={priority.busy}
                aria-label={"Prioritaskan " + t.title}
                onClick={() =>
                  priority.run(t.id, (key) =>
                    ctx.save({ kind: "prioritize", id: t.id }, key),
                  )
                }
              >
                Utamakan
              </button>
            ))}
        </div>
      ))}
      {!list.length && (
        <p className="item">
          {area || all
            ? "Belum ada tugas."
            : "Semua tugas selesai. Periksa naskahmu sebelum seminar."}
        </p>
      )}
      {dialog && (
        <TaskDialog
          item={dialog === "new" ? undefined : dialog}
          area={area}
          ctx={ctx}
          close={() => open(undefined)}
        />
      )}
    </section>
  );
}
export function Journey({ ctx }: { ctx: Context }) {
  const { work, root } = ctx;
  const current = pending(work)[0]?.area;
  return (
    <section className="card journey">
      <div className="spread">
        <h2>Peta perjalanan</h2>
        <a className="text" href={root + "/tugas"}>
          Lihat semua <LineIcon name="arrowRight" size={16} />
        </a>
      </div>
      {areas.map((k) => {
        const tasks = work.tasks.filter((t) => t.area === k);
        const count = tasks.filter((t) => t.done).length;
        const complete = !!tasks.length && tasks.length === count;
        return (
          <a
            key={k}
            className={
              "step" +
              (current === k ? " current" : "") +
              (complete ? " complete" : "")
            }
            href={root + "/" + k}
          >
            <span className={"tile " + k}>
              <Art
                name={k === "eksplorasi" ? "bulb" : modules[k][1]}
                size={32}
              />
              {complete && (
                <i>
                  <LineIcon name="check" size={13} />
                </i>
              )}
            </span>
            <span className="stepbody">
              <span className="grow">
                <b>{modules[k][2]}</b>
                <small>
                  {tasks.length
                    ? count + " dari " + tasks.length + " tugas selesai"
                    : "Tambah tugas"}
                </small>
              </span>
              {current === k && <span className="tag">Sedang berjalan</span>}
              <LineIcon name="chevronRight" />
            </span>
          </a>
        );
      })}
    </section>
  );
}
