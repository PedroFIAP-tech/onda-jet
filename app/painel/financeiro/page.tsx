import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { addDias, brl, dataSP, hojeSP, horaSP, isoSP, rotuloDia } from "@/lib/tempo";
import { adicionarGasto, excluirGasto } from "../actions";

export const dynamic = "force-dynamic";

const PERIODOS: [string, string][] = [
  ["hoje", "Hoje"],
  ["7", "7 dias"],
  ["30", "30 dias"],
  ["mes", "Este mês"],
];

function inicioDoPeriodo(p: string) {
  const hoje = hojeSP();
  if (p === "hoje") return hoje;
  if (p === "mes") return hoje.slice(0, 8) + "01";
  return addDias(hoje, -(Number(p) - 1));
}

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p: pq } = await searchParams;
  const p = PERIODOS.some(([k]) => k === pq) ? pq! : "mes";
  const desde = inicioDoPeriodo(p);
  const sb = await supabaseServer();

  const { data: cfg } = await sb.from("config").select("pct_comissao, base_comissao").eq("id", 1).maybeSingle();
  const { data: fins } = await sb
    .from("reservas")
    .select("id, inicio, valor, extra, origem, planos(nome), clientes(nome, nome_perfil)")
    .eq("status", "finalizada")
    .gte("voltou_em", isoSP(desde, "00:00"))
    .order("voltou_em", { ascending: false });
  const { data: gastos } = await sb.from("gastos").select("*").gte("data", desde).order("data", { ascending: false });

  const lista = (fins || []) as any[];
  const rec = lista.reduce((s, r) => s + Number(r.valor) + Number(r.extra), 0);
  const gas = (gastos || []).reduce((s: number, g: any) => s + Number(g.valor), 0);
  const pctC = Number(cfg?.pct_comissao || 0);
  const liquido = cfg?.base_comissao === "liquido";
  const sua = ((liquido ? rec - gas : rec) * pctC) / 100;
  const dono = rec - gas - sua;

  return (
    <main className="wrap">
      <h1>Financeiro</h1>
      <div className="chips" style={{ marginTop: 12 }}>
        {PERIODOS.map(([k, l]) => (
          <Link key={k} href={`/painel/financeiro?p=${k}`} className="chip" aria-current={k === p ? "true" : undefined}>
            {l}
          </Link>
        ))}
      </div>

      <div className="kpis">
        <div className="kpi"><span className="mut">Faturamento</span><b>{brl(rec)}</b></div>
        <div className="kpi"><span className="mut">Gastos</span><b>{brl(gas)}</b></div>
        <div className="kpi hl"><span>Sua parte ({pctC}%)</span><b>{brl(sua)}</b></div>
        <div className="kpi"><span className="mut">Parte do dono</span><b>{brl(dono)}</b></div>
      </div>
      <p className="note">
        Sua % é calculada sobre o {liquido ? "líquido (faturamento menos gastos)" : "faturamento bruto"}; os gastos saem da parte do dono. Dá
        pra trocar em Respostas e preços › Configurações.
      </p>

      <h2>Locações finalizadas · {lista.length}</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Cliente</th>
              <th>Plano</th>
              <th>Origem</th>
              <th className="n">Extra</th>
              <th className="n">Total</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link href={`/painel/reserva/${r.id}`}>
                    {rotuloDia(dataSP(r.inicio))} {horaSP(r.inicio)}
                  </Link>
                </td>
                <td>{r.clientes?.nome || r.clientes?.nome_perfil}</td>
                <td>{r.planos?.nome}</td>
                <td>{r.origem === "whatsapp" ? "WhatsApp" : "Manual"}</td>
                <td className="n">{brl(r.extra)}</td>
                <td className="n">{brl(Number(r.valor) + Number(r.extra))}</td>
              </tr>
            ))}
            {!lista.length && (
              <tr>
                <td colSpan={6} className="mut">Nada finalizado no período.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2>Gastos</h2>
      <form action={adicionarGasto} className="card">
        <div className="grid2">
          <div>
            <label htmlFor="descricao">Descrição</label>
            <input id="descricao" name="descricao" placeholder="Gasolina, manutenção, óleo…" required />
          </div>
          <div className="linha" style={{ marginTop: 0 }}>
            <div style={{ flex: "1 1 120px" }}>
              <label htmlFor="valor">Valor</label>
              <input id="valor" name="valor" type="number" min="0" step="0.01" inputMode="decimal" required />
            </div>
            <div style={{ flex: "1 1 140px" }}>
              <label htmlFor="data">Dia</label>
              <input id="data" name="data" type="date" defaultValue={hojeSP()} />
            </div>
          </div>
        </div>
        <div className="linha">
          <button className="btn s">Lançar gasto</button>
        </div>
      </form>
      <table>
        <tbody>
          {(gastos || []).map((g: any) => (
            <tr key={g.id}>
              <td>{rotuloDia(g.data)}</td>
              <td>{g.descricao}</td>
              <td className="n">{brl(g.valor)}</td>
              <td className="n">
                <form action={excluirGasto}>
                  <input type="hidden" name="id" value={g.id} />
                  <button className="btn r" aria-label={`Apagar ${g.descricao}`}>Apagar</button>
                </form>
              </td>
            </tr>
          ))}
          {!(gastos || []).length && (
            <tr>
              <td className="mut">Nenhum gasto no período.</td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}
