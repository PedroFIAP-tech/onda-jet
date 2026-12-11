import Link from "next/link";
import { brl, horaSP } from "@/lib/tempo";
import { linkWhatsApp, mensagemReserva } from "@/lib/wa";
import { mudarStatus } from "@/app/painel/actions";

const ROTULO: Record<string, string> = {
  aguardando_pix: "Aguardando Pix",
  confirmada: "Confirmada",
  termo_assinado: "Termo assinado",
  na_agua: "Na água",
  finalizada: "Finalizada",
  cancelada: "Cancelada",
};

function Acao({ id, status, texto, classe = "" }: { id: string; status: string; texto: string; classe?: string }) {
  return (
    <form action={mudarStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className={`btn ${classe}`}>{texto}</button>
    </form>
  );
}

/** Uma linha da agenda: horário grande, cliente, status e o próximo passo. */
export default function ReservaLinha({ r, cfg }: { r: any; cfg?: { nome_negocio?: string; chave_pix?: string } | null }) {
  const nome = r.clientes?.nome || r.clientes?.nome_perfil || "Cliente";
  const total = Number(r.valor) + Number(r.extra || 0);
  const podeCancelar = ["aguardando_pix", "confirmada", "termo_assinado"].includes(r.status);
  const wa = r.status !== "na_agua" ? linkWhatsApp(r.clientes?.telefone, mensagemReserva(r, cfg || null)) : null;

  return (
    <div className="row">
      <div className="t">{horaSP(r.inicio)}</div>
      <div>
        <Link href={`/painel/reserva/${r.id}`} style={{ fontWeight: 700, textDecoration: "none" }}>
          {nome}
        </Link>{" "}
        {r.origem === "whatsapp" && <span className="wa">· via WhatsApp</span>}
        <div className="mut">
          {r.planos?.nome} · {brl(r.valor)}
          {r.clientes?.telefone && !String(r.clientes.telefone).startsWith("manual") ? ` · +${r.clientes.telefone}` : ""}
          {r.pago ? " · pago" : <span style={{ color: "var(--red)" }}> · Pix pendente</span>}
        </div>
      </div>
      <span className={`bdg b-${r.status}`}>{ROTULO[r.status] || r.status}</span>
      <div className="acts">
        {r.status === "aguardando_pix" && <Acao id={r.id} status="confirmada" texto="Marcar pago" classe="g" />}
        {["aguardando_pix", "confirmada"].includes(r.status) && (
          <Link className="btn" href={`/painel/reserva/${r.id}/termo`}>Assinar termo</Link>
        )}
        {r.status === "termo_assinado" && (
          <Link className="btn" href={`/painel/reserva/${r.id}/saida`}>Checklist de saída</Link>
        )}
        {r.status === "na_agua" && (
          <Link className="btn" href={`/painel/reserva/${r.id}/entrada`}>Checklist de entrada</Link>
        )}
        {r.status === "finalizada" && (
          <span className="mut">
            Total {brl(total)}
            {Number(r.extra) > 0 ? ` (inclui ${brl(r.extra)} de tempo extra)` : ""} ·{" "}
            <Link href={`/painel/reserva/${r.id}`}>ver termo e fotos</Link>
          </span>
        )}
        {wa && (
          <a className="btn zap" href={wa} target="_blank" rel="noreferrer">
            {r.status === "aguardando_pix" ? "Cobrar no WhatsApp" : r.status === "finalizada" ? "Agradecer no WhatsApp" : "Chamar no WhatsApp"}
          </a>
        )}
        {podeCancelar && <Acao id={r.id} status="cancelada" texto="Cancelar" classe="g" />}
      </div>
    </div>
  );
}
