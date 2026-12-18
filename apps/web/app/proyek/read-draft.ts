import { Unzip, UnzipInflate } from "fflate";

export class DraftError extends Error {
  name = "DraftError";
}
const decoder = new TextDecoder("utf-8", { fatal: true });
const invalid =
  "Berkas tidak bisa dibaca. Pilih PDF berteks, DOCX, atau TXT yang tidak terkunci.";
const limit = 100000;
const long =
  "Draf melebihi 100.000 karakter. Pilih bagian yang memuat konteks penelitian.";
function docx(bytes: Uint8Array) {
  // Decompress only the document body. Cap actual bytes, not just ZIP metadata.
  const chunks: Uint8Array[] = [];
  let total = 0,
    done = false,
    entries = 0;
  const zip = new Unzip((file) => {
    if (++entries > 2000) throw new DraftError(invalid);
    if (file.name !== "word/document.xml") return;
    if (done || total) throw new DraftError(invalid);
    file.ondata = (err, chunk, last) => {
      if (err) throw err;
      total += chunk.length;
      if (total > 4 * 1024 * 1024)
        throw new DraftError(
          "Isi DOCX terlalu besar. Simpan bagian yang diperlukan sebagai TXT.",
        );
      chunks.push(chunk);
      done = last;
    };
    file.start();
  });
  zip.register(UnzipInflate);
  for (let n = 0; n < bytes.length && !done; n += 4096)
    zip.push(bytes.subarray(n, n + 4096), n + 4096 >= bytes.length);
  if (!done) throw new DraftError(invalid);
  const xml = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    xml.set(chunk, offset);
    offset += chunk.length;
  }
  const source = decoder.decode(xml);
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new DraftError(invalid);
  const dom = new DOMParser().parseFromString(source, "application/xml");
  if (
    dom.documentElement.localName !== "document" ||
    dom.querySelector("parsererror")
  )
    throw new DraftError(invalid);
  const result: string[] = [];
  for (const node of dom.getElementsByTagNameNS("*", "*")) {
    if (node.localName === "t") result.push(node.textContent ?? "");
    else if (["p", "br", "cr"].includes(node.localName)) result.push("\n");
    else if (node.localName === "tab") result.push(" ");
  }
  return result.join("");
}
async function pdf(bytes: Uint8Array, signal: AbortSignal) {
  if (!decoder.decode(bytes.subarray(0, 5)).startsWith("%PDF-"))
    throw new DraftError(invalid);
  const pdfjs = await import("pdfjs-dist");
  signal.throwIfAborted();
  pdfjs.GlobalWorkerOptions.workerSrc = "/assets/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data: bytes,
    useWorkerFetch: false,
    useWasm: false,
    disableFontFace: true,
    stopAtErrors: true,
  });
  const cancel = () => {
    void task.destroy();
  };
  const timeout = setTimeout(cancel, 25000);
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const doc = await task.promise;
    if (doc.numPages > 100)
      throw new DraftError(
        "PDF melebihi 100 halaman. Pilih bab yang relevan saja.",
      );
    let output = "";
    for (let pageNo = 1; pageNo <= doc.numPages; pageNo++) {
      const page = await doc.getPage(pageNo);
      const content = await page.getTextContent();
      for (const item of content.items) {
        if (!("str" in item)) continue;
        output += item.str + (item.hasEOL ? "\n" : "");
        if (output.length > limit + 100) throw new DraftError(long);
      }
      output += "\n";
      page.cleanup();
    }
    return output;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
    await task.destroy();
  }
}
export async function readDraft(file: File, signal: AbortSignal) {
  if (file.size > 10 * 1024 * 1024)
    throw new DraftError("Ukuran berkas maksimal 10 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const ext = file.name.toLowerCase().split(".").pop();
  let text: string;
  if (ext === "docx") text = docx(bytes);
  else if (ext === "pdf") text = await pdf(bytes, signal);
  else if (ext === "txt") text = decoder.decode(bytes);
  else throw new DraftError(invalid);
  text = text.replace(/\r\n?/g, "\n").trim();
  if (text.length > limit) throw new DraftError(long);
  if (!/\p{L}/u.test(text))
    throw new DraftError(
      "Tidak ada teks yang terbaca. Untuk hasil pindai, gunakan OCR dahulu atau isi secara manual.",
    );
  if ([...text].some((c) => c.charCodeAt(0) < 32 && c !== "\n" && c !== "\t"))
    throw new DraftError(invalid);
  return text;
}
