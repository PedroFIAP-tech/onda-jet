// Cérebro do bot do WhatsApp.
// Fluxo: menu -> plano -> dia -> horário -> nome -> confirmar -> reserva + Pix -> comprovante
// Dúvidas: lista da base de respostas; texto livre vai pra IA; se ela não souber, chama a equipe.

import { supabaseAdmin } from "./supabase/admin";
import { enviarTexto, enviarBotoes, enviarLista, type Botao, type Linha } from "./whatsapp";
import { getConfig, getRecursoPrincipal, getPlanos, getPlano, horariosLivres, diasDisponiveis, criarReserva } from "./agenda";
import { rotuloDia, brl } from "./tempo";
import { responderDuvida } from "./ia";

type Passo = "menu" | "plano" | "dia" | "hora" | "nome" | "confirmar" | "pix" | "duvida";
type Estado = { passo?: Passo; planoId?: string; data?: string; hora?: string; reservaId?: string; opcoes?: string[] };

export type Entrada = {
  telefone: string;
  nomePerfil?: string;
  tipo: string; // text | interactive | button | image | document | audio ...
  texto: string;
  idResposta?: string; // id do botão/linha da lista que o cliente tocou
  waMessageId: string;
};

type Ctx = { telefone: string; clienteId: string; clienteNome: string | null; conversaId: string; estado: Estado };

const db = () => supabaseAdmin();
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
const capitaliza = (s: string) => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m) => m.toUpperCase());

const MENU: Botao[] = [
  { id: "menu:reservar", titulo: "Reservar" },
  { id: "menu:duvidas", titulo: "Dúvidas" },
  { id: "menu:atendente", titulo: "Falar c/ atendente" },
];
const EM_FLUXO: Passo[] = ["plano", "dia", "hora", "nome", "confirmar"];

// ---------- registro + envio ----------
async function registrar(conversaId: string, autor: "bot" | "sistema", texto: string) {
  await db().from("mensagens").insert({ conversa_id: conversaId, autor, texto });
}
async function texto(ctx: Ctx, t: string) {
  await enviarTexto(ctx.telefone, t);
  await registrar(ctx.conversaId, "bot", t);
}
// As opções ficam guardadas na conversa: no modo sem botões (Evolution), o cliente responde "1", "2"...
async function botoes(ctx: Ctx, t: string, b: Botao[]) {
  ctx.estado.opcoes = b.map((x) => x.id);
  await enviarBotoes(ctx.telefone, t, b);
  await registrar(ctx.conversaId, "bot", `${t}\n${b.map((x) => `[${x.titulo}]`).join(" ")}`);
}
async function lista(ctx: Ctx, t: string, rotulo: string, linhas: Linha[], secao: string) {
  ctx.estado.opcoes = linhas.slice(0, 10).map((x) => x.id);
  await enviarLista(ctx.telefone, t, rotulo, linhas, secao);
  await registrar(ctx.conversaId, "bot", `${t}\n${linhas.map((l) => `• ${l.titulo}`).join("\n")}`);
}

// ---------- entrada principal ----------
export async function processarMensagem(e: Entrada) {
  // 1. cliente (cria na primeira mensagem)
  const dadosCliente: Record<string, string> = { telefone: e.telefone };
  if (e.nomePerfil) dadosCliente.nome_perfil = e.nomePerfil;
  const { data: cliente, error: errCli } = await db()
    .from("clientes")
    .upsert(dadosCliente, { onConflict: "telefone" })
    .select("id, nome")
    .single();
  if (errCli || !cliente) {
    console.error("[bot] erro no cliente", errCli);
    return;
  }

  // 2. conversa (uma por cliente)
  let { data: conversa } = await db().from("conversas").select("*").eq("cliente_id", cliente.id).maybeSingle();
  if (!conversa) {
    const novo = await db().from("conversas").insert({ cliente_id: cliente.id }).select("*").single();
    conversa = novo.data ?? (await db().from("conversas").select("*").eq("cliente_id", cliente.id).single()).data;
  }
  if (!conversa) return;

  // 3. guarda a mensagem (wa_message_id é único: se a Meta reenviar, a gente ignora)
  const ins = await db()
    .from("mensagens")
    .insert({ conversa_id: conversa.id, autor: "cliente", texto: e.texto, wa_message_id: e.waMessageId });
  if (ins.error?.code === "23505") return;
  await db().from("conversas").update({ ultima_msg_em: new Date().toISOString() }).eq("id", conversa.id);

  // 4. se a equipe assumiu, o bot fica quieto e o painel acende o alerta
  if (conversa.modo === "humano") {
    await db().from("conversas").update({ precisa_humano: true }).eq("id", conversa.id);
    return;
  }

  const ctx: Ctx = {
    telefone: e.telefone,
    clienteId: cliente.id,
    clienteNome: cliente.nome,
    conversaId: conversa.id,
    estado: (conversa.estado as Estado) || {},
  };
  await rotear(ctx, e);
  await db().from("conversas").update({ estado: ctx.estado }).eq("id", ctx.conversaId);
}

