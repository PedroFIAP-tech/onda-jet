import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { brl, dataSP, horaSP, rotuloDia } from "@/lib/tempo";
import Cronometro from "@/components/Cronometro";
import { mudarStatus } from "../../actions";
import { linkWhatsApp, mensagemReserva } from "@/lib/wa";

export const dynamic = "force-dynamic";

const ROTULO: Record<string, string> = {
  aguardando_pix: "Aguardando Pix",
  confirmada: "Confirmada",
  termo_assinado: "Termo assinado",
  na_agua: "Na água",
  finalizada: "Finalizada",
  cancelada: "Cancelada",
};
const ITENS: Record<string, string> = {
  casco_ok: "Casco sem avarias",
  colete: "Colete entregue",
  chave_seguranca: "Chave de segurança presa",
  area_explicada: "Área explicada",
  sem_avaria: "Voltou sem avarias",
};

export default async function Reserva({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const [{ data: r }, { data: cfg }] = await Promise.all([
    sb
      .from("reservas")
      .select("*, planos(nome, minutos), clientes(nome, nome_perfil, telefone, cpf), termos(*), checklists(*)")
      .eq("id", id)
      .maybeSingle(),
    sb.from("config").select("nome_negocio, chave_pix").eq("id", 1).maybeSingle(),
  ]);
  if (!r) notFound();

  const res: any = r;
  const termo = Array.isArray(res.termos) ? res.termos[0] : res.termos;
  const checks: any[] = res.checklists || [];
  const saida = checks.find((c) => c.tipo === "saida");
  const entrada = checks.find((c) => c.tipo === "entrada");

  // links temporários (1h) pras fotos e assinatura, que ficam numa pasta privada
  const caminhos = [termo?.assinatura_url, ...(saida?.fotos || []), ...(entrada?.fotos || [])].filter(Boolean);
  const urls: Record<string, string> = {};
  if (caminhos.length) {
    const { data } = await sb.storage.from("fotos").createSignedUrls(caminhos, 3600);
    for (const d of data || []) if (d.signedUrl && d.path) urls[d.path] = d.signedUrl;
  }

  const wa = linkWhatsApp(res.clientes?.telefone, mensagemReserva(res, cfg));
  const cli = res.clientes || {};
  const nome = cli.nome || cli.nome_perfil || "Cliente";
  const usado = res.saiu_em && res.voltou_em ? Math.ceil((new Date(res.voltou_em).getTime() - new Date(res.saiu_em).getTime()) / 60000) : null;

  const blocoChecklist = (c: any, titulo: string) =>
    c && (
      <div className="card">
        <h3>{titulo}</h3>
        <p className="mut">
          {rotuloDia(dataSP(c.feito_em))} {horaSP(c.feito_em)} · combustível {c.combustivel}
          {c.horimetro != null ? ` · horímetro ${String(c.horimetro).replace(".", ",")}` : ""}
        </p>
        <p style={{ margin: "6px 0" }}>
          {Object.entries(c.itens || {})
            .map(([k, v]) => `${v ? "✓" : "✗"} ${ITENS[k] || k}`)
            .join(" · ")}
        </p>
        {c.avaria && <p className="err">Avaria anotada</p>}
        {c.observacao && <p>{c.observacao}</p>}
        <div className="th">
          {(c.fotos || []).map((f: string) =>
            urls[f] ? (
              <a key={f} href={urls[f]} target="_blank" rel="noreferrer">
                <img src={urls[f]} alt="foto do jet" />
              </a>
            ) : null
          )}
        </div>
      </div>
    );

  return (
    <main className="wrap">
      <Link href={`/painel/agenda?dia=${dataSP(res.inicio)}`} className="btn g">‹ Agenda</Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap", marginTop: 14 }}>
        <div>
          <span className="mut">
            {rotuloDia(dataSP(res.inicio))} · {horaSP(res.inicio)} às {horaSP(res.fim)}
          </span>
          <h1>{nome}</h1>
        </div>
        <span className={`bdg b-${res.status}`}>{ROTULO[res.status]}</span>
      </div>

      <div className="kpis">
        <div className="kpi"><span className="mut">Plano</span><b>{res.planos?.nome}</b></div>
        <div className="kpi"><span className="mut">Valor</span><b>{brl(res.valor)}</b></div>
        <div className="kpi"><span className="mut">Tempo extra</span><b>{brl(res.extra)}</b></div>
        <div className="kpi hl"><span>Total</span><b>{brl(Number(res.valor) + Number(res.extra))}</b></div>
      </div>
      <p className="mut">
        +{cli.telefone} {cli.cpf ? `· CPF ${cli.cpf}` : ""} · {res.origem === "whatsapp" ? "reserva pelo WhatsApp" : "reserva manual"} ·{" "}
        {res.pago ? "pago" : "pagamento pendente"}
        {usado != null ? ` · usou ${usado} min de ${res.planos?.minutos}` : ""}
      </p>

      {res.status === "na_agua" && res.saiu_em && (
        <div className="live">
          <Cronometro saiuEm={res.saiu_em} minutos={res.planos?.minutos || 60} />
          <Link className="btn" href={`/painel/reserva/${res.id}/entrada`}>Voltou · checklist de entrada</Link>
        </div>
      )}

      <div className="linha">
        {res.status === "aguardando_pix" && (
          <form action={mudarStatus}>
            <input type="hidden" name="id" value={res.id} />
            <input type="hidden" name="status" value="confirmada" />
            <button className="btn">Confirmar Pix</button>
          </form>
        )}
        {["aguardando_pix", "confirmada"].includes(res.status) && (
          <Link className="btn s" href={`/painel/reserva/${res.id}/termo`}>Assinar termo</Link>
        )}
        {res.status === "termo_assinado" && (
          <Link className="btn" href={`/painel/reserva/${res.id}/saida`}>Checklist de saída</Link>
        )}
        {wa && (
          <a className="btn zap" href={wa} target="_blank" rel="noreferrer">
            {res.status === "aguardando_pix" ? "Cobrar no WhatsApp" : res.status === "finalizada" ? "Agradecer no WhatsApp" : "Chamar no WhatsApp"}
          </a>
        )}
        {["aguardando_pix", "confirmada", "termo_assinado"].includes(res.status) && (
          <form action={mudarStatus}>
            <input type="hidden" name="id" value={res.id} />
            <input type="hidden" name="status" value="cancelada" />
            <button className="btn r">Cancelar reserva</button>
          </form>
        )}
      </div>

      {termo && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Termo assinado</h3>
          <p className="mut">
            {termo.nome} · CPF {termo.cpf} · {rotuloDia(dataSP(termo.assinado_em))} {horaSP(termo.assinado_em)}
          </p>
          {urls[termo.assinatura_url] && (
            <img src={urls[termo.assinatura_url]} alt="assinatura" style={{ background: "#fff", borderRadius: 10, maxWidth: 320, width: "100%" }} />
          )}
        </div>
      )}
      {blocoChecklist(saida, "Checklist de saída")}
      {blocoChecklist(entrada, "Checklist de entrada")}
    </main>
  );
}
