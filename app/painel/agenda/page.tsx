import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { addDias, dataSP, hojeSP, isoSP, rotuloDia } from "@/lib/tempo";
import ReservaLinha from "@/components/ReservaLinha";

export const dynamic = "force-dynamic";

export default async function Agenda({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { dia: q } = await searchParams;
  const hoje = hojeSP();
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(q || "") ? q! : hoje;
  const sb = await supabaseServer();

  // chips: 3 dias pra trás e 10 pra frente (e o dia escolhido, se estiver fora disso)
  const dias: string[] = [];
  for (let i = -3; i <= 10; i++) dias.push(addDias(hoje, i));
  if (!dias.includes(dia)) dias.push(dia);
  dias.sort();

  const [{ data }, { data: cfg }] = await Promise.all([
    sb
    .from("reservas")
    .select("id, inicio, fim, valor, extra, status, pago, origem, planos(nome), clientes(nome, nome_perfil, telefone)")
    .gte("inicio", isoSP(dias[0], "00:00"))
    .lt("inicio", isoSP(addDias(dias[dias.length - 1], 1), "00:00"))
    .neq("status", "cancelada")
    .order("inicio"),
    sb.from("config").select("nome_negocio, chave_pix").eq("id", 1).maybeSingle(),
  ]);
  const todas = (data || []) as any[];
  const doDia = todas.filter((r) => dataSP(r.inicio) === dia);
  const qtd = (d: string) => todas.filter((r) => dataSP(r.inicio) === d).length;

  return (
    <main className="wrap">
      <div className="hhead">
        <h1>Agenda</h1>
        <Link className="btn s" href={`/painel/reserva/nova?dia=${dia}`}>+ Reserva manual</Link>
      </div>
      <div className="chips" style={{ marginTop: 14 }}>
        {dias.map((d) => {
          const [w, n] = rotuloDia(d).split(" ");
          return (
            <Link key={d} href={`/painel/agenda?dia=${d}`} className="chip" aria-current={d === dia ? "true" : undefined}>
              {w}
              <br />
              <b>{n}</b>
              {qtd(d) ? ` · ${qtd(d)}` : ""}
            </Link>
          );
        })}
      </div>
      <div style={{ marginTop: 8 }}>
        {doDia.length ? doDia.map((r) => <ReservaLinha key={r.id} r={r} cfg={cfg} />) : <p className="mut">Nenhuma reserva nesse dia.</p>}
      </div>
    </main>
  );
}
