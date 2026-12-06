import type { Metadata } from "next";
import { SettingsHub } from "./SettingsHub";

export const metadata: Metadata = { title: "Ayarlar — SocketType" };

export default function SettingsPage() {
  return <SettingsHub />;
}
