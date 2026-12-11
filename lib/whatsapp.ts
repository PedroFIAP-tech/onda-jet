// Envio de mensagens do WhatsApp. Funciona com dois "provedores", escolhidos pela variável WA_PROVIDER:
//
//  - "meta"      (padrão)  WhatsApp Cloud API oficial: botões e listas de verdade.
//  - "evolution"           Evolution API (WhatsApp Web por QR Code, não-oficial): botões e listas
//                          viram texto numerado ("1 - Reservar"), e o cliente responde com o número.
//
// O resto do sistema (bot, painel) chama as mesmas funções e não precisa saber qual está ligado.

export const provedor = () => (process.env.WA_PROVIDER === "evolution" ? "evolution" : "meta");

const corta = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

// ---------------------------------------------------------------- Meta (oficial)
const metaUrl = () =>
  `https://graph.facebook.com/${process.env.WA_API_VERSION || "v23.0"}/${process.env.WA_PHONE_NUMBER_ID}/messages`;

async function enviarMeta(payload: Record<string, unknown>) {
  const r = await fetch(metaUrl(), {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WA_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
  });
  if (!r.ok) {
    console.error("[whatsapp/meta] erro ao enviar", r.status, await r.text());
    return false;
  }
  return true;
}

// ---------------------------------------------------------------- Evolution (QR Code)
async function enviarEvolution(numero: string, texto: string) {
  const base = (process.env.EVOLUTION_URL || "").replace(/\/+$/, "");
  const instancia = encodeURIComponent(process.env.EVOLUTION_INSTANCE || "ondajet");
  try {
    const r = await fetch(`${base}/message/sendText/${instancia}`, {
      method: "POST",
      headers: { apikey: process.env.EVOLUTION_API_KEY || "", "Content-Type": "application/json" },
      body: JSON.stringify({ number: numero, text: texto }),
    });
    if (!r.ok) {
      console.error("[whatsapp/evolution] erro ao enviar", r.status, await r.text());
      return false;
    }
    return true;
  } catch (e) {
    console.error("[whatsapp/evolution] servidor fora do ar?", e);
    return false;
  }
}

/** Monta "1 - Reservar" etc. pro modo sem botões. */
const numerar = (itens: { titulo: string; descricao?: string }[]) =>
  itens.map((x, i) => `*${i + 1}* - ${x.titulo}${x.descricao ? ` (${x.descricao})` : ""}`).join("\n");

// ---------------------------------------------------------------- API usada pelo sistema
export function enviarTexto(para: string, texto: string) {
  return provedor() === "evolution" ? enviarEvolution(para, texto) : enviarMeta({ to: para, type: "text", text: { body: texto } });
}

export type Botao = { id: string; titulo: string };
export function enviarBotoes(para: string, texto: string, botoes: Botao[]) {
  if (provedor() === "evolution") {
    return enviarEvolution(para, `${texto}\n\n${numerar(botoes)}\n\n_Responde com o número_`);
  }
  return enviarMeta({
    to: para,
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: texto },
      action: {
        buttons: botoes.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id, title: corta(b.titulo, 20) } })),
      },
    },
  });
}

export type Linha = { id: string; titulo: string; descricao?: string };
export function enviarLista(para: string, texto: string, rotuloBotao: string, linhas: Linha[], tituloSecao = "Opções") {
  if (provedor() === "evolution") {
    return enviarEvolution(para, `${texto}\n\n${numerar(linhas.slice(0, 10))}\n\n_Responde com o número_`);
  }
  return enviarMeta({
    to: para,
    type: "interactive",
    interactive: {
      type: "list",
      body: { text: texto },
      action: {
        button: corta(rotuloBotao, 20),
        sections: [
          {
            title: corta(tituloSecao, 24),
            rows: linhas.slice(0, 10).map((l) => ({
              id: l.id,
              title: corta(l.titulo, 24),
              ...(l.descricao ? { description: corta(l.descricao, 72) } : {}),
            })),
          },
        ],
      },
    },
  });
}

export async function marcarComoLida(waMessageId: string) {
  if (provedor() === "evolution") return true; // não precisa no modo QR Code
  return enviarMeta({ status: "read", message_id: waMessageId });
}
