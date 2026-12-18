import { useState } from "react";
import { Modal } from "./ui";
import { Art, LineIcon } from "./art";
import { entries, type Entry } from "./entries";
import { DEGREE_LABELS, type ProjectDegree } from "./api";

export function StartChoices({
  selected,
  choose,
  close,
}: {
  selected?: Entry;
  choose: (entry: Entry) => void;
  close: () => void;
}) {
  return (
    <div className="start-choices">
      <p>Belum punya judul? Santai, itu bisa menyusul.</p>
      <div className="start-grid">
        {(Object.keys(entries) as Entry[]).map((key) => {
          const [icon, title, hint] = entries[key];
          return (
            <button
              key={key}
              type="button"
              className={"start-card " + key}
              data-initial-focus={key === (selected ?? "idea") ? "" : undefined}
              onClick={() => choose(key)}
            >
              <span className="start-art">
                <Art name={icon} size={32} />
              </span>
              <span>
                <b>{title}</b>
                <small>{hint}</small>
              </span>
              <LineIcon name={key === selected ? "check" : "chevronRight"} />
            </button>
          );
        })}
      </div>
      <button className="text" type="button" onClick={close}>
        Atur nanti
      </button>
    </div>
  );
}

export function FirstFields({
  degree,
  setDegree,
  suggestion,
  name,
  setName,
}: {
  name: string;
  setName: (value: string) => void;
  degree: ProjectDegree;
  setDegree: (degree: ProjectDegree) => void;
  suggestion: string;
}) {
  return (
    <>
      <fieldset>
        <legend>Lagi garap apa?</legend>
        <div className="degree-options">
          {(Object.keys(DEGREE_LABELS) as ProjectDegree[]).map((key) => (
            <label key={key} className="group">
              <input
                type="radio"
                name="degree"
                value={key}
                checked={degree === key}
                onChange={() => setDegree(key)}
              />
              {DEGREE_LABELS[key]}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Proyekmu mau dipanggil apa?
        <input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={suggestion}
          maxLength={140}
          aria-describedby="project-hint"
        />
        <small id="project-hint">
          Kosongkan saja kalau mau pakai “{suggestion}”. Bisa diganti nanti.
        </small>
      </label>
    </>
  );
}

export function ResumeProject({
  resume,
  restart,
  later,
}: {
  resume: () => void;
  restart: () => void;
  later: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Modal
      key={String(confirm)}
      title={confirm ? "Hapus jawaban sebelumnya?" : "Mau lanjut dari tadi?"}
      close={later}
    >
      <div className="group">
        <Art name={confirm ? "paper" : "wave"} size={42} />
        <p>
          {confirm
            ? "Kalau mulai ulang, jawaban yang tersimpan di browser ini akan dihapus."
            : "Titik awal risetmu sudah dipilih. Yuk, lanjutkan dari jawaban terakhir!"}
        </p>
      </div>
      <div className="spread">
        <button
          className="text"
          type="button"
          onClick={() => setConfirm(!confirm)}
        >
          {confirm ? "Batal" : "Mulai ulang"}
        </button>
        <button
          className="action"
          type="button"
          data-initial-focus={!confirm ? "" : undefined}
          onClick={confirm ? restart : resume}
        >
          {confirm ? "Hapus dan mulai ulang" : "Lanjutkan"}{" "}
          <LineIcon name="arrowRight" />
        </button>
      </div>
      {!confirm && (
        <button className="text" type="button" onClick={later}>
          Nanti saja
        </button>
      )}
    </Modal>
  );
}