async function rotear(ctx: Ctx, e: Entrada) {
  const t = norm(e.texto);
  const est = ctx.estado;

  // cliente respondeu com o número de uma opção ("1", "2"...) -> vira o toque no botão
  let id = e.idResposta || "";
  const num = e.texto.trim().match(/^\*?(\d{1,2})\*?[.)]?$/);
  if (!id && num && est.opcoes?.length && est.passo !== "nome") {
    id = est.opcoes[Number(num[1]) - 1] || "";
  }

  // ----- toques em botões e listas -----
  if (id === "menu:reservar") return escolherPlano(ctx);
  if (id === "menu:duvidas") return listarDuvidas(ctx);
  if (id === "menu:atendente") return chamarEquipe(ctx, "Cliente pediu pra falar com atendente");
  if (id.startsWith("plano:")) {
    ctx.estado = { passo: "dia", planoId: id.slice(6) };
    return escolherDia(ctx);
  }
  if (id.startsWith("dia:")) {
    est.data = id.slice(4);
    est.hora = undefined;
    return escolherHora(ctx, 0);
  }
  if (id.startsWith("mais:")) return escolherHora(ctx, Number(id.slice(5)) || 0);
  if (id.startsWith("hora:")) {
    est.hora = id.slice(5);
    if (!ctx.clienteNome) {
      est.passo = "nome";
      return texto(ctx, "Show! Pra registrar a reserva, me manda seu nome completo.");
    }
    return confirmar(ctx);
  }
  if (id === "conf:sim") return fecharReserva(ctx);
  if (id === "conf:mudar") return escolherPlano(ctx);
  if (id === "conf:cancelar") {
    ctx.estado = { passo: "menu" };
    return botoes(ctx, "Tranquilo, não fiz a reserva. Posso te ajudar em mais alguma coisa?", MENU);
  }
  if (id.startsWith("faq:")) return responderFaq(ctx, id.slice(4));

  // ----- texto, foto, documento -----
  if (est.passo === "nome" && e.tipo === "text") {
    const nome = e.texto.trim().replace(/\s+/g, " ");
    if (nome.length < 3) return texto(ctx, "Me manda seu nome completo, por favor.");
    ctx.clienteNome = capitaliza(nome);
    await db().from("clientes").update({ nome: ctx.clienteNome }).eq("id", ctx.clienteId);
    return confirmar(ctx);
  }
  const ehComprovante = e.tipo === "image" || e.tipo === "document" || /comprovante|paguei|pago|pix feito|fiz o pix|transferi/.test(t);
  if (est.passo === "pix" && ehComprovante) return comprovante(ctx);
  if (e.tipo !== "text") return chamarEquipe(ctx, `Cliente mandou ${e.tipo === "image" ? "uma foto" : e.tipo === "audio" ? "um áudio" : "um arquivo"}`);

  if (/^(oi|ola|opa|eai|e ai|bom dia|boa tarde|boa noite|menu|inicio|comecar)\b/.test(t)) return boasVindas(ctx);
  if (/atendente|humano|falar com alguem|falar com uma pessoa/.test(t)) return chamarEquipe(ctx, "Cliente pediu pra falar com atendente");
  if (/reserv|alugar|aluguel|agendar|marcar/.test(t) && !EM_FLUXO.includes(est.passo as Passo)) return escolherPlano(ctx);

  return duvidaLivre(ctx, e.texto);
}

