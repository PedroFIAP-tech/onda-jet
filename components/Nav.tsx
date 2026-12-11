"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { botLigado } from "@/lib/wa";

const ABAS: [string, string][] = [
  ["/painel", "Hoje"],
  ["/painel/conversas", "WhatsApp"],
  ["/painel/agenda", "Agenda"],
  ["/painel/financeiro", "Financeiro"],
  ["/painel/ajustes", "Ajustes"],
];

/** Abas do topo, com a aba atual destacada e a bolinha amarela quando alguém precisa de atendimento. */
export default function Nav({ alertas }: { alertas: number }) {
  const path = usePathname();
  const atual = (href: string) => (href === "/painel" ? path === "/painel" : path.startsWith(href) || (href === "/painel/agenda" && path.startsWith("/painel/reserva")));

  return (
    <nav className="nav">
      {ABAS.filter(([href]) => botLigado() || href !== "/painel/conversas").map(([href, nome]) => (
        <Link key={href} href={href} aria-current={atual(href) ? "page" : undefined}>
          {nome}
          {href === "/painel/conversas" && alertas > 0 && <span className="dot" aria-label={`${alertas} precisando de atendimento`} />}
        </Link>
      ))}
    </nav>
  );
}
