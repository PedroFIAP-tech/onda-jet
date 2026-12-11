import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { addDias, brl, dataSP, hojeSP, horaSP, isoSP, rotuloDia } from "@/lib/tempo";
import Cronometro from "@/components/Cronometro";
import { mudarStatus } from "./actions";

export const dynamic = "force-dynamic";

const ROTULO: Record<string, string> = {
  aguardando_pix: "Aguardando Pix",
  confirmada: "Confirmada",
  termo_assinado: "Termo assinado",
  na_agua: "Na água",
  finalizada: "Finalizada",
};

const pct = (cfg: any, rec: number, gas: number) => ((cfg?.base_comissao === "liquido" ? rec - gas : rec) * Number(cfg?.pct_comissao || 0)) / 100;

export default async function Agenda({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { dia: diaQ } = await searchParams;
  const hoje = hojeSP();
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(diaQ || "") ? diaQ! : hoje;
  const sb = await supabaseServer();

  // janela dos chips: 3 dias pra trás e 10 pra frente
  const ini = addDias(hoje, -3);
  const fim = addDias(hoje, 11);
  const { data: reservas } = await sb
    .from("reservas")
    .select("id, inicio, fim, valor, extra, status, pago, origem, saiu_em, voltou_em, planos(nome, minutos), clientes(nome, nome_perfil, telefone)")
    .gte("inicio", isoSP(ini < dia ? ini : dia, "00:00"))
    .lt("inicio", isoSP(fim > dia ? fim : addDias(dia, 1), "00:00"))
    .neq("status", "cancelada")
    .order("inicio");

  const { data: naAgua } = await sb
    .from("reservas")
    .select("id, saiu_em, planos(nome, minutos), clientes(nome, nome_perfil)")
    .eq("status", "na_agua");

  const { data: alertas } = await sb
    .from("conversas")
    .select("id, clientes(nome, nome_perfil, telefone)")
    .eq("precisa_humano", true)
    .order("ultima_msg_em", { ascending: false });

  const { data: cfg } = await sb.from("config").select("pct_comissao, base_comissao").eq("id", 1).maybeSingle();
  const { data: gastosHoje } = await sb.from("gastos").select("valor").eq("data", hoje);

  const lista = (reservas || []) as any[];
  const doDia = lista.filter((r) => dataSP(r.inicio) === dia);
  const deHoje = lista.filter((r) => dataSP(r.inicio) === hoje);
  const faturadoHoje = deHoje.filter((r) => r.status === "finalizada").reduce((s, r) => s + Number(r.valor) + Number(r.extra), 0);
  const gasHoje = (gastosHoje || []).reduce((s: number, g: any) => s + Number(g.valor), 0);
  const aguardando = lista.filter((r) => r.status === "aguardando_pix" && dataSP(r.inicio) >= hoje).length;

  const dias: string[] = [];
  for (let i = -3; i <= 10; i++) dias.push(addDias(hoje, i));
  const qtd = (d: string) => lista.filter((r) => dataSP(r.inicio) === d).length;

  return (
    <main className="wrap">
      <div className="hhead">
        <div>
          <span className="mut">
            {new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" })}
          </span>
          <h1>Painel do dia</h1>
        </div>
        <Link className="btn s" href={`/painel/reserva/nova?dia=${dia}`}>+ Reserva manual</Link>
      </div>

      <div className="kpis">
        <div className="kpi"><span className="mut">Reservas hoje</span><b>{deHoje.length}</b></div>
        <div className="kpi"><span className="mut">Na água agora</span><b>{(naAgua || []).length}</b></div>
        <div className="kpi"><span className="mut">Faturado hoje</span><b>{brl(faturadoHoje)}</b></div>
        <div className="kpi hl"><span>Sua parte hoje ({Number(cfg?.pct_comissao || 0)}%)</span><b>{brl(pct(cfg, faturadoHoje, gasHoje))}</b></div>
      </div>

      {(alertas || []).map((c: any) => (
        <div className="alert" key={c.id}>
          <div>
            <b>{c.clientes?.nome || c.clientes?.nome_perfil || `+${c.clientes?.telefone}`}</b> precisa de você no WhatsApp
          </div>
          <Link className="btn" href={`/painel/conversas/${c.id}`}>Responder</Link>
        </div>
      ))}
      {aguardando > 0 && (
        <div className="alert" style={{ background: "var(--pn)", borderColor: "var(--line)" }}>
          <div>
            <b>{aguardando} reserva{aguardando > 1 ? "s" : ""} aguardando Pix</b>
            <div className="mut">O bot já mandou a chave. Confere o comprovante e confirma.</div>
          </div>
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

      <h2>Agenda</h2>
      <div className="chips" style={{ marginTop: 10 }}>
        {dias.map((d) => {
          const [w, n] = rotuloDia(d).split(" ");
          return (
            <Link key={d} href={`/painel?dia=${d}`} className="chip" aria-current={d === dia ? "true" : undefined}>
              {w}
              <br />
              <b>{n}</b>
              {qtd(d) ? ` · ${qtd(d)}` : ""}
            </Link>
          );
        })}
      </div>

      {!doDia.length && (
        <p className="mut" style={{ marginTop: 16 }}>
          Nenhuma reserva em {rotuloDia(dia).toLowerCase()}. Quando o bot fechar uma no WhatsApp, ela aparece aqui sozinha.
        </p>
      )}

      {doDia.map((r) => (
        <div className="row" key={r.id}>
          <div className="t">{horaSP(r.inicio)}</div>
          <div>
            <Link href={`/painel/reserva/${r.id}`} style={{ fontWeight: 700 }}>
              {r.clientes?.nome || r.clientes?.nome_perfil || "Cliente"}
            </Link>{" "}
            {r.origem === "whatsapp" && <span className="wa">· via WhatsApp</span>}
            <div className="mut">
              {r.planos?.nome} · {brl(Number(r.valor) + Number(r.extra))} · {r.pago ? "pago" : "pagamento pendente"}
            </div>
          </div>
          <span className={`bdg b-${r.status}`}>{ROTULO[r.status] || r.status}</span>
          <div className="acts">
            {r.status === "aguardando_pix" && (
              <form action={mudarStatus}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value="confirmada" />
                <button className="btn g">Confirmar Pix</button>
              </form>
            )}
            {["aguardando_pix", "confirmada"].includes(r.status) && (
              <Link className="btn" href={`/painel/reserva/${r.id}/termo`}>Assinar termo</Link>
            )}
            {r.status === "termo_assinado" && (
              <Link className="btn" href={`/painel/reserva/${r.id}/saida`}>Checklist de saída</Link>
            )}
            {r.status === "na_agua" && (
              <Link className="btn" href={`/painel/reserva/${r.id}/entrada`}>Checklist de entrada</Link>
            )}
            {r.status === "finalizada" && <Link className="btn g" href={`/painel/reserva/${r.id}`}>Ver detalhes</Link>}
          </div>
        </div>
      ))}
    </main>
  );
}
