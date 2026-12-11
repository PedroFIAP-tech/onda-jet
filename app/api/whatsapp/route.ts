import crypto from "node:crypto";
import { processarMensagem } from "@/lib/bot";
import { marcarComoLida } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET: a Meta chama uma vez pra validar o webhook
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  if (p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === process.env.WA_VERIFY_TOKEN) {
    return new Response(p.get("hub.challenge") || "", { status: 200 });
  }
  return new Response("token inválido", { status: 403 });
}

function assinaturaValida(corpo: string, assinatura: string | null) {
  const segredo = process.env.WA_APP_SECRET;
  if (!segredo) return true; // sem App Secret configurado, não confere (ok pra teste)
  if (!assinatura?.startsWith("sha256=")) return false;
  const esperado = "sha256=" + crypto.createHmac("sha256", segredo).update(corpo).digest("hex");
  const a = Buffer.from(assinatura);
  const b = Buffer.from(esperado);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// POST: cada mensagem que o cliente manda chega aqui
export async function POST(req: Request) {
  const corpo = await req.text();
  if (!assinaturaValida(corpo, req.headers.get("x-hub-signature-256"))) {
    return new Response("assinatura inválida", { status: 401 });
  }

  let json: any;
  try {
    json = JSON.parse(corpo);
  } catch {
    return new Response("ok", { status: 200 });
  }

  for (const entry of json?.entry || []) {
    for (const change of entry?.changes || []) {
      const v = change?.value;
      const nomes: Record<string, string> = {};
      for (const c of v?.contacts || []) nomes[c.wa_id] = c?.profile?.name;

      for (const m of v?.messages || []) {
        const resposta = m.interactive?.button_reply || m.interactive?.list_reply;
        const texto =
          m.text?.body ||
          resposta?.title ||
          m.button?.text ||
          m.image?.caption ||
          m.document?.caption ||
          ({ image: "[foto]", document: "[documento]", audio: "[áudio]", video: "[vídeo]", sticker: "[figurinha]", location: "[localização]" } as Record<string, string>)[m.type] ||
          `[${m.type}]`;

        try {
          await processarMensagem({
            telefone: m.from,
            nomePerfil: nomes[m.from],
            tipo: m.type === "interactive" || m.type === "button" ? "interactive" : m.type,
            texto,
            idResposta: resposta?.id || m.button?.payload,
            waMessageId: m.id,
          });
          await marcarComoLida(m.id);
        } catch (e) {
          console.error("[webhook] erro ao processar", e);
        }
      }
    }
  }

  // Sempre 200, senão a Meta fica reenviando
  return new Response("ok", { status: 200 });
}
