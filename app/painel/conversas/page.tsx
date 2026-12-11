import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { dataSP, hojeSP, horaSP, rotuloDia } from "@/lib/tempo";

export const dynamic = "force-dynamic";

export default async function Conversas() {
  const sb = await supabaseServer();
  const { data: conversas } = await sb
    .from("conversas")
    .select("id, modo, precisa_humano, ultima_msg_em, clientes(nome, nome_perfil, telefone), mensagens(texto, autor, criado_em)")
    .order("precisa_humano", { ascending: false })
    .order("ultima_msg_em", { ascending: false })
    .order("criado_em", { referencedTable: "mensagens", ascending: false })
    .limit(1, { referencedTable: "mensagens" })
    .limit(100);

  return (
    <main className="wrap">
      <h1>WhatsApp</h1>
      <p className="mut">O bot atende, mostra horários livres, cria a reserva e manda o Pix. Você só entra quando ele chama.</p>
      <div style={{ marginTop: 16 }}>
        {!(conversas || []).length && <p className="mut">Nenhuma conversa ainda. Manda um “oi” pro número do bot pra testar.</p>}
        {(conversas || []).map((c: any) => {
          const ult = c.mensagens?.[0];
          const quando = dataSP(c.ultima_msg_em) === hojeSP() ? horaSP(c.ultima_msg_em) : rotuloDia(dataSP(c.ultima_msg_em));
          return (
            <Link key={c.id} href={`/painel/conversas/${c.id}`} className="ci">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <b>{c.clientes?.nome || c.clientes?.nome_perfil || `+${c.clientes?.telefone}`}</b>
                <span className="mut">{quando}</span>
              </div>
              <div className="pv">{ult?.texto || ""}</div>
              {c.precisa_humano ? (
                <span className="st st-hum">Precisa de você</span>
              ) : (
                <span className="st st-bot">{c.modo === "bot" ? "Bot atendendo" : "Equipe atendendo"}</span>
              )}
            </Link>
          );
        })}
      </div>
    </main>
  );
}
