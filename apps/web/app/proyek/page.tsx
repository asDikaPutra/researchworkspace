import type { Metadata } from "next";
import { ProjectsHub } from "./projects-hub";
import "./workspace.css";

export const metadata: Metadata = {
  title: "Proyek saya · Risetku",
  referrer: "no-referrer",
};

export default function ProyekPage() {
  return <ProjectsHub />;
}
