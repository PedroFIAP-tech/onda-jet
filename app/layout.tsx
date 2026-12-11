import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import "./globals.css";

const titulo = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], style: ["italic"], variable: "--f-titulo" });
const corpo = Inter({ subsets: ["latin"], variable: "--f-corpo" });

export const metadata: Metadata = {
  title: "Onda Jet · Central",
  description: "Gestão de reservas de jet ski",
  applicationName: "Onda Jet",
  // iPhone/iPad: nome embaixo do ícone e abre em tela cheia, sem a barra do Safari
  appleWebApp: { capable: true, title: "Onda Jet", statusBarStyle: "black" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#04131f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${corpo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
