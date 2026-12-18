"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiError, redirectToLogin, isAbortError } from "./api";
import { LineIcon } from "./art";

export function field(data: FormData, key: string) {
  return String(data.get(key) ?? "").trim();
}
function message(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) redirectToLogin();
    if (error.status === 404 && location.pathname.startsWith("/proyek/"))
      location.replace("/beranda?panel=akses");
    return error.message;
  }
  return "Koneksi terputus. Periksa jaringanmu dan coba lagi.";
}
export function useData<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch((e) => {
        if (!isAbortError(e) && !controller.signal.aborted)
          setError(message(e));
      });
    return () => controller.abort();
  }, [load]);
  const waiting = (
    <main className="rw waiting">
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button className="action" onClick={() => location.reload()}>
            Muat ulang
          </button>
        </>
      ) : (
        <p role="status">Membuka ruang kerja…</p>
      )}
    </main>
  );
  return { data, waiting, error };
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const active = useRef(false);
  async function run(
    payload: unknown,
    job: (key: string) => Promise<void>,
    success = "",
  ) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const signature = JSON.stringify(payload);
      if (attempt.current?.signature !== signature)
        attempt.current = { signature, key: crypto.randomUUID() };
      await job(attempt.current.key);
      attempt.current = null;
      setNotice(success);
    } catch (e) {
      setError(message(e));
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return {
    busy,
    run,
    failed: !!error,
    feedback: error ? (
      <p className="warning" role="alert">
        {error}
      </p>
    ) : notice ? (
      <p className="success" role="status">
        {notice}
      </p>
    ) : null,
  };
}
export function Modal({
  title,
  close,
  children,
  drawer = false,
  anchored = false,
  locked = false,
  className,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
  anchored?: boolean;
  locked?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Close before React removes the dialog so the browser can restore focus.
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={drawer ? "drawer" : anchored ? "project-menu" : className}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        if (!locked) close();
      }}
      onClick={(e) => {
        if (!locked && e.target === e.currentTarget) close();
      }}
    >
      <div className="stack">
        <div className="spread">
          <h2>{title}</h2>
          <button
            className="icon"
            type="button"
            aria-label="Tutup"
            disabled={locked}
            onClick={close}
          >
            <LineIcon name="x" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
