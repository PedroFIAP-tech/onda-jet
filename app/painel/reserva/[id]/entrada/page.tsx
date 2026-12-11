import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { brl } from "@/lib/tempo";
import ChecklistForm from "@/components/ChecklistForm";

export const dynamic = "force-dynamic";

export default async function Entrada({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: r } = await sb
    .from("reservas")
    .select("id, saiu_em, valor, planos(nome, minutos, preco), clientes(nome, nome_perfil), checklists(tipo, combustivel, horimetro)")
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  const { data: cfg } = await sb.from("config").select("tolerancia_min").eq("id", 1).maybeSingle();
  const res: any = r;

  // Tempo extra: passou da tolerância, cobra em blocos de 15 min no valor proporcional do plano
  const minutos = res.planos?.minutos || 60;
  const tolerancia = cfg?.tolerancia_min ?? 5;
  const usado = res.saiu_em ? Math.ceil((Date.now() - new Date(res.saiu_em).getTime()) / 60000) : minutos;
  const excedente = Math.max(0, usado - minutos - tolerancia);
  const blocos = Math.ceil(excedente / 15);
  const extra = Math.round(blocos * 15 * (Number(res.valor) / minutos));
  const explicacao =
    excedente > 0
      ? `Usou ${usado} min de ${minutos} (tolerância de ${tolerancia} min). ${blocos} bloco(s) de 15 min = ${brl(extra)}. Dá pra ajustar.`
      : `Usou ${usado} min de ${minutos}: dentro do tempo, sem extra.`;

  const saida = (res.checklists || []).find((c: any) => c.tipo === "saida");

  return (
    <main className="wrap" style={{ maxWidth: 680 }}>
      <Link href={`/painel/reserva/${id}`} className="btn g">‹ Voltar</Link>
      <h1 style={{ marginTop: 14 }}>Checklist de entrada</h1>
      <p className="mut">
        {res.clientes?.nome || res.clientes?.nome_perfil} · {res.planos?.nome}
        {saida ? ` · saiu com ${saida.combustivel}${saida.horimetro != null ? `, horímetro ${String(saida.horimetro).replace(".", ",")}` : ""}` : ""}
      </p>
      <ChecklistForm reservaId={id} tipo="entrada" extraSugerido={extra} explicacaoExtra={explicacao} />
    </main>
  );
}
