import type { components } from "@risetku/contracts";

const examples: {
  degree: components["schemas"]["Project"]["degree"];
  name: string;
  text: string;
}[] = [
  {
    degree: "S1",
    name: "Skripsi Rani",
    text: "Tautkan Artikel A di Pustaka, lalu periksa apakah temuan korelasi mendukung klaim sebab-akibat di Naskah.",
  },
  {
    degree: "S2",
    name: "Tesis Arif",
    text: "Pilih Tesis Arif dari menu proyek. Buka Tinjauan dan lihat tugas yang perlu diperiksa saat populasi berubah ke UMKM.",
  },
];

const labs = [
  {
    title: "Prompt Builder",
    href: "prompt-builder.html",
    body: "Atur gaya mentor, pilih memori penelitian, lalu tinjau permintaan sebelum menyetujui usulan.",
    action: "Susun prompt",
    icon: "M4 6h6m4 0h6M4 12h2m4 0h10M4 18h10m4 0h2M10 4v4m-4 2v4m8 2v4",
  },
  {
    title: "Simulasi keamanan AI",
    href: "simulator.html",
    body: "Coba 12 skenario untuk memeriksa izin, bukti, dan kuota saat bantuan AI dibatasi atau terhenti.",
    action: "Uji skenario",
    icon: "M12 2 3.5 6v6q0 6 8.5 10 8.5-4 8.5-10V6L12 2ZM8 12l3 3 5-6",
  },
];

function Icon({ path }: { path: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <header>
        <div className="wrap bar">
          <strong>
            <Icon path="M12 6Q7 2 2 4v15q5-2 10 2 5-4 10-2V4q-5-2-10 2v15" />
            Risetku
          </strong>
          <a href="/masuk">
            <span>Masuk ke akun →</span>
          </a>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <div className="mascot" aria-hidden="true" />
          <div className="intro">
            <h1>Belajar menilai bukti dan merevisi proposal</h1>
            <p>
              Ikuti penelitian Rani atau Arif. Periksa sumber dan lihat dampak
              keputusan sebelum mengubah naskah.
            </p>
            <a className="start" href="/lab/workspace/index.html">
              Buka ruang latihan <Icon path="M4 12h16m-6-6 6 6-6 6" />
            </a>
          </div>
        </section>
        <details>
          <summary>Panduan latihan S1 dan S2</summary>
          <div className="grid">
            {examples.map((item) => (
              <section key={item.degree}>
                <h3>
                  {item.degree} · {item.name}
                </h3>
                <p>{item.text}</p>
              </section>
            ))}
          </div>
        </details>
        <h2>Kenali cara kerja mentor AI</h2>
        <div className="grid">
          {labs.map((lab) => (
            <a className="lab" key={lab.href} href={"/lab/" + lab.href}>
              <span className="badge">
                <Icon path={lab.icon} />
              </span>
              <h3>{lab.title}</h3>
              <p>{lab.body}</p>
              <span className="link">
                {lab.action} <Icon path="M5 12h14m-5-5 5 5-5 5" />
              </span>
            </a>
          ))}
        </div>
        <footer>
          Gunakan data contoh saja. Perubahan tersimpan di peramban. Simulasi
          tidak menghubungi penyedia AI.
        </footer>
      </main>
    </>
  );
}
