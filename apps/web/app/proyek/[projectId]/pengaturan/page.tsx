import type { Metadata } from "next";
import { ProjectSettings } from "./settings";
import "../../workspace.css";

export const metadata: Metadata = {
  title: "Pengaturan proyek · Risetku",
  referrer: "no-referrer",
};

type Props = { params: Promise<{ projectId: string }> };

export default async function PengaturanPage({ params }: Props) {
  const { projectId } = await params;
  return <ProjectSettings key={projectId} projectId={projectId} />;
}
