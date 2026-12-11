"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type ResumoConversa = { id: string; nome: string; previa: string; quando: string; status: [string, string] };

/** Duas colunas no computador (lista + conversa); no celular mostra uma de cada vez. */
export default function ConversasShell({ lista, children }: { lista: ResumoConversa[]; children: React.ReactNode }) {
  const path = usePathname();
  const aberta = path.split("/")[3]; // /painel/conversas/[id]

  return (
    <div className={`chat${aberta ? " open" : ""}`}>
      <div className="clist">
        {!lista.length && <p className="mut" style={{ padding: 14 }}>Nenhuma conversa ainda.</p>}
        {lista.map((c) => (
          <Link key={c.id} href={`/painel/conversas/${c.id}`} className="ci" aria-current={c.id === aberta ? "true" : undefined}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <b>{c.nome}</b>
              <span className="mut" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{c.quando}</span>
            </div>
            <div className="pv">{c.previa}</div>
            <span className={`st st-${c.status[0]}`}>{c.status[1]}</span>
          </Link>
        ))}
      </div>
      <div className="cpane">{children}</div>
    </div>
  );
}
