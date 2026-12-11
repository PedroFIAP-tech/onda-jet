"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { enviarTexto } from "@/lib/whatsapp";
import { rotuloDia, dataSP, horaSP, isoSP } from "@/lib/tempo";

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

// ---------- reserva manual (cliente que chegou no píer ou ligou) ----------
export async function criarReservaManual(form: FormData) {
  const nome = String(form.get("nome") || "").trim();
  let tel = String(form.get("telefone") || "").replace(/\D/g, "");
  const planoId = String(form.get("planoId") || "");
  const dia = String(form.get("dia") || "");
  const hora = String(form.get("hora") || "").slice(0, 5);
  const pago = form.get("pago") === "on";
  const voltar = (erro: string) =>
    redirect(`/painel/reserva/nova?erro=${erro}&dia=${dia}&hora=${hora}&nome=${encodeURIComponent(nome)}&telefone=${tel}`);

  if (!nome || !planoId || !dia || !hora) voltar("campos");
  if (tel.length === 10 || tel.length === 11) tel = "55" + tel; // DDD + número -> padrão do WhatsApp
  if (!tel) tel = `manual-${Date.now()}`; // sem telefone: cria um cliente avulso

  const sb = await supabaseServer();
  const { data: plano } = await sb.from("planos").select("id, recurso_id, minutos, preco").eq("id", planoId).single();
  if (!plano) voltar("plano");

  const { data: cliente } = await sb.from("clientes").upsert({ telefone: tel, nome }, { onConflict: "telefone" }).select("id").single();
  if (!cliente) voltar("cliente");

  const inicio = isoSP(dia, hora);
  const fim = new Date(new Date(inicio).getTime() + plano.minutos * 60000).toISOString();
  const { error } = await sb.from("reservas").insert({
    recurso_id: plano.recurso_id,
    plano_id: plano.id,
    cliente_id: cliente.id,
    inicio,
    fim,
    valor: plano.preco,
    origem: "manual",
    pago,
    status: pago ? "confirmada" : "aguardando_pix",
  });
  if (error?.code === "23P01") voltar("ocupado");
  if (error) voltar("erro");

  revalidatePath("/painel", "layout");
  redirect(`/painel/agenda?dia=${dia}`);
}

// ---------- termo e checklists ----------
export async function salvarTermo(a: { reservaId: string; nome: string; cpf: string; assinatura: string }) {
  const sb = await supabaseServer();
  const { error } = await sb
    .from("termos")
    .upsert(
      { reserva_id: a.reservaId, nome: a.nome, cpf: a.cpf, assinatura_url: a.assinatura, assinado_em: new Date().toISOString() },
      { onConflict: "reserva_id" }
    );
  if (error) throw new Error(error.message);

  const { data: r } = await sb.from("reservas").select("cliente_id, status").eq("id", a.reservaId).single();
  if (r) {
    await sb.from("clientes").update({ nome: a.nome, cpf: a.cpf }).eq("id", r.cliente_id);
    if (["aguardando_pix", "confirmada"].includes(r.status)) {
      await sb.from("reservas").update({ status: "termo_assinado" }).eq("id", a.reservaId);
    }
  }
  revalidatePath("/painel", "layout");
}

export async function salvarChecklist(a: {
  reservaId: string;
  tipo: "saida" | "entrada";
  combustivel: string;
  horimetro: number | null;
  itens: Record<string, boolean>;
  avaria: boolean;
  observacao: string | null;
  fotos: string[];
  extra: number;
}) {
  const sb = await supabaseServer();
  const { error } = await sb.from("checklists").upsert(
    {
      reserva_id: a.reservaId,
      tipo: a.tipo,
      combustivel: a.combustivel,
      horimetro: a.horimetro,
      itens: a.itens,
      avaria: a.avaria,
      observacao: a.observacao,
      fotos: a.fotos,
      feito_em: new Date().toISOString(),
    },
    { onConflict: "reserva_id,tipo" }
  );
  if (error) throw new Error(error.message);

  const agora = new Date().toISOString();
  const patch =
    a.tipo === "saida"
      ? { status: "na_agua", saiu_em: agora }
      : { status: "finalizada", voltou_em: agora, extra: a.extra, pago: true };
  await sb.from("reservas").update(patch).eq("id", a.reservaId);
  revalidatePath("/painel", "layout");
}

// ---------- financeiro ----------
export async function adicionarGasto(form: FormData) {
  const descricao = String(form.get("descricao") || "").trim();
  const valor = Number(String(form.get("valor") || "").replace(",", "."));
  const data = String(form.get("data") || "");
  if (!descricao || !(valor > 0)) return;
  const sb = await supabaseServer();
  await sb.from("gastos").insert({ descricao, valor, ...(data ? { data } : {}) });
  revalidatePath("/painel/financeiro");
}

export async function excluirGasto(form: FormData) {
  const sb = await supabaseServer();
  await sb.from("gastos").delete().eq("id", String(form.get("id")));
  revalidatePath("/painel/financeiro");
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
  revalidatePath("/painel/ajustes");
}

export async function excluirFaq(form: FormData) {
  const sb = await supabaseServer();
  await sb.from("faq").delete().eq("id", String(form.get("id")));
  revalidatePath("/painel/ajustes");
}

export async function salvarPreco(form: FormData) {
  const preco = Number(String(form.get("preco")).replace(",", "."));
  if (!(preco >= 0)) return;
  const sb = await supabaseServer();
  await sb.from("planos").update({ preco }).eq("id", String(form.get("id")));
  revalidatePath("/painel/ajustes");
}

export async function salvarConfig(form: FormData) {
  const sb = await supabaseServer();
  await sb
    .from("config")
    .update({
      nome_negocio: String(form.get("nome_negocio") || "Onda Jet").trim(),
      chave_pix: String(form.get("chave_pix") || "").trim(),
      pct_comissao: Number(form.get("pct_comissao") || 10),
      base_comissao: form.get("base_comissao") === "liquido" ? "liquido" : "bruto",
      abre: String(form.get("abre") || "09:00"),
      fecha: String(form.get("fecha") || "18:00"),
      tolerancia_min: Math.max(0, Number(form.get("tolerancia_min") || 5)),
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
