import { processarMensagem } from "@/lib/bot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Webhook da Evolution API (WhatsApp por QR Code).
// Configure na Evolution: URL = https://SEU-SITE.vercel.app/api/evolution?token=SEU_TOKEN, evento MESSAGES_UPSERT.
// O token na URL impede que qualquer um mande mensagem falsa pro sistema.

const TIPOS: Record<string, string> = {
  conversation: "text",
  extendedTextMessage: "text",
  imageMessage: "image",
  documentMessage: "document",
  documentWithCaptionMessage: "document",
  audioMessage: "audio",
  videoMessage: "video",
  stickerMessage: "sticker",
  locationMessage: "location",
};
const ROTULO: Record<string, string> = {
  image: "[foto]",
  document: "[documento]",
  audio: "[áudio]",
  video: "[vídeo]",
  sticker: "[figurinha]",
  location: "[localização]",
};

/** Pega o número de telefone do remetente (o WhatsApp às vezes manda um id "@lid" no lugar do número). */
function telefoneDe(key: any): string | null {
  const candidatos = [key?.remoteJid, key?.remoteJidAlt, key?.senderPn, key?.participant];
  for (const jid of candidatos) {
    if (typeof jid === "string" && jid.endsWith("@s.whatsapp.net")) return jid.split("@")[0];
  }
  return null;
}

export async function GET() {
  return new Response("webhook da Evolution no ar", { status: 200 });
}

export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!process.env.EVOLUTION_WEBHOOK_TOKEN || token !== process.env.EVOLUTION_WEBHOOK_TOKEN) {
    return new Response("token inválido", { status: 401 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return new Response("ok");
  }

  const evento = String(body?.event || "").toLowerCase().replace("_", ".");
  if (evento !== "messages.upsert") return new Response("ok");

  const itens: any[] = Array.isArray(body.data) ? body.data : body.data?.messages || [body.data];
  for (const d of itens) {
    try {
      const key = d?.key;
      if (!key || key.fromMe) continue; // mensagem que nós mesmos mandamos
      const jid: string = key.remoteJid || "";
      if (jid.endsWith("@g.us") || jid.endsWith("@broadcast") || jid.endsWith("@newsletter")) continue; // grupo, status, canal

      const telefone = telefoneDe(key);
      if (!telefone) {
        console.warn("[evolution] não achei o número do remetente", key);
        continue;
      }

      const msg = d.message || {};
      const tipoBruto = d.messageType || Object.keys(msg)[0] || "conversation";
      const tipo = TIPOS[tipoBruto] || tipoBruto;
      const texto =
        msg.conversation ||
        msg.extendedTextMessage?.text ||
        msg.imageMessage?.caption ||
        msg.videoMessage?.caption ||
        msg.documentMessage?.caption ||
        msg.documentWithCaptionMessage?.message?.documentMessage?.caption ||
        ROTULO[tipo] ||
        `[${tipoBruto}]`;

      await processarMensagem({
        telefone,
        nomePerfil: d.pushName || undefined,
        tipo,
        texto,
        waMessageId: key.id,
      });
    } catch (e) {
      console.error("[evolution] erro ao processar", e);
    }
  }

  return new Response("ok");
}
