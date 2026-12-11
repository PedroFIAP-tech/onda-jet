"use client";
import { supabaseBrowser } from "./supabase/client";

/** Diminui a foto do celular (que vem com 3–5 MB) pra uns 200–400 KB antes de subir. */
export async function comprimir(arquivo: File, lado = 1280, qualidade = 0.75): Promise<Blob> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = erro;
      i.src = url;
    });
    const escala = Math.min(1, lado / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * escala);
    c.height = Math.round(img.height * escala);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok) => c.toBlob((b) => ok(b || arquivo), "image/jpeg", qualidade));
  } catch {
    return arquivo; // se o navegador não conseguir ler (ex.: HEIC antigo), sobe o original
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Sobe um arquivo pra pasta "fotos" do Storage e devolve o caminho salvo. */
export async function subir(caminho: string, arquivo: Blob, tipo = "image/jpeg") {
  const { error } = await supabaseBrowser().storage.from("fotos").upload(caminho, arquivo, { contentType: tipo, upsert: true });
  if (error) throw new Error(error.message);
  return caminho;
}
