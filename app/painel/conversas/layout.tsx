import { supabaseServer } from "@/lib/supabase/server";
import { dataSP, hojeSP, horaSP, rotuloDia } from "@/lib/tempo";
import { statusConversa } from "@/lib/conversa";
import ConversasShell, { type ResumoConversa } from "@/components/ConversasShell";

export const dynamic = "force-dynamic";

export default async function ConversasLayout({ children }: { children: React.ReactNode }) {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("conversas")
    .select("id, modo, precisa_humano, estado, ultima_msg_em, clientes(nome, nome_perfil, telefone), mensagens(texto, autor, criado_em)")
    .order("precisa_humano", { ascending: false })
    .order("ultima_msg_em", { ascending: false })
    .order("criado_em", { referencedTable: "mensagens", ascending: false })
    .limit(1, { referencedTable: "mensagens" })
    .limit(100);

  const hoje = hojeSP();
  const lista: ResumoConversa[] = (data || []).map((c: any) => ({
    id: c.id,
    nome: c.clientes?.nome || c.clientes?.nome_perfil || `+${c.clientes?.telefone}`,
    previa: c.mensagens?.[0]?.texto || "",
    quando: dataSP(c.ultima_msg_em) === hoje ? horaSP(c.ultima_msg_em) : rotuloDia(dataSP(c.ultima_msg_em)),
    status: statusConversa(c),
  }));

  return (
    <main className="wrap">
      <div className="hhead">
        <div>
          <h1>WhatsApp</h1>
          <span className="mut">A IA atende, consulta a agenda, cria a reserva e cobra o Pix. Você só entra quando ela chama.</span>
        </div>
      </div>
      <ConversasShell lista={lista}>{children}</ConversasShell>
      <div className="flow">
        <div><b>1 · Cliente chama</b>A mensagem chega no número da empresa</div>
        <div><b>2 · IA consulta</b>Vê preços e horários livres no sistema</div>
        <div><b>3 · Reserva + Pix</b>Cria na agenda e manda a chave</div>
        <div><b>4 · Comprovante</b>Avisa vocês pra conferir e confirmar</div>
      </div>
    </main>
  );
}
