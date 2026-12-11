// Envio de mensagens pela WhatsApp Cloud API (oficial da Meta).
// Limites da Meta: botões no máximo 3 (título até 20 caracteres);
// lista no máximo 10 linhas (título até 24, descrição até 72).

const versao = () => process.env.WA_API_VERSION || "v23.0";
const url = () => `https://graph.facebook.com/${versao()}/${process.env.WA_PHONE_NUMBER_ID}/messages`;

const corta = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

async function enviar(payload: Record<string, unknown>) {
  const r = await fetch(url(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WA_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
  });
  if (!r.ok) {
    console.error("[whatsapp] erro ao enviar", r.status, await r.text());
    return false;
  }
  return true;
}

export function enviarTexto(para: string, texto: string) {
  return enviar({ to: para, type: "text", text: { body: texto } });
}

export type Botao = { id: string; titulo: string };
export function enviarBotoes(para: string, texto: string, botoes: Botao[]) {
  return enviar({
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
  return enviar({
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

export function marcarComoLida(waMessageId: string) {
  return enviar({ status: "read", message_id: waMessageId });
}