// ---------- etapas ----------
async function boasVindas(ctx: Ctx) {
  const cfg = await getConfig();
  ctx.estado = { passo: "menu" };
  return botoes(ctx, `Opa! Aqui é da ${cfg.nome_negocio}. Bora andar de jet ski? 🌊\n\nComo posso te ajudar?`, MENU);
}

async function escolherPlano(ctx: Ctx) {
  const rec = await getRecursoPrincipal();
  const planos = await getPlanos(rec.id);
  ctx.estado = { passo: "plano" };
  return lista(
    ctx,
    "Escolhe quanto tempo você quer:",
    "Ver opções",
    planos.map((p) => ({ id: `plano:${p.id}`, titulo: p.nome, descricao: brl(p.preco) })),
    "Planos"
  );
}

async function escolherDia(ctx: Ctx) {
  const plano = ctx.estado.planoId ? await getPlano(ctx.estado.planoId) : null;
  if (!plano) return escolherPlano(ctx);
  const dias = await diasDisponiveis(plano);
  if (!dias.length) {
    ctx.estado = { passo: "menu" };
    return botoes(ctx, "Puts, não tenho horário livre nos próximos dias pra esse plano. Quer falar com a equipe?", MENU);
  }
  ctx.estado.passo = "dia";
  return lista(
    ctx,
    `${plano.nome} por ${brl(plano.preco)}. Pra qual dia?`,
    "Escolher dia",
    dias.map((d) => ({ id: `dia:${d}`, titulo: rotuloDia(d) })),
    "Dias com horário"
  );
}

async function escolherHora(ctx: Ctx, offset: number) {
  const { planoId, data } = ctx.estado;
  const plano = planoId ? await getPlano(planoId) : null;
  if (!plano || !data) return escolherPlano(ctx);
  const livres = await horariosLivres(plano, data);
  if (!livres.length) {
    await texto(ctx, "Eita, esse dia acabou de lotar. Escolhe outro:");
    return escolherDia(ctx);
  }
  const pagina = livres.slice(offset, offset + 9);
  const linhas: Linha[] = pagina.map((h) => ({ id: `hora:${h}`, titulo: h }));
  if (livres.length > offset + 9) linhas.push({ id: `mais:${offset + 9}`, titulo: "Mais horários", descricao: "Ver horários mais tarde" });
  ctx.estado.passo = "hora";
  return lista(ctx, `${rotuloDia(data)} · ${plano.nome}. Qual horário?`, "Escolher horário", linhas, "Horários livres");
}

async function confirmar(ctx: Ctx) {
  const { planoId, data, hora } = ctx.estado;
  const plano = planoId ? await getPlano(planoId) : null;
  if (!plano || !data || !hora) return escolherPlano(ctx);
  ctx.estado.passo = "confirmar";
  return botoes(
    ctx,
    `Confere aí:\n\n👤 ${ctx.clienteNome}\n🌊 ${plano.nome}\n📅 ${rotuloDia(data)} às ${hora}\n💰 ${brl(plano.preco)}\n\nPosso confirmar?`,
    [
      { id: "conf:sim", titulo: "Confirmar" },
      { id: "conf:mudar", titulo: "Mudar" },
      { id: "conf:cancelar", titulo: "Cancelar" },
    ]
  );
}

