"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { enviarTexto } from "@/lib/whatsapp";
import { rotuloDia, dataSP, horaSP } from "@/lib/tempo";

const STATUS = ["aguardando_pix", "confirmada", "termo_assinado", "na_agua", "finalizada", "cancelada"];

// ---------- reservas ----------
export async function mudarStatus(form: FormData) {
  const id = String(form.get("id"));
  const status = String(form.get("status"));
  if (!STATUS.includes(status)) return;

  const sb = await supabaseServer();
  const patch: Record<string, unknown> = { status };
  if (status === "confirmada") patch.pago = true;
  if (status === "na_agua") patch.saiu_em = new Date().toISOString();
  if (status === "finalizada") patch.voltou_em = new Date().toISOString();
  await sb.from("reservas").update(patch).eq("id", id);

  // Pix confirmado: avisa o cliente no WhatsApp (funciona se ele falou com a gente nas últimas 24h)
  if (status === "confirmada") {
    const { data: r } = await sb
      .from("reservas")
      .select("inicio, cliente_id, clientes(telefone), planos(nome)")
      .eq("id", id)
      .single();
    const tel = (r as any)?.clientes?.telefone;
    if (r && tel) {
      const msg = `Pix confirmado! ✅ Te esperamos ${rotuloDia(dataSP(r.inicio)).toLowerCase()} às ${horaSP(r.inicio)}. Chega uns 10 min antes pra assinar o termo e vestir o colete.`;
      const ok = await enviarTexto(tel, msg);
      const { data: conv } = await sb.from("conversas").select("id").eq("cliente_id", r.cliente_id).maybeSingle();
      if (conv) {
        await sb.from("mensagens").insert({ conversa_id: conv.id, autor: ok ? "bot" : "sistema", texto: ok ? msg : "Não deu pra avisar o cliente no WhatsApp (janela de 24h fechada)" });
        await sb.from("conversas").update({ precisa_humano: false }).eq("id", conv.id);
      }
    }
  }
  revalidatePath("/painel", "layout");
}

// ---------- conversas ----------
export async function responder(form: FormData) {
  const conversaId = String(form.get("conversaId"));
  const texto = String(form.get("texto") || "").trim();
  if (!texto) return;

  const sb = await supabaseServer();
  const { data: conv } = await sb.from("conversas").select("id, clientes(telefone)").eq("id", conversaId).single();
  const tel = (conv as any)?.clientes?.telefone;
  if (!tel) return;

  const ok = await enviarTexto(tel, texto);
  await sb.from("mensagens").insert({ conversa_id: conversaId, autor: "equipe", texto });
  if (!ok) {
    await sb.from("mensagens").insert({ conversa_id: conversaId, autor: "sistema", texto: "Falhou o envio. Se o cliente não mandou mensagem nas últimas 24h, o WhatsApp bloqueia resposta livre." });
  }
  await sb.from("conversas").update({ modo: "humano", precisa_humano: false }).eq("id", conversaId);
  revalidatePath("/painel", "layout");
}

export async function assumir(form: FormData) {
  const sb = await supabaseServer();
  await sb.from("conversas").update({ modo: "humano", precisa_humano: false }).eq("id", String(form.get("conversaId")));
  revalidatePath("/painel", "layout");
}

export async function devolverProBot(form: FormData) {
  const sb = await supabaseServer();
  const id = String(form.get("conversaId"));
  await sb.from("conversas").update({ modo: "bot", precisa_humano: false, estado: {} }).eq("id", id);
  await sb.from("mensagens").insert({ conversa_id: id, autor: "sistema", texto: "Conversa devolvida pro bot" });
  revalidatePath("/painel", "layout");
}

export async function marcarVisto(form: FormData) {
  const sb = await supabaseServer();
  await sb.from("conversas").update({ precisa_humano: false }).eq("id", String(form.get("conversaId")));
  revalidatePath("/painel", "layout");
}

// ---------- base de respostas, preços e config ----------
export async function salvarFaq(form: FormData) {
  const sb = await supabaseServer();
  const id = String(form.get("id") || "");
  const dados = {
    pergunta: String(form.get("pergunta") || "").trim(),
    resposta: String(form.get("resposta") || "").trim(),
    ativo: form.get("ativo") === "on",
  };
  if (!dados.pergunta || !dados.resposta) return;
  if (id) await sb.from("faq").update(dados).eq("id", id);
  else await sb.from("faq").insert({ ...dados, ativo: true, ordem: 99 });
  revalidatePath("/painel/respostas");
}

export async function excluirFaq(form: FormData) {
  const sb = await supabaseServer();
  await sb.from("faq").delete().eq("id", String(form.get("id")));
  revalidatePath("/painel/respostas");
}

export async function salvarPreco(form: FormData) {
  const preco = Number(String(form.get("preco")).replace(",", "."));
  if (!(preco >= 0)) return;
  const sb = await supabaseServer();
  await sb.from("planos").update({ preco }).eq("id", String(form.get("id")));
  revalidatePath("/painel/respostas");
}

export async function salvarConfig(form: FormData) {
  const sb = await supabaseServer();
  await sb
    .from("config")
    .update({
      nome_negocio: String(form.get("nome_negocio") || "Onda Jet").trim(),
      chave_pix: String(form.get("chave_pix") || "").trim(),
      pct_comissao: Number(form.get("pct_comissao") || 10),
    })
    .eq("id", 1);
  revalidatePath("/painel", "layout");
}

// ---------- sessão ----------
export async function sair() {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect("/login");
}
