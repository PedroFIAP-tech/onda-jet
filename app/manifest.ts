import type { MetadataRoute } from "next";

// Faz o painel virar "app" quando adicionado à tela de início (ícone, nome e tela cheia).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Onda Jet · Central",
    short_name: "Onda Jet",
    description: "Central de reservas do jet ski",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#04131f",
    theme_color: "#04131f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
