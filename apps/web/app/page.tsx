"use client";
import { useEffect, useState } from "react";
import { fetchSession } from "./proyek/api";
import { Art, LineIcon } from "./proyek/art";
import "./proyek/workspace.css";

export default function Home() {
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    fetchSession(abort.signal)
      .then(() => setSigned(true))
      .catch(() => {});
    return () => abort.abort();
  }, []);
  return (
    <div className="rw public">
      <header>
        <div className="bar wrap">
          <strong>
            <Art name="logo" size={36} />
            Risetku
          </strong>
          <a href={signed ? "/beranda" : "/masuk"} className="action outline">
            {signed ? "Beranda" : "Masuk"}
          </a>
        </div>
      </header>
      <main className="wrap">
        <section className="vista">
          <div>
            <h1>Dari ide sampai seminar</h1>
            <p>
              Susun skripsi atau tesis selangkah demi selangkah. Simpan sumber,
              kembangkan naskah, dan pantau revisi di satu tempat.
            </p>
            <a className="action" href={signed ? "/beranda" : "/daftar"}>
              {signed ? "Buka beranda" : "Buat akun"}
              <LineIcon name="arrowRight" />
            </a>
          </div>
        </section>
        <div className="benefits">
          {(
            [
              [
                "bulb",
                "Temukan topik",
                "Catat minatmu dan rumuskan pertanyaan penelitian.",
              ],
              [
                "books",
                "Kumpulkan bukti",
                "Simpan referensi untuk mendukung tulisanmu.",
              ],
              [
                "review",
                "Tuntaskan revisi",
                "Ubah catatan bimbingan menjadi tugas yang jelas.",
              ],
            ] as const
          ).map(([icon, title, body]) => (
            <section key={title}>
              <Art name={icon} size={42} />
              <h2>{title}</h2>
              <p>{body}</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
