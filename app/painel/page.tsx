import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { addDias, brl, hojeSP, isoSP } from "@/lib/tempo";
import Cena from "@/components/Cena";
import Cronometro from "@/components/Cronometro";
import ReservaLinha from "@/components/ReservaLinha";
import { botLigado } from "@/lib/wa";

export const dynamic = "force-dynamic";

const SELECT = "id, inicio, fim, valor, extra, status, pago, origem, saiu_em, planos(nome, minutos), clientes(nome, nome_perfil, telefone)";

export default async function Hoje() {
  const sb = await supabaseServer();
  const hoje = hojeSP();

  // todas as consultas saem juntas (em vez de uma esperando a outra)
  const [
    { data: deHoje },
    { data: naAgua },
    { count: pendentes },
    { data: alertas },
    { data: cfg },
    { data: gastos },
    { data: fins }, // faturado hoje = locações que terminaram hoje
  ] = await Promise.all([
    sb
      .from("reservas")
      .select(SELECT)
      .gte("inicio", isoSP(hoje, "00:00"))
      .lt("inicio", isoSP(addDias(hoje, 1), "00:00"))
      .neq("status", "cancelada")
      .order("inicio"),
    sb.from("reservas").select(SELECT).eq("status", "na_agua"),
    sb.from("reservas").select("id", { count: "exact", head: true }).eq("status", "aguardando_pix").gte("inicio", isoSP(hoje, "00:00")),
    sb.from("conversas").select("id, clientes(nome, nome_perfil, telefone)").eq("precisa_humano", true).order("ultima_msg_em", { ascending: false }),
    sb.from("config").select("pct_comissao, base_comissao, nome_negocio, chave_pix").eq("id", 1).maybeSingle(),
    sb.from("gastos").select("valor").eq("data", hoje),
    sb.from("reservas").select("valor, extra").eq("status", "finalizada").gte("voltou_em", isoSP(hoje, "00:00")),
  ]);
  const rec = (fins || []).reduce((s: number, r: any) => s + Number(r.valor) + Number(r.extra), 0);
  const gas = (gastos || []).reduce((s: number, g: any) => s + Number(g.valor), 0);
  const pct = Number(cfg?.pct_comissao || 0);
  const sua = ((cfg?.base_comissao === "liquido" ? rec - gas : rec) * pct) / 100;
  const lista = (deHoje || []) as any[];

  return (
    <>
      <Cena />
      <main className="wrap" style={{ paddingTop: 18 }}>
        <div className="hhead">
          <div>
            <span className="mut">
              {new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" })}
            </span>
            <h1>Painel do dia</h1>
          </div>
          {botLigado() ? (
            <Link className="btn s" href="/painel/conversas">Abrir WhatsApp</Link>
          ) : (
            <Link className="btn s" href="/painel/reserva/nova">+ Reserva manual</Link>
          )}
        </div>

        <div className="kpis">
          <div className="kpi"><span className="mut">Reservas hoje</span><b>{lista.length}</b></div>
          <div className="kpi"><span className="mut">Na água agora</span><b>{(naAgua || []).length}</b></div>
          <div className="kpi"><span className="mut">Faturado hoje</span><b>{brl(rec)}</b></div>
          <div className="kpi hl"><span>Sua parte hoje</span><b>{brl(sua)}</b></div>
        </div>

        {(alertas || []).map((c: any) => (
          <div className="alert" key={c.id}>
            <div>
              <b>{c.clientes?.nome || c.clientes?.nome_perfil || `+${c.clientes?.telefone}`}</b> precisa de você no WhatsApp
              <div className="mut">A IA passou a conversa pra equipe</div>
            </div>
            <Link className="btn" href={`/painel/conversas/${c.id}`}>Responder</Link>
          </div>
        ))}

        {!!pendentes && (
          <div className="alert neutro">
            <div>
              <b>
                {pendentes} reserva{pendentes > 1 ? "s" : ""} com Pix pendente
              </b>
              <div className="mut">{botLigado() ? "A IA já cobrou no WhatsApp" : "Usa o botão Cobrar no WhatsApp da reserva"}</div>
            </div>
            <Link className="btn g" href="/painel/agenda">Ver na agenda</Link>
          </div>
        )}

        {(naAgua || []).map((r: any) => (
          <div className="live" key={r.id}>
            <div>
              <span style={{ color: "#9fd8e6", fontSize: 14 }}>Na água agora · {r.planos?.nome}</span>
              <h3 style={{ fontSize: 26 }}>{r.clientes?.nome || r.clientes?.nome_perfil}</h3>
            </div>
            <Cronometro saiuEm={r.saiu_em} minutos={r.planos?.minutos || 60} />
            <Link className="btn" href={`/painel/reserva/${r.id}/entrada`}>Voltou · checklist de entrada</Link>
          </div>
        ))}

        <h2>Agenda de hoje</h2>
        {lista.length ? (
          lista.map((r) => <ReservaLinha key={r.id} r={r} cfg={cfg} />)
        ) : (
          <p className="mut">Nenhuma reserva hoje ainda. Quando a IA fechar uma no WhatsApp, ela aparece aqui.</p>
        )}
      </main>
    </>
  );
}
