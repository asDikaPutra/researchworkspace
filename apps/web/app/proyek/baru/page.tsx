import type { Metadata } from "next";
import { CreateProject } from "./create-project";
import "../workspace.css";

export const metadata: Metadata = {
  title: "Buat proyek baru · Risetku",
  referrer: "no-referrer",
};

export default function BaruPage() {
  return <CreateProject />;
}
