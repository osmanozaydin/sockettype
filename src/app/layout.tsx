import type { Metadata } from "next";
import { Manrope, Syne } from "next/font/google";
import "./globals.css";

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SocketType — Türkiye Şarj İstasyonları",
  description:
    "Türkiye’deki elektrikli araç şarj istasyonlarını harita üzerinde keşfedin.",
  applicationName: "SocketType",
  icons: {
    icon: "/brand/icon-app.svg",
    apple: "/brand/icon-app.svg",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0f8f6c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      className={`${syne.variable} ${manrope.variable} h-full antialiased`}
    >
      <body className="min-h-full overscroll-none">{children}</body>
    </html>
  );
}