async function fecharReserva(ctx: Ctx) {
  const { planoId, data, hora, passo } = ctx.estado;
  const plano = planoId ? await getPlano(planoId) : null;
  if (passo !== "confirmar" || !plano || !data || !hora) return escolherPlano(ctx);

  const r = await criarReserva({ plano, clienteId: ctx.clienteId, data, hora });
  if (!r.ok && r.motivo === "ocupado") {
    await texto(ctx, "Eita, alguém pegou esse horário agorinha. Escolhe outro:");
    return escolherHora(ctx, 0);
  }
  if (!r.ok) return chamarEquipe(ctx, "Erro ao criar a reserva automática");

  const cfg = await getConfig();
  ctx.estado = { passo: "pix", reservaId: r.id };
  await registrar(ctx.conversaId, "sistema", `Reserva criada · ${rotuloDia(data)} ${hora} · ${plano.nome}`);
  return texto(
    ctx,
    `Reserva feita! ✅\n\n${plano.nome} · ${rotuloDia(data)} às ${hora}\nValor: ${brl(plano.preco)}\n\nPra garantir o horário, faz o Pix:\n🔑 ${cfg.chave_pix}\n\nDepois me manda o comprovante aqui.`
  );
}

async function comprovante(ctx: Ctx) {
  await db().from("conversas").update({ precisa_humano: true }).eq("id", ctx.conversaId);
  await registrar(ctx.conversaId, "sistema", "Comprovante recebido · conferir o Pix e marcar como pago");
  ctx.estado = { passo: "menu" };
  return texto(ctx, "Recebi! A equipe confere o Pix e confirma rapidinho. Qualquer coisa é só chamar 🤙");
}

async function listarDuvidas(ctx: Ctx) {
  const { data: faqs } = await db().from("faq").select("id, pergunta").eq("ativo", true).order("ordem").limit(9);
  ctx.estado = { passo: "duvida" };
  const linhas: Linha[] = (faqs || []).map((f: { id: string; pergunta: string }) => ({ id: `faq:${f.id}`, titulo: f.pergunta }));
  linhas.push({ id: "menu:atendente", titulo: "Outra pergunta", descricao: "Falar com a equipe" });
  return lista(ctx, "Escolhe sua dúvida (ou digita ela aqui):", "Ver dúvidas", linhas, "Dúvidas frequentes");
}

async function responderFaq(ctx: Ctx, faqId: string) {
  const { data: faq } = await db().from("faq").select("resposta").eq("id", faqId).maybeSingle();
  ctx.estado = { passo: "menu" };
  return botoes(ctx, faq?.resposta || "Não achei essa resposta, vou te passar pra equipe.", [
    { id: "menu:reservar", titulo: "Reservar" },
    { id: "menu:duvidas", titulo: "Outra dúvida" },
    { id: "menu:atendente", titulo: "Falar c/ atendente" },
  ]);
}

async function duvidaLivre(ctx: Ctx, pergunta: string) {
  const cfg = await getConfig();
  const rec = await getRecursoPrincipal();
  const planos = await getPlanos(rec.id);
  const { data: faqs } = await db().from("faq").select("pergunta, resposta").eq("ativo", true);
  const resp = await responderDuvida(pergunta, {
    negocio: cfg.nome_negocio,
    faqs: faqs || [],
    precos: planos.map((p) => `${p.nome}: ${brl(p.preco)}`).join("\n"),
    horario: `${cfg.abre.slice(0, 5)} às ${cfg.fecha.slice(0, 5)}`,
  });
  const emFluxo = EM_FLUXO.includes(ctx.estado.passo as Passo);

  if (resp && emFluxo) return texto(ctx, `${resp}\n\nPra continuar a reserva, é só escolher uma das opções que te mandei.`);
  if (resp) return botoes(ctx, resp, MENU);
  if (emFluxo) return texto(ctx, 'Pra eu não errar, escolhe uma das opções que te mandei (pode mandar só o número). Se quiser recomeçar, manda "menu".');
  return chamarEquipe(ctx, `Pergunta fora da base: "${pergunta}"`);
}

async function chamarEquipe(ctx: Ctx, motivo: string) {
  await db().from("conversas").update({ modo: "humano", precisa_humano: true }).eq("id", ctx.conversaId);
  await registrar(ctx.conversaId, "sistema", motivo);
  ctx.estado = { passo: "menu" };
  return texto(ctx, "Beleza! Vou chamar alguém da equipe, já já te respondem por aqui 🙌");
}
