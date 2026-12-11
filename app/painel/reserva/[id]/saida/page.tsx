import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import ChecklistForm from "@/components/ChecklistForm";

export const dynamic = "force-dynamic";

export default async function Saida({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: r } = await sb.from("reservas").select("id, status, planos(nome), clientes(nome, nome_perfil)").eq("id", id).maybeSingle();
  if (!r) notFound();
  const res: any = r;

  return (
    <main className="wrap" style={{ maxWidth: 680 }}>
      <Link href={`/painel/reserva/${id}`} className="btn g">‹ Voltar</Link>
      <h1 style={{ marginTop: 14 }}>Checklist de saída</h1>
      <p className="mut">
        {res.clientes?.nome || res.clientes?.nome_perfil} · {res.planos?.nome}. O tempo começa a contar quando você liberar.
      </p>
      {res.status !== "termo_assinado" && (
        <p className="err">Atenção: essa reserva ainda não tem o termo assinado.</p>
      )}
      <ChecklistForm reservaId={id} tipo="saida" />
    </main>
  );
}
