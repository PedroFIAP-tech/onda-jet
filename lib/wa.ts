import { brl, dataSP, horaSP, rotuloDia } from "./tempo";

/** O bot do WhatsApp só aparece no painel quando NEXT_PUBLIC_WHATSAPP_BOT=on na Vercel. */
export const botLigado = () => process.env.NEXT_PUBLIC_WHATSAPP_BOT === "on";

/** Link que abre a conversa no WhatsApp do celular já com a mensagem escrita (não precisa de bot). */
export function linkWhatsApp(telefone: string | null | undefined, texto: string) {
  const numero = String(telefone || "").replace(/\D/g, "");
  if (numero.length < 10) return null; // reserva manual sem telefone
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

/** Mensagem pronta de acordo com o momento da reserva. */
export function mensagemReserva(r: any, cfg: { nome_negocio?: string; chave_pix?: string } | null) {
  const nome = String(r.clientes?.nome || r.clientes?.nome_perfil || "").split(" ")[0];
  const oi = nome ? `Oi, ${nome}!` : "Oi!";
  const negocio = cfg?.nome_negocio || "Onda Jet";
  const quando = `${rotuloDia(dataSP(r.inicio)).toLowerCase()} às ${horaSP(r.inicio)}`;
  const plano = r.planos?.nome || "";

  if (r.status === "aguardando_pix") {
    return `${oi} Aqui é da ${negocio} 🌊\n\nSua reserva tá separada:\n${plano} · ${quando}\nValor: ${brl(r.valor)}\n\nPra confirmar, faz o Pix:\n🔑 ${cfg?.chave_pix || ""}\n\nE me manda o comprovante aqui 🤙`;
  }
  if (r.status === "finalizada") {
    const total = Number(r.valor) + Number(r.extra || 0);
    return `${oi} Valeu demais por andar com a ${negocio}! 🌊\nTotal: ${brl(total)}.\n\nVolta sempre, e se curtiu, indica pros amigos 🤙`;
  }
  return `${oi} Aqui é da ${negocio} 🌊\n\nPassando pra confirmar sua reserva:\n${plano} · ${quando}\n\nChega uns 10 min antes pra assinar o termo e vestir o colete. Até lá! 🤙`;
}
