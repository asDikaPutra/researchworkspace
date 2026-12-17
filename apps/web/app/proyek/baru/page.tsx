// Keep bookmarked links working without rendering a separate creation screen.
import { redirect } from "next/navigation";

export default async function LegacyCreateProject({
  searchParams,
}: {
  searchParams: Promise<{ jalur?: string | string[] }>;
}) {
  const { jalur } = await searchParams;
  redirect(jalur === "draft" ? "/beranda?buat=draf" : "/beranda?buat=proyek");
}
