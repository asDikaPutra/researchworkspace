"use strict";
const $ = (q) => document.querySelector(q);
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function icon(name, w = 20) {
  return (
    '<svg aria-hidden="true" width="' +
    w +
    '" height="' +
    w +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    icons[name] +
    "</svg>"
  );
}
function btn(a, label, c = "outline", title = "") {
  return (
    '<button type="button" class="' +
    c +
    '" data-do="' +
    a +
    '" ' +
    (title ? 'aria-label="' + title + '" title="' + title + '"' : "") +
    ">" +
    label +
    "</button>"
  );
}
const bare = (a, i, title) => btn(a, icon(i), "bare", title);
const primary = (a, t) => btn(a, t + " " + icon("arrow-right", 18), "primary");
const option = (a, i, t, d = "", selected = false) =>
  btn(
    a,
    i +
      '<span class="grow"><strong>' +
      esc(t) +
      "</strong><small>" +
      esc(d) +
      "</small></span>" +
      icon(selected ? "check" : "chevron-right", 17),
    "option" + (selected ? " selected" : ""),
  );
const card = (t, body) =>
  '<section class="card panel"><h2>' + t + "</h2>" + body + "</section>";
const hint = (s, w = false) =>
  '<div class="hint' + (w ? " warn" : "") + '">' + s + "</div>";
const pill = (s, c = "") => '<span class="pill ' + c + '">' + s + "</span>";
const userIcon = '<img class="avatar" src="assets/rani.svg" alt="">';
const pages = [
  "Ikhtisar",
  "Eksplorasi",
  "Pustaka",
  "Rancangan",
  "Naskah",
  "Tinjauan",
  "Seminar",
];
const symbols = ["home", "compass", "books", "plan", "paper", "review", "cap"];
const stages = [
  "Eksplorasi topik",
  "Kajian pustaka",
  "Metode penelitian",
  "Penulisan proposal",
  "Seminar proposal",
];
const stageArt = ["bulb", "books", "plan", "paper", "cap"];
const evidence =
  "Pada sampel satu fakultas, kemudahan penggunaan berkorelasi positif dengan niat memakai perpustakaan digital.";
const baseText =
  "Kemudahan penggunaan menyebabkan peningkatan niat memakai perpustakaan digital pada seluruh mahasiswa Indonesia.";
const baseSample =
  "Partisipan penelitian ini berasal dari perusahaan besar yang telah menggunakan sistem informasi selama satu tahun.";
