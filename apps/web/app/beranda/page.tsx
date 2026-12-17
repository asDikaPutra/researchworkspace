import { ProjectsHub } from "../proyek/projects-hub";
import "../proyek/workspace.css";
export const metadata = {
  title: "Beranda · Risetku",
  referrer: "no-referrer",
} as const;
export default function Page() {
  return <ProjectsHub home />;
}
