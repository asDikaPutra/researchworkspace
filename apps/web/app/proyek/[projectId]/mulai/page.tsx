import type { Metadata } from "next";
import { ProjectOnboarding } from "./onboarding";
import "../../workspace.css";

export const metadata: Metadata = {
  title: "Persiapan & pedoman · Risetku",
  referrer: "no-referrer",
};

type Props = { params: Promise<{ projectId: string }> };

export default async function MulaiPage({ params }: Props) {
  const { projectId } = await params;
  return <ProjectOnboarding key={projectId} projectId={projectId} />;
}
