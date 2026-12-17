import { notFound } from "next/navigation";
import { ProjectOverview } from "../overview";
import "../../workspace.css";
const titles = {
  tugas: "Peta kerja",
  profil: "Profil penelitian",
  eksplorasi: "Eksplorasi",
  pustaka: "Pustaka",
  rancangan: "Rancangan",
  naskah: "Naskah",
  tinjauan: "Tinjauan",
  seminar: "Seminar",
};
type Props = { params: Promise<{ projectId: string; area: string }> };
export async function generateMetadata({ params }: Props) {
  const { area } = await params;
  if (!Object.hasOwn(titles, area)) notFound();
  return { title: titles[area as keyof typeof titles] + " · Risetku" };
}
export default async function Page({ params }: Props) {
  const { projectId, area } = await params;
  if (!Object.hasOwn(titles, area)) notFound();
  return (
    <ProjectOverview
      key={projectId + area}
      projectId={projectId}
      area={area as keyof typeof titles}
    />
  );
}
