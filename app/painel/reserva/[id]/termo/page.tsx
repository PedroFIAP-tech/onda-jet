import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import TermoForm from "@/components/TermoForm";

export const dynamic = "force-dynamic";

export default async function Termo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: r } = await sb.from("reservas").select("id, planos(nome), clientes(nome, nome_perfil, cpf)").eq("id", id).maybeSingle();
  if (!r) notFound();
  const { data: cfg } = await sb.from("config").select("nome_negocio").eq("id", 1).maybeSingle();
  const res: any = r;

  return (
    <main className="wrap" style={{ maxWidth: 680 }}>
      <Link href={`/painel/reserva/${id}`} className="btn g">‹ Voltar</Link>
      <h1 style={{ marginTop: 14 }}>Termo de responsabilidade</h1>
      <p className="mut">Passa o celular pro cliente ler, preencher e assinar.</p>
      <TermoForm
        reservaId={id}
        nome={res.clientes?.nome || res.clientes?.nome_perfil || ""}
        cpf={res.clientes?.cpf || ""}
        negocio={cfg?.nome_negocio || "Onda Jet"}
        plano={res.planos?.nome || ""}
      />
    </main>
  );
}
