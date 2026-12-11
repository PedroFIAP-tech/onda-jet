import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import "./globals.css";

const titulo = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], style: ["italic"], variable: "--f-titulo" });
const corpo = Inter({ subsets: ["latin"], variable: "--f-corpo" });

export const metadata: Metadata = {
  title: "Onda Jet · Central",
  description: "Gestão de reservas de jet ski",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#04131f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${corpo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
