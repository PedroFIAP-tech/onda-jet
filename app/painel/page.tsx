import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { addDias, brl, dataSP, hojeSP, horaSP, isoSP, rotuloDia } from "@/lib/tempo";
import { mudarStatus } from "./actions";

export const dynamic = "force-dynamic";

const ROTULO: Record<string, string> = {
  aguardando_pix: "Aguardando Pix",
  confirmada: "Confirmada",
  termo_assinado: "Termo assinado",
  na_agua: "Na água",
  finalizada: "Finalizada",
};

// Próximo passo de cada status
const ACOES: Record<string, { status: string; texto: string; tipo?: string }[]> = {
  aguardando_pix: [
    { status: "confirmada", texto: "Confirmar Pix" },
    { status: "cancelada", texto: "Cancelar", tipo: "r" },
  ],
  confirmada: [
    { status: "na_agua", texto: "Saiu pra água" },
    { status: "cancelada", texto: "Cancelar", tipo: "r" },
  ],
  termo_assinado: [{ status: "na_agua", texto: "Saiu pra água" }],
  na_agua: [{ status: "finalizada", texto: "Voltou · finalizar" }],
  finalizada: [],
};

export default async function Hoje() {
  const sb = await supabaseServer();
  const hoje = hojeSP();

  const { data: reservas } = await sb
    .from("reservas")
    .select("id, inicio, fim, valor, status, pago, origem, planos(nome), clientes(nome, nome_perfil, telefone)")
    .gte("inicio", isoSP(hoje, "00:00"))
    .lt("inicio", isoSP(addDias(hoje, 8), "00:00"))
    .neq("status", "cancelada")
    .order("inicio");

  const { data: alertas } = await sb
    .from("conversas")
    .select("id, clientes(nome, nome_perfil, telefone)")
    .eq("precisa_humano", true)
    .order("ultima_msg_em", { ascending: false });

  const lista = (reservas || []) as any[];
  const deHoje = lista.filter((r) => dataSP(r.inicio) === hoje);
  const previsto = deHoje.reduce((s, r) => s + Number(r.valor), 0);
  const aguardando = lista.filter((r) => r.status === "aguardando_pix").length;
  const naAgua = lista.filter((r) => r.status === "na_agua").length;

  const porDia = new Map<string, any[]>();
  for (const r of lista) {
    const d = dataSP(r.inicio);
    porDia.set(d, [...(porDia.get(d) || []), r]);
  }

  return (
    <main className="wrap">
      <span className="mut">{new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" })}</span>
      <h1>Painel do dia</h1>

      <div className="kpis">
        <div className="kpi"><span className="mut">Reservas hoje</span><b>{deHoje.length}</b></div>
        <div className="kpi"><span className="mut">Na água agora</span><b>{naAgua}</b></div>
        <div className="kpi"><span className="mut">Aguardando Pix</span><b>{aguardando}</b></div>
        <div className="kpi hl"><span>Previsto hoje</span><b>{brl(previsto)}</b></div>
      </div>

      {(alertas || []).map((c: any) => (
        <div className="alert" key={c.id}>
          <div>
            <b>{c.clientes?.nome || c.clientes?.nome_perfil || c.clientes?.telefone}</b> precisa de você no WhatsApp
          </div>
          <Link className="btn" href={`/painel/conversas/${c.id}`}>Responder</Link>
        </div>
      ))}

      {!lista.length && (
        <p className="mut" style={{ marginTop: 24 }}>
          Nenhuma reserva nos próximos dias. Quando o bot fechar uma no WhatsApp, ela aparece aqui sozinha.
        </p>
      )}

      {[...porDia.entries()].map(([dia, rs]) => (
        <section key={dia}>
          <h2>{rotuloDia(dia)}</h2>
          {rs.map((r) => (
            <div className="row" key={r.id}>
              <div className="t">{horaSP(r.inicio)}</div>
              <div>
                <b>{r.clientes?.nome || r.clientes?.nome_perfil || "Cliente"}</b>{" "}
                {r.origem === "whatsapp" && <span className="wa">· via WhatsApp</span>}
                <div className="mut">
                  {r.planos?.nome} · {brl(r.valor)} · +{r.clientes?.telefone}
                  {r.pago ? " · pago" : ""}
                </div>
              </div>
              <span className={`bdg b-${r.status}`}>{ROTULO[r.status] || r.status}</span>
              <div className="acts">
                {(ACOES[r.status] || []).map((a) => (
                  <form action={mudarStatus} key={a.status}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value={a.status} />
                    <button className={`btn ${a.tipo || (a.status === "cancelada" ? "r" : "")}`}>{a.texto}</button>
                  </form>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </main>
  );
}
