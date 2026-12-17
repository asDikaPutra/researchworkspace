import type { Metadata } from "next";
import { ProjectOverview } from "./overview";
import "../workspace.css";

export const metadata: Metadata = {
  title: "Ikhtisar proyek · Risetku",
  referrer: "no-referrer",
};

type Props = { params: Promise<{ projectId: string }> };

export default async function ProjectPage({ params }: Props) {
  const { projectId } = await params;
  return <ProjectOverview key={projectId} projectId={projectId} />;
}