const storageKey = "risetku.demo.v1";
function sample(arif) {
  const title = arif
    ? "Adopsi sistem informasi pada organisasi"
    : "Penggunaan perpustakaan digital";
  return {
    name: arif ? "Arif" : "Rani",
    level: arif ? "S2" : "S1",
    title,
    arif,
    changed: false,
    link: arif,
    mode: "Manual",
    seen: false,
    topic: title,
    texts: [arif ? baseSample : baseText],
    draft: arif ? baseSample : baseText,
    question: arif
      ? "Bagaimana pelaku usaha menggunakan sistem informasi?"
      : "Bagaimana hubungan kemudahan penggunaan dengan niat memakai perpustakaan digital?",
    method: "Survei",
    population: arif ? "Perusahaan besar" : "Mahasiswa satu fakultas",
    tasks: [
      ["Memilih topik", 0, true, "g1"],
      ["Merumuskan pertanyaan", 0, true, "g1"],
      ["Mencari artikel", 1, true, "g2"],
      ["Membandingkan studi", 1, true, "g2"],
      [
        arif ? "Menetapkan kriteria sampel" : "Menentukan metode",
        2,
        true,
        "g3",
      ],
      [
        arif ? "Mengubah populasi ke UMKM" : "Lengkapi teknik sampling",
        2,
        false,
        arif ? "g5" : "g3",
      ],
      [
        arif ? "Jelaskan alasan survei" : "Periksa bukti pendukung",
        3,
        false,
        arif ? "g3" : "g2",
      ],
      [
        arif ? "Tinjau batas generalisasi" : "Tinjau konsistensi naskah",
        3,
        false,
        "g4",
      ],
    ],
    sources: [],
    sourcesUsed: [],
    note: "",
    reviewNote: "",
    extra: [],
    rehearsal: "",
  };
}
function initial() {
  return { items: [sample(false), sample(true)], active: 0 };
}
let db;
try {
  db = JSON.parse(localStorage.getItem(storageKey)) || initial();
} catch {
  db = initial();
}
let s = db.items[db.active],
  page = 0,
  timer,
  saveTimer,
  volatile = false,
  selection = null,
  draftVersion;
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(db));
    volatile = false;
  } catch {
    volatile = true;
  }
}
function toast(t) {
  clearTimeout(timer);
  $("#toast").textContent = t;
  timer = setTimeout(() => ($("#toast").textContent = ""), 3600);
}
const dlg = $("dialog");
function modal(t, content) {
  dlg.innerHTML =
    '<div class="split"><h2 id="modalTitle">' +
    t +
    "</h2>" +
    bare("close", "x", "Tutup") +
    '</div><div class="panel">' +
    content +
    "</div>";
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function progress() {
  const n = s.tasks.filter((t) => t[2]).length,
    total = s.tasks.length;
  return { n, total, pct: Math.round((n / total) * 100) };
}
const openTasks = () => s.tasks.map((t, i) => i).filter((i) => !s.tasks[i][2]);
function stats() {
  let { n, total, pct } = progress();
  return n + "/" + total + " tugas · " + pct + "%";
}
function shell() {
  const count = s.arif
    ? Number(!s.tasks[5][2]) + Number(!s.tasks[6][2])
    : Number(!s.tasks[7][2]);
  const ava = s.arif ? '<span class="avatar">AR</span>' : userIcon;
  $("#shell").innerHTML = `
 <aside id="side"><div class="brand">${art("logo", 36)}Risetku <span class="mobile">${bare("closeMenu", "x", "Tutup menu")}</span></div>
 <button class="project" data-do="projects"><span class="iconbox">${art("cap", 25)}</span>
 <span class="grow"><strong>${esc(s.custom ? s.title : s.arif ? "Tesis Arif" : "Skripsi Rani")}</strong><small>${s.level === "S2" ? "Magister · S2" : "Sarjana · S1"}</small></span>${icon("chevrons-up-down", 16)}</button>
 <div class="eyebrow">Ruang kerja</div><nav aria-label="Ruang kerja">${pages.map((p, i) => '<button data-do="g' + i + '" class="nav ' + (page === i ? 'active" aria-current="page' : "") + '">' + art(symbols[i]) + p + (i === 5 && count ? '<span class="count">' + count + "</span>" : "") + "</button>").join("")}</nav>
 <div class="sidefoot">${btn("settings", icon("settings") + "Pengaturan", "nav")}${btn("help", icon("circle-help") + "Pusat bantuan", "nav")}</div></aside>
 <div class="shade" data-do="closeMenu"></div>
 <div id="area"><header><div class="top">
 <div class="flex">${bare("menu", "panel-left", "Buka atau tutup menu")}<h2>${pages[page]}</h2></div>
 <div class="flex">${page ? btn("mentor", art("star", 21) + '<span class="desktop">Mentor AI</span>', "quiet", "Mentor AI") : ""}${btn("bell", icon("bell", 22) + (s.seen ? "" : '<span class="dot"></span>'), "bare", "Pemberitahuan")}<span class="divider"></span>
 ${btn("profile", ava + '<span class="person">' + (s.arif ? "Arif Rahman" : "Rani Putri") + "</span>" + icon("chevron-down", 16), "profile", "Profil dan proyek")}</div></div></header>
 <main tabindex="-1">${[home, explore, library, design, editor, review, seminar][page]()}</main></div>`;
}
function go(id = page, msg = "") {
  clearTimeout(saveTimer);
  if (dlg.open) dlg.close();
  document.body.classList.remove("open");
  document.body.style.overflow = "";
  page = id;
  selection = null;
  shell();
  window.scrollTo(0, 0);
  if (msg) toast(msg);
}
function taskline(i) {
  const [t, st, done] = s.tasks[i];
  return btn(
    "task" + i,
    '<span class="box ' +
      (done ? "checked" : "") +
      '">' +
      (done ? icon("check", 14) : "") +
      '</span><span class="grow">' +
      esc(t) +
      "<small>" +
      stages[st] +
      "</small></span>" +
      icon("chevron-right", 16),
    "taskline",
  );
}
function home() {
  const { n, total, pct } = progress(),
    todo = openTasks(),
    next = todo[0],
    active = s.tasks[next]?.[1] ?? 4;
  return `<section class="hero"><div>
 <h1 class="flex">Halo, ${s.name}! ${art("wave", 39)}</h1>
 <p>${n === total ? "Semua tugasmu selesai. Yuk, cek kesiapan proposal!" : "Kamu sudah menyelesaikan <b>" + n + " dari " + total + " tugas</b> riset."}</p>
 <div class="progress"><div class="track"><span style="width:${pct}%;${pct ? "" : "padding:0"}"></span></div>${pct}%</div>
 ${primary(next === undefined ? "g6" : "task" + next, next === undefined ? "Cek kesiapan" : "Lanjutkan riset")}</div>
 <img src="assets/pingo.svg" alt="Pingo, penguin bertopi wisuda, sedang membaca buku"></section>
 <div class="grid"><section class="card"><div class="split"><h2>Peta perjalanan</h2>${btn("tasks", "Lihat semua " + icon("arrow-right", 16), "link")}</div>
 <ol class="rail">${stages
   .map((st, i) => {
     const ts = s.tasks.filter((t) => t[1] === i),
       done = ts.filter((t) => t[2]).length,
       ok = done === ts.length && done > 0,
       current = active === i;
     return (
       '<li class="' +
       (ok ? "done" : "") +
       '"><div class="stageIcon">' +
       art(stageArt[i], 35) +
       (ok ? '<span class="check">' + icon("check", 14) + "</span>" : "") +
       "</div>" +
       btn(
         "stage" + i,
         '<span class="grow"><b>' +
           st +
           "</b><small>" +
           (ts.length
             ? done + " dari " + ts.length + " tugas selesai"
             : "Cek kesiapan dan latihan") +
           "</small></span>" +
           (current ? pill("Sedang berjalan") : "") +
           icon("chevron-right", 18),
         "stage" + (current ? " current" : ""),
       ) +
       "</li>"
     );
   })
   .join("")}</ol></section>
 <div class="stack"><section class="card tasks"><div class="split"><h2>Tugas berikutnya</h2>${bare("add", "plus", "Tambah tugas")}</div>
 ${todo.slice(0, 3).map(taskline).join("") || "<p>Semua tugas sudah selesai.</p>"}${todo.length > 3 ? btn("tasks", "Lihat " + todo.length + " tugas", "link") : ""}</section>
 <section class="card mentor"><h2 class="flex">${art("star", 25)}Mentor AI</h2>
 <p>Bingung harus mulai dari mana? Diskusikan risetmu di sini.</p>${btn("mentor", "Tanya Mentor " + icon("arrow-right", 16))}
 <div class="decor">${art("star", 105)}</div></section></div></div>`;
}
function heading(t, p) {
  return '<div class="pageTitle"><h1>' + t + "</h1><p>" + p + "</p></div>";
}
function explore() {
  return (
    heading(
      "Temukan fokus risetmu",
      "Pilih topik berdasarkan akses data dan waktu yang kamu punya.",
    ) +
    '<div class="grid">' +
    card(
      "Pilihan topik",
      option(
        "choose0",
        art("bulb"),
        s.title,
        "Gunakan bahan dan populasi proyek ini.",
        s.topic === s.title,
      ) +
        option(
          "choose1",
          art("compass"),
          "Perbandingan lintas institusi",
          "Perlu verifikasi akses data tambahan.",
          s.topic === "Perbandingan lintas institusi",
        ) +
        btn("customTopic", icon("pencil", 16) + "Tulis topik sendiri"),
    ) +
    card(
      "Keputusan aktif",
      "<b>" +
        esc(s.topic || "Belum dipilih") +
        "</b><p>Populasi · " +
        esc(s.population) +
        "</p>" +
        primary("g3", "Buka rancangan"),
    ) +
    "</div>"
  );
}
function library() {
  return (
    heading(
      "Pustaka riset",
      "Buka sumber untuk memeriksa dukungan sebelum mengutip.",
    ) +
    '<div class="grid">' +
    card(
      "Koleksi sumber",
      '<label>Cari di koleksi<input id="search" placeholder="Judul atau kata kunci"></label><div class="panel" id="results">' +
        sources("") +
        "</div>" +
        btn("sourceAdd", icon("plus") + "Tambah referensi"),
    ) +
    card(
      "Bukti tertaut",
      s.link
        ? "<blockquote>" +
            quote() +
            "</blockquote>" +
            btn("evidence", "Periksa lokasi") +
            primary("g4", "Ke naskah")
        : hint(
            "Belum ada bukti tertaut. Buka Artikel A untuk meninjau kutipan latihan.",
          ),
    ) +
    "</div>"
  );
}
const quote = () =>
  s.arif
    ? "Studi pembanding ini meneliti penggunaan sistem informasi di perusahaan besar."
    : evidence;
function sources(q) {
  return (
    [
      s.arif
        ? "Artikel A · Adopsi sistem informasi"
        : "Artikel A · Perpustakaan digital",
      "Artikel B · Perilaku pengguna",
      ...s.sources,
    ]
      .map((t, i) =>
        t.toLowerCase().includes(q.toLowerCase())
          ? option(
              "source" + i,
              art(i ? "paper" : "books"),
              t,
              i ? "Hanya metadata" : "Teks latihan · Halaman 6",
            )
          : "",
      )
      .join("") || "<p>Judul tidak ditemukan. Coba kata kunci lain.</p>"
  );
}
function design() {
  const draft = s.pending || s;
  return (
    heading(
      "Rancangan penelitian",
      "Hubungkan pertanyaan riset dengan data yang diperlukan.",
    ) +
    '<div class="grid">' +
    card(
      "Pemetaan metode",
      '<form class="panel" id="mapping">' +
        '<label>Pertanyaan penelitian<textarea name="question" required>' +
        esc(draft.question) +
        "</textarea></label>" +
        '<label>Metode<input name="method" required value="' +
        esc(draft.method) +
        '"></label>' +
        "<label>" +
        (s.arif ? "Alasan memilih survei" : "Teknik sampling dan alasan") +
        '<textarea required name="note" placeholder="Tulis pertimbanganmu di sini…">' +
        esc(draft.note) +
        '</textarea></label><button class="primary">Simpan rancangan</button></form>',
    ) +
    card(
      "Konteks riset",
      "<strong>" +
        esc(s.topic || "Topik belum dipilih") +
        "</strong><p>Populasi · " +
        esc(s.population) +
        "</p>" +
        hint(
          s.arif
            ? "Periksa apakah alasan metode sesuai dengan populasi yang aktif."
            : "Akses ke satu fakultas membatasi generalisasi hasil.",
        ) +
        btn("g5", "Periksa tinjauan") +
        btn("g4", "Buka naskah"),
    ) +
    "</div>"
  );
}
function editor() {
  return (
    '<div class="split wrap pageTitle"><div class="flex"><h2>Proposal</h2><span id="saved" class="small" role="status">' +
    (volatile ? "Sesi sementara" : "Tersimpan lokal") +
    " · v" +
    s.texts.length +
    '</span></div><div class="flex wrap">' +
    btn("versions", icon("history", 17) + "Versi") +
    btn("g6", icon("download", 17) + "Ekspor") +
    "</div></div>" +
    '<div class="grid"><section class="doc"><span class="eyebrow">' +
    (s.arif ? "BAB III · METODE" : "BAB I · PENDAHULUAN") +
    "</span><h2>" +
    (s.arif ? "Kriteria sampel" : "Latar belakang") +
    '</h2><textarea id="editor" aria-label="Isi naskah" placeholder="Mulai menulis di sini…">' +
    esc(s.draft) +
    '</textarea></section><div class="stack">' +
    card(
      "Bukti dan sumber",
      s.link
        ? option("evidence", art("books"), "Artikel A", "Buka bukti · hlm. 6")
        : btn("evidence", "Tautkan bukti"),
    ) +
    card(
      "Tinjauan paragraf",
      hint(
        s.arif
          ? s.changed
            ? "Populasi aktif kini UMKM. Tinjau kembali kriteria sampel."
            : "Periksa arahan pembimbing tentang perubahan populasi."
          : "Apakah hubungan yang ditemukan membuktikan sebab-akibat?",
        true,
      ) +
        (s.custom ? "" : btn("example", "Lihat contoh latihan")) +
        primary(
          "verify",
          s.arif ? "Konfirmasi sampel" : "Konfirmasi batas klaim",
        ),
    ) +
    "</div></div>"
  );
}
function review() {
  return (
    heading(
      "Tinjauan dan revisi",
      "Telusuri arahan pembimbing dan periksa dampaknya pada proposal.",
    ) +
    '<div class="grid"><div class="stack">' +
    (s.arif
      ? card(
          "Catatan bimbingan",
          "<blockquote>“Ubah sasaran dari perusahaan besar ke UMKM. Jelaskan alasan pemilihan survei.”</blockquote>" +
            option(
              s.changed ? "g4" : "preview",
              art("plan"),
              "Perubahan populasi",
              s.changed
                ? "UMKM · Periksa naskah"
                : "Lihat dampak sebelum menyetujui",
            ) +
            option(
              "g3",
              art("review"),
              "Alasan pemilihan survei",
              s.tasks[6][2] ? "Selesai" : "Terbuka · Lihat rancangan",
            ),
        )
      : card(
          "Pemeriksaan klaim",
          s.tasks[7][2]
            ? pill("Sudah ditinjau")
            : hint(
                "Periksa jenis hubungan dan batas populasi dalam naskah.",
                true,
              ) +
                "<p>Artikel A membahas korelasi pada satu fakultas. Buka kutipan sebelum mengambil keputusan.</p>" +
                btn("evidence", "Buka sumber"),
        )) +
    card(
      "Catatan pribadi",
      '<label>Masukan pembimbing<textarea id="note" placeholder="Simpan arahan asli di sini…">' +
        esc(s.reviewNote) +
        "</textarea></label>" +
        btn("add", icon("plus", 16) + "Buat tugas dari arahan"),
    ) +
    "</div>" +
    card(
      "Riwayat keputusan",
      s.changed
        ? "<p>Perusahaan besar → <b>UMKM</b></p>" +
            hint(
              "Populasi diperbarui atas arahan pembimbing. Kutipan studi pembanding tetap tersedia.",
            )
        : "<p>Populasi · " + esc(s.population) + "</p>",
    ) +
    '</div><div class="note">' +
    btn("g4", "Buka naskah") +
    "</div>"
  );
}
function seminar() {
  return (
    heading("Persiapan seminar", "Pilih versi yang akan dibawa ke bimbingan.") +
    '<div class="grid">' +
    card(
      "Kesiapan proposal",
      pill(stats()) +
        hint(
          "Progres menunjukkan penyelesaian tugas. Mutu akademik masih perlu dinilai bersama pembimbing.",
        ) +
        (openTasks().length
          ? openTasks().map(taskline).join("")
          : "Semua tugas selesai.") +
        btn("practice", "Latihan seminar · Simulasi"),
    ) +
    card(
      "Ekspor draf",
      '<label>Versi naskah<select id="version">' +
        s.texts
          .map(
            (_, i) =>
              '<option value="' + i + '">Versi ' + (i + 1) + "</option>",
          )
          .reverse()
          .join("") +
        '</select></label><p id="snippet">' +
        esc(s.texts.at(-1).slice(0, 200)) +
        "</p>" +
        hint(
          "Dokumen latihan hanya memuat judul dan bagian yang ditulis. Catatan dan percakapan tetap privat.",
          true,
        ) +
        btn("docx", icon("download") + "Unduh draf DOCX", "primary"),
    ) +
    "</div>"
  );
}
function saveDraft() {
  clearTimeout(saveTimer);
  const el = $("#editor");
  if (!el) return;
  s.draft = el.value;
  if (s.texts.at(-1) !== s.draft) {
    s.texts.push(s.draft);
    s.tasks[s.arif ? 4 : 7][2] = false;
  }
  persist();
  $("#saved").textContent =
    (volatile ? "Sesi sementara" : "Tersimpan lokal") + " · v" + s.texts.length;
}
function finish(idx) {
  s.tasks[idx][2] = true;
  persist();
  go(0, "Hasil dikonfirmasi. " + stats());
}
function showTask(i) {
  const [t, st, done, a] = s.tasks[i];
  modal(
    "Detail tugas",
    pill(stages[st]) +
      "<h3>" +
      esc(t) +
      "</h3>" +
      (done
        ? hint("Tugas sudah selesai. Kamu tetap dapat membuka bagian terkait.")
        : hint(
            i === 4 && s.changed
              ? "Populasi berubah menjadi UMKM. Baca dan perbarui kriteria lama."
              : s.arif && i === 5
                ? "Pratinjau dampak perubahan sebelum mengubah keputusan."
                : "Periksa hasil tugas, lalu konfirmasikan setelah selesai.",
          )) +
      primary(
        a,
        i === 5 && s.arif && !s.changed
          ? "Buka tinjauan"
          : "Buka " + pages[Number(a[1])],
      ) +
      (done
        ? btn("undo" + i, "Tinjau kembali tugas")
        : btn("finish" + i, "Konfirmasi hasil tugas")),
  );
}
function valid(i) {
  if (i >= 8) return "";
  if (i === 0 && !s.topic) return "Pilih topik terlebih dahulu.";
  if (i === 1 && !s.question) return "Lengkapi pertanyaan di Rancangan.";
  if (
    i === 4 &&
    s.arif &&
    s.changed &&
    (!s.draft.trim() || s.draft === baseSample)
  )
    return "Perbarui kriteria sampel di Naskah terlebih dahulu.";
  if (i === 5 && s.arif && !s.changed)
    return "Konfirmasi perubahan populasi di Tinjauan.";
  if (((i === 5 && !s.arif) || (i === 6 && s.arif)) && !s.note.trim())
    return "Lengkapi alasan di Rancangan.";
  if (i === 6 && !s.arif && !s.link) return "Tautkan bukti dari Pustaka.";
  if (i === 7 && s.arif && !s.draft.trim()) return "Lengkapi naskah dahulu.";
  if (
    i === 7 &&
    !s.arif &&
    (!s.link || !s.draft.trim() || s.draft === baseText)
  )
    return "Tautkan bukti dan perbaiki kalimat di Naskah.";
  return "";
}
function decide(i) {
  const err = valid(i);
  if (err)
    return modal(
      "Hasil belum lengkap",
      hint(err, true) + primary(s.tasks[i][3], "Ke bagian terkait"),
    );
  modal(
    "Konfirmasi hasil",
    "<p>" +
      esc(s.tasks[i][0]) +
      "</p>" +
      hint(
        "Konfirmasikan jika kamu telah memeriksa hasilnya. Status ini bisa ditinjau ulang.",
      ) +
      btn("done" + i, "Tandai selesai", "primary"),
  );
}
function projects() {
  modal(
    "Proyek saya",
    db.items
      .map((item, i) =>
        option(
          "project" + i,
          art("cap"),
          item.title,
          item.level + " · " + item.name,
          item === s,
        ),
      )
      .join("") + btn("new", icon("plus") + "Buat proyek latihan"),
  );
}
function mentor() {
  modal(
    "Mentor AI",
    pill("Simulasi lokal · " + pages[page]) +
      "<p>Latihan dengan respons contoh. Tidak ada teks yang dikirim ke layanan AI.</p>" +
      (s.mode === "Manual"
        ? hint(
            "Mode manual aktif. Kamu bisa membuka panduan atau mengaktifkan simulasi tinjauan di pengaturan.",
          ) +
          btn("settings", "Atur mode bantuan") +
          btn("help", "Buka panduan")
        : option("mentor0", art("bulb"), "Apa langkah berikutnya?") +
          option("mentor1", art("books"), "Bagaimana memeriksa bukti?") +
          option("mentor2", art("plan"), "Apa batas metode saya?")),
  );
}
function setMenu(open) {
  document.body.classList.toggle("open", open);
  $("#area").inert = open;
  $("body").style.overflow = open ? "hidden" : "";
  if (open) $("#side button").focus();
  else $("[data-do=menu]").focus();
}
window.addEventListener("resize", () => {
  if (innerWidth > 980 && document.body.classList.contains("open"))
    setMenu(false);
});
function action(a) {
  const i = Number(a.match(/\d+$/)?.[0]);
  if (a === "close") {
    dlg.close();
    if (selection && $("#editor")) {
      $("#editor").focus();
      $("#editor").setSelectionRange(...selection);
    }
    selection = null;
    return;
  }
  if (a === "menu") {
    const mobile = innerWidth <= 980;
    document.body.classList.toggle(mobile ? "open" : "collapsed");
    if (mobile) setMenu(document.body.classList.contains("open"));
    return;
  }
  if (a === "closeMenu") {
    setMenu(false);
    return;
  }
  if (a === "evidence" && $("#editor"))
    selection = [$("#editor").selectionStart, $("#editor").selectionEnd];
  saveDraft();
  if (/^g\d+$/.test(a)) return go(i);
  if (/^stage\d/.test(a)) {
    const rows = s.tasks
      .map((t, j) => (t[1] === i ? taskline(j) : ""))
      .join("");
    return modal(
      stages[i],
      "<div>" +
        rows +
        "</div>" +
        primary("g" + [1, 2, 3, 4, 6][i], "Buka " + pages[[1, 2, 3, 4, 6][i]]),
    );
  }
  if (/^task\d/.test(a)) return showTask(i);
  if (/^finish\d/.test(a)) return decide(i);
  if (/^done\d/.test(a)) return finish(i);
  if (/^undo\d/.test(a)) {
    s.tasks[i][2] = false;
    persist();
    return go(0, "Tugas dibuka kembali");
  }
  if (/^project\d/.test(a)) {
    db.active = i;
    s = db.items[i];
    persist();
    return go(0);
  }
  if (/^source\d/.test(a))
    return i
      ? modal(
          "Metadata sumber",
          hint(
            "Teks belum tersedia. Sumber ini belum dapat dipakai sebagai bukti hasil penelitian.",
          ) + btn("close", "Kembali"),
        )
      : action("evidence");
  if (/^choose\d/.test(a))
    return modal(
      "Konfirmasi topik",
      '<form id="topic" class="panel"><input name="topic" type="hidden" value="' +
        esc(i ? "Perbandingan lintas institusi" : s.title) +
        '">' +
        hint(
          i
            ? "Akses lintas institusi belum terverifikasi. Pastikan izin tersedia sebelum menggunakan data."
            : esc(s.title),
        ) +
        '<button class="primary">Pilih topik ini</button></form>',
    );
  if (/^mentor\d/.test(a))
    return modal(
      "Mentor · Contoh respons",
      hint(
        [
          openTasks().length
            ? "Mulai dengan tugas “" +
              esc(s.tasks[openTasks()[0]][0]) +
              "”. Hasil apa yang ingin kamu bawa ke bimbingan?"
            : "Tinjau versi proposal sebelum bimbingan.",
          "Baca lokasi sumber. Apakah pernyataanmu melampaui cakupan sampel atau jenis hubungan yang diteliti?",
          "Survei deskriptif saja belum dapat menjelaskan sebab-akibat. Bagaimana kamu membatasi kesimpulan?",
        ][i],
      ) +
        primary(
          ["tasks", "evidence", "g3"][i],
          ["Buka tugas", "Periksa bukti", "Buka rancangan"][i],
        ) +
        btn("mentor", "Pertanyaan lain"),
    );
  if (/^v\d/.test(a)) {
    draftVersion = i;
    return modal(
      "Versi " + (i + 1),
      "<blockquote>" +
        esc(s.texts[i]) +
        "</blockquote>" +
        hint("Pemulihan membuat versi baru dan mempertahankan riwayat.") +
        btn("restore", "Pulihkan salinan", "primary") +
        btn("versions", "Kembali"),
    );
  }
  switch (a) {
    case "projects":
      return projects();
    case "profile":
      return modal(
        "Profil latihan",
        '<div class="flex">' +
          art("cap", 35) +
          "<b>" +
          s.name +
          " · " +
          s.level +
          "</b></div>" +
          hint(
            "Kamu memakai proyek contoh. Perubahan disimpan di peramban ini jika penyimpanan lokal tersedia.",
          ) +
          btn("projects", "Ganti proyek") +
          btn("settings", "Pengaturan proyek"),
      );
    case "new":
      return modal(
        "Proyek latihan baru",
        '<form id="new" class="panel"><label>Nama kerja<input name="name" required maxlength="65"></label><label>Jenjang<select name="level"><option>S1</option><option>S2</option></select></label><label>Titik awal<select name="entry"><option value="1">Ide atau topik</option><option value="2">Sumber</option><option value="4">Draf</option></select></label>' +
          hint(
            "Proyek lokal memakai bahan latihan sesuai jenjang. Hindari memasukkan data pribadi atau naskah rahasia.",
          ) +
          '<button class="primary">Buat proyek</button></form>',
      );
    case "settings":
      return modal(
        "Pengaturan proyek",
        '<form class="panel" id="settings"><label>Bantuan untuk proyek ini<select name="mode"><option>Manual</option><option ' +
          (s.mode !== "Manual" ? "selected" : "") +
          ">Simulasi tinjauan</option></select></label>" +
          hint(
            "Mode manual menonaktifkan respons mentor. Simulasi hanya menampilkan pertanyaan dan jawaban yang sudah disiapkan.",
          ) +
          '<button class="primary">Simpan pengaturan</button></form>' +
          btn("reset", "Atur ulang seluruh latihan", "quiet"),
      );
    case "reset":
      return modal(
        "Hapus perubahan lokal?",
        hint(
          "Semua proyek dan revisi latihan di peramban ini akan diganti dengan dua proyek awal.",
          true,
        ) +
          btn("close", "Batalkan") +
          btn("resetYes", "Hapus dan mulai ulang"),
      );
    case "resetYes":
      db = initial();
      s = db.items[0];
      persist();
      return go(0);
    case "help":
      return modal(
        "Pusat bantuan",
        hint(
          "Risetku adalah prototipe dengan data sintetis. Simpan hanya contoh latihan di perangkat ini.",
        ) +
          "<b>Rani · S1</b><p>Tautkan artikel A di Pustaka, kemudian batasi klaim di Naskah dan konfirmasi hasil.</p><b>Arif · S2</b><p>Ganti proyek ke tesis Arif. Pratinjau perubahan populasi di Tinjauan lalu perbarui kriteria sampel di Naskah.</p>" +
          btn("projects", "Pilih proyek"),
      );
    case "bell":
      s.seen = true;
      persist();
      $(".dot")?.remove();
      return modal(
        "Pemberitahuan",
        option(
          "g5",
          art("review"),
          "Tinjauan riset",
          s.arif
            ? "Cek arahan dan keputusan populasi."
            : "Periksa batas klaim sebelum bimbingan.",
        ) + option("tasks", art("bulb"), "Progres riset", stats()),
      );
    case "tasks":
      return modal(
        "Semua tugas",
        "<b>" +
          stats() +
          "</b><div>" +
          s.tasks.map((t, j) => taskline(j)).join("") +
          "</div>" +
          btn("add", "Tambah tugas"),
      );
    case "add":
      return modal(
        "Tambah tugas",
        '<form id="add" class="panel"><label>Nama tugas<input name="title" required maxlength="85" value="' +
          esc(page === 5 ? s.reviewNote.slice(0, 85) : "") +
          '"></label><label>Tahap<select name="stage">' +
          stages
            .map((t, j) => '<option value="' + j + '">' + t + "</option>")
            .join("") +
          "</select></label>" +
          hint("Tugas ini akan masuk perhitungan progres proyek.") +
          '<button class="primary">Simpan tugas</button></form>',
      );
    case "customTopic":
      return modal(
        "Topik riset",
        '<form class="panel" id="topic"><label>Topik pilihan<input name="topic" required maxlength="130"></label><button class="primary">Konfirmasi topik</button></form>',
      );
    case "sourceAdd":
      return modal(
        "Tambah referensi",
        '<form class="panel" id="source"><label>Judul dan penulis<input name="title" required maxlength="170"></label>' +
          hint(
            "Prototipe menyimpan metadata lokal saja. Gunakan Artikel A untuk mencoba bukti tertaut.",
          ) +
          '<button class="primary">Simpan referensi</button></form>',
      );
    case "evidence":
      return modal(
        "Bukti · Artikel A",
        pill("Contoh sintetis · v1") +
          "<blockquote>" +
          quote() +
          "</blockquote><p>Halaman PDF 6 · Halaman cetak 4</p>" +
          hint(
            s.arif
              ? "Pertahankan sebagai studi pembanding meskipun populasi berubah."
              : "Periksa perbedaan korelasi dan sebab-akibat serta batas sampel.",
          ) +
          (s.link
            ? btn("unlink", "Lepas tautan")
            : primary("link", "Tautkan ke naskah")) +
          btn("close", "Kembali"),
      );
    case "link": {
      const pos = selection;
      s.link = true;
      persist();
      go(4, "Bukti tertaut. Periksa dukungannya.");
      if (pos) {
        $("#editor").focus();
        $("#editor").setSelectionRange(...pos);
      }
      return;
    }
    case "unlink":
      s.link = false;
      s.tasks[7][2] = false;
      if (!s.arif) s.tasks[6][2] = false;
      persist();
      return go(page, "Tautan dilepas. Teks tetap tersedia.");
    case "versions":
      return modal(
        "Riwayat versi",
        s.texts
          .map((t, j) =>
            option(
              "v" + j,
              icon("history"),
              "Versi " + (j + 1),
              t.slice(0, 70),
            ),
          )
          .reverse()
          .join(""),
      );
    case "restore":
      s.draft = s.texts[draftVersion];
      s.texts.push(s.draft);
      s.tasks[s.arif ? 4 : 7][2] = false;
      persist();
      return go(4, "Versi dipulihkan sebagai salinan baru.");
    case "example":
      return modal(
        "Contoh latihan",
        "<blockquote>" +
          esc(
            s.arif
              ? "Partisipan berasal dari UMKM yang menggunakan sistem informasi selama satu tahun."
              : evidence,
          ) +
          "</blockquote>" +
          hint(
            "Contoh tetap untuk simulasi. Mengganti paragraf akan membuat versi baru.",
          ) +
          btn("replace", "Gunakan contoh", "primary") +
          btn("close", "Kembali"),
      );
    case "replace":
      $("#editor").value = dlg.querySelector("blockquote").textContent;
      saveDraft();
      return go(4, "Periksa paragraf sebelum mengonfirmasi.");
    case "verify":
      return decide(s.arif ? 4 : 7);
    case "preview":
      return modal(
        "Dampak perubahan",
        pill("Perusahaan besar → UMKM") +
          "<b>Bagian yang perlu ditinjau</b><p>Kriteria sampel akan dibuka kembali. Periksa juga instrumen dan batas generalisasi. Studi pembanding tetap relevan.</p>" +
          hint(
            s.tasks[4][2]
              ? "Progres " +
                  progress().n +
                  "/" +
                  progress().total +
                  " menjadi " +
                  (progress().n - 1) +
                  "/" +
                  progress().total +
                  ". Teks naskah tetap utuh."
              : "Tugas sampel masih terbuka. Naskah tetap utuh.",
            true,
          ) +
          btn("confirm", "Konfirmasi perubahan", "primary") +
          btn("close", "Batalkan"),
      );
    case "confirm":
      s.population = "UMKM";
      s.changed = true;
      s.tasks[4][2] = false;
      s.tasks[4][0] = "Periksa kriteria sampel";
      s.tasks[4][3] = "g4";
      s.tasks[5][3] = "g5";
      persist();
      return go(0, "Populasi diperbarui. Periksa kriteria sampel.");
    case "mentor":
      return mentor();
    case "practice":
      return modal(
        "Latihan mandiri · Contoh",
        '<b>Apa batas generalisasi pada populasi yang kamu pilih?</b><label>Jawaban latihan<textarea id="answer">' +
          esc(s.rehearsal) +
          "</textarea></label>" +
          hint(
            "Periksa apakah jawabanmu menjelaskan sampel, cara pengambilan data dan batas kesimpulan. Tidak ada penilaian otomatis.",
          ) +
          btn("close", "Selesai", "primary"),
      );
    case "docx":
      return exportDoc(Number($("#version").value));
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (b) action(b.dataset.do);
});
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Escape" &&
    !dlg.open &&
    document.body.classList.contains("open")
  )
    action("closeMenu");
});
document.addEventListener("input", (e) => {
  const { id, value } = e.target;
  if (id === "editor") {
    clearTimeout(saveTimer);
    $("#saved").textContent = "Belum tersimpan";
    saveTimer = setTimeout(saveDraft, 2000);
  }
  if (e.target.closest("#mapping")) {
    s.pending = Object.fromEntries(new FormData($("#mapping")));
    persist();
  }
  if (id === "note") {
    s.reviewNote = value;
    persist();
  }
  if (id === "answer") {
    s.rehearsal = value;
    persist();
  }
  if (id === "search") $("#results").innerHTML = sources(value);
  if (id === "version")
    $("#snippet").textContent = s.texts[value].slice(0, 200);
});
window.addEventListener("pagehide", saveDraft);
document.addEventListener("submit", (e) => {
  e.preventDefault();
  let d = Object.fromEntries(new FormData(e.target));
  for (let k in d) d[k] = d[k].trim();
  if (Object.values(d).some((v) => !v)) {
    const el = [...e.target.elements].find((x) => x.name && !x.value.trim());
    if (el) {
      el.value = "";
      el.focus();
      el.reportValidity();
    }
    return;
  }
  let dest = page;
  switch (e.target.id) {
    case "mapping":
      delete s.pending;
      Object.assign(s, d);
      dest = 3;
      break;
    case "new":
      s = sample(d.level === "S2");
      s.custom = true;
      s.title = d.name;
      s.topic = "";
      s.tasks.forEach((t) => (t[2] = false));
      s.texts = [""];
      s.draft = "";
      s.link = false;
      s.question = "";
      db.active = db.items.push(s) - 1;
      dest = Number(d.entry);
      break;
    case "topic":
      s.topic = d.topic;
      dest = 3;
      break;
    case "add":
      s.tasks.push([
        d.title,
        Number(d.stage),
        false,
        "g" + [1, 2, 3, 4, 6][d.stage],
      ]);
      break;
    case "settings":
      s.mode = d.mode;
      break;
    case "source":
      s.sources.push(d.title);
      break;
  }
  persist();
  go(
    dest,
    volatile
      ? "Tersimpan sementara di tab ini."
      : "Perubahan tersimpan di perangkat ini.",
  );
});
function exportDoc(idx) {
  const files = {},
    str = fflate.strToU8;
  files["[Content_Types].xml"] = str(
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  files["_rels/.rels"] = str(
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  const lines = [
    "DRAF LATIHAN · v" + (idx + 1),
    s.title,
    s.arif ? "Kriteria sampel" : "Latar belakang",
    ...s.texts[idx].split("\n"),
  ];
  files["word/document.xml"] = str(
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      lines
        .map(
          (l, i) =>
            "<w:p><w:r>" +
            (i < 3 ? "<w:rPr><w:b/></w:rPr>" : "") +
            '<w:t xml:space="preserve">' +
            esc(l) +
            "</w:t></w:r></w:p>",
        )
        .join("") +
      "</w:body></w:document>",
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([fflate.zipSync(files)], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
  );
  a.download = "Draf-" + s.name + "-v" + (idx + 1) + ".docx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
shell();
