import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { brl, hojeSP } from "@/lib/tempo";
import { criarReservaManual } from "../../actions";

export const dynamic = "force-dynamic";

const ERROS: Record<string, string> = {
  campos: "Preenche nome, plano, dia e horário.",
  ocupado: "Esse horário bate com outra reserva. Escolhe outro.",
  plano: "Plano não encontrado.",
  cliente: "Não deu pra salvar o cliente.",
  erro: "Deu erro ao salvar. Tenta de novo.",
};

export default async function NovaReserva({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams;
  const sb = await supabaseServer();
  const { data: planos } = await sb.from("planos").select("id, nome, preco").eq("ativo", true).order("ordem");

  return (
    <main className="wrap" style={{ maxWidth: 680 }}>
      <Link href="/painel/agenda" className="btn g">‹ Agenda</Link>
      <h1 style={{ marginTop: 14 }}>Reserva manual</h1>
      <p className="mut">Pra quem chegou direto no píer ou ligou. A trava do banco não deixa marcar em cima de outra reserva.</p>
      {q.erro && <p className="err">{ERROS[q.erro] || ERROS.erro}</p>}
      <form action={criarReservaManual} className="card">
        <div className="grid2">
          <div>
            <label htmlFor="nome">Nome do cliente</label>
            <input id="nome" name="nome" defaultValue={q.nome || ""} required />
          </div>
          <div>
            <label htmlFor="telefone">WhatsApp (com DDD)</label>
            <input id="telefone" name="telefone" inputMode="tel" defaultValue={q.telefone || ""} placeholder="11 99999-9999" />
            <p className="note" style={{ margin: "4px 0 0" }}>Com o número dá pra mandar a cobrança e a confirmação pelo WhatsApp com um toque.</p>
          </div>
          <div>
            <label htmlFor="planoId">Plano</label>
            <select id="planoId" name="planoId" required>
              {(planos || []).map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.nome} · {brl(p.preco)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="dia">Dia</label>
            <input id="dia" name="dia" type="date" defaultValue={q.dia || hojeSP()} required />
          </div>
          <div>
            <label htmlFor="hora">Horário</label>
            <input id="hora" name="hora" type="time" step={1800} defaultValue={q.hora || "10:00"} required />
          </div>
        </div>
        <label className="ck" style={{ marginTop: 8 }}>
          <input type="checkbox" name="pago" /> Já pagou
        </label>
        <div className="linha">
          <button className="btn">Criar reserva</button>
        </div>
      </form>
    </main>
  );
}
