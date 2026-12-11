import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import AutoRefresh from "@/components/AutoRefresh";
import Nav from "@/components/Nav";
import { sair } from "./actions";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const sb = await supabaseServer();
  const [{ count }, { data: cfg }] = await Promise.all([
    sb.from("conversas").select("id", { count: "exact", head: true }).eq("precisa_humano", true),
    sb.from("config").select("nome_negocio").eq("id", 1).maybeSingle(),
  ]);

  const partes = (cfg?.nome_negocio || "Onda Jet").toUpperCase().split(" ");
  const ultima = partes.length > 1 ? partes.pop() : "";

  return (
    <>
      <header className="top">
        <Link href="/painel" className="logo">
          <b>
            {partes.join(" ")} {ultima && <span>{ultima}</span>}
          </b>
          <svg width="96" height="8" viewBox="0 0 96 8" aria-hidden="true">
            <path d="M1 5c14-5 26 3 40 0s28-4 54-1" stroke="#17b3c8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </svg>
        </Link>
        <Nav alertas={count || 0} />
        <form action={sair}>
          <button className="btn g">Sair</button>
        </form>
      </header>
      <AutoRefresh />
      {children}
    </>
  );
}
