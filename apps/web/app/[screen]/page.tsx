import { notFound } from "next/navigation";
import { Access } from "./access";
import "./access.css";

const screens = {
  masuk: "Masuk",
  daftar: "Buat akun",
  "lupa-password": "Lupa kata sandi",
  "reset-password": "Atur ulang kata sandi",
  verifikasi: "Verifikasi email",
  akun: "Keamanan akun",
};

export type Screen = keyof typeof screens;
type Props = { params: Promise<{ screen: string }> };
export const dynamicParams = false;
export const generateStaticParams = () =>
  Object.keys(screens).map((screen) => ({ screen }));
export async function generateMetadata({ params }: Props) {
  const { screen } = await params;
  return {
    title: screens[screen as Screen] + " · Risetku",
    referrer: "no-referrer" as const,
  };
}
export default async function Page({ params }: Props) {
  const { screen } = await params;
  if (!Object.hasOwn(screens, screen)) notFound();
  return <Access screen={screen as Screen} />;
}
