import { Art, LineIcon } from "./art";

export function NewLinks() {
  return (
    <div className="row">
      <a href="/proyek/baru" className="action">
        <LineIcon name="plus" />
        Buat proyek
      </a>
      <a className="text" href="/proyek/baru?jalur=draft">
        Saya sudah punya draf <LineIcon name="arrowRight" />
      </a>
    </div>
  );
}

export function Welcome({ name }: { name: string }) {
  return (
    <>
      <section className="vista">
        <div>
          <h1>
            Halo, {name.trim().split(/\s+/)[0]}! <Art name="wave" size={34} />
          </h1>
          <p>
            Mulai dari ide, sumber bacaan, atau draf yang sudah kamu tulis.
            Judul penelitian bisa menyusul.
          </p>
          <NewLinks />
        </div>
      </section>
      <div className="benefits">
        {(
          [
            [
              "bulb",
              "Mulai dari ide",
              "Catat minat dan masalah yang ingin kamu teliti.",
            ],
            [
              "books",
              "Bawa sumber",
              "Masukkan artikel yang menginspirasi penelitianmu.",
            ],
            [
              "paper",
              "Lanjutkan draf",
              "Tempel tulisan yang sudah ada ke bagian naskah.",
            ],
          ] as const
        ).map(([icon, label, body]) => (
          <section key={label}>
            <Art name={icon} size={40} />
            <h2>{label}</h2>
            <p>{body}</p>
          </section>
        ))}
      </div>
    </>
  );
}
