import { CreateButton } from "./create-project";
import { Art, LineIcon } from "./art";

export function NewProjectActions() {
  return (
    <div className="row">
      <CreateButton className="action">
        <LineIcon name="plus" />
        Buat proyek
      </CreateButton>
      <CreateButton draft className="text">
        Saya sudah punya draf <LineIcon name="arrowRight" />
      </CreateButton>
    </div>
  );
}

export function Welcome({ name, resume }: { name: string; resume: boolean }) {
  return (
    <>
      <section className="vista">
        <div>
          <h1>
            Halo, {name.trim().split(/\s+/)[0]}! <Art name="wave" size={34} />
          </h1>
          {resume ? (
            <>
              <p>
                Tadi kamu sudah mulai. Yuk, lanjutkan dari jawaban terakhir!
              </p>
              <CreateButton className="action">
                Lanjutkan persiapan <LineIcon name="arrowRight" />
              </CreateButton>
            </>
          ) : (
            <>
              <p>
                Mulai dari ide, sumber bacaan, atau draf yang sudah kamu tulis.
                Judul penelitian bisa menyusul.
              </p>
              <NewProjectActions />
            </>
          )}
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
              "Unggah draf untuk mengisi konteks penelitianmu.",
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
