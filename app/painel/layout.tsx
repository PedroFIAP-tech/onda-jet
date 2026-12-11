import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import AutoRefresh from "@/components/AutoRefresh";
import { sair } from "./actions";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const sb = await supabaseServer();
  const { count } = await sb.from("conversas").select("id", { count: "exact", head: true }).eq("precisa_humano", true);
  const { data: cfg } = await sb.from("config").select("nome_negocio").eq("id", 1).maybeSingle();

  const partes = (cfg?.nome_negocio || "Onda Jet").toUpperCase().split(" ");
  const ultima = partes.length > 1 ? partes.pop() : "";

  return (
    <>
      <header className="top">
        <Link href="/painel" className="logo">
          {partes.join(" ")} {ultima && <span>{ultima}</span>}
        </Link>
        <nav className="nav">
          <Link href="/painel">Hoje</Link>
          <Link href="/painel/conversas">
            WhatsApp {count ? <span className="dot">{count}</span> : null}
          </Link>
          <Link href="/painel/financeiro">Financeiro</Link>
          <Link href="/painel/respostas">Respostas e preços</Link>
        </nav>
        <form action={sair}>
          <button className="btn g">Sair</button>
        </form>
      </header>
      <AutoRefresh />
      {children}
    </>
  );
}
