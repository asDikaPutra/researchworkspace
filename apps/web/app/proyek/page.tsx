import { redirect } from "next/navigation";

// Keep existing bookmarks and filtered archive links inside the workspace.
export default async function LegacyProjectList({
  searchParams,
}: {
  searchParams: Promise<{ arsip?: string; akses?: string; q?: string }>;
}) {
  const { arsip, akses, q } = await searchParams;
  const params = new URLSearchParams({
    panel: akses === "0" ? "akses" : arsip === "1" ? "arsip" : "aktif",
  });
  if (typeof q === "string" && q.trim())
    params.set("q", q.trim().slice(0, 100));
  redirect("/beranda?" + params);
}
