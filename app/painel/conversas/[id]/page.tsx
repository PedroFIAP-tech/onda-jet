import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { dataSP, horaSP, rotuloDia } from "@/lib/tempo";
import { assumir, devolverProBot, marcarVisto, responder } from "../../actions";

export const dynamic = "force-dynamic";

const AUTOR: Record<string, string> = { bot: "Bot", equipe: "Equipe" };

export default async function Conversa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: c } = await sb
    .from("conversas")
    .select("id, modo, precisa_humano, clientes(nome, nome_perfil, telefone)")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();

  const { data: msgs } = await sb
    .from("mensagens")
    .select("id, autor, texto, criado_em")
    .eq("conversa_id", id)
    .order("criado_em")
    .limit(300);

  const cli: any = (c as any).clientes || {};
  const nome = cli.nome || cli.nome_perfil || `+${cli.telefone}`;

  return (
    <main className="wrap">
      <div className="chd">
        <Link href="/painel/conversas" className="btn g">‹ Voltar</Link>
        <div className="who">
          <h2 style={{ marginTop: 0 }}>{nome}</h2>
          <span className="mut">
            +{cli.telefone} · {c.modo === "bot" ? "bot atendendo" : "equipe atendendo"}
          </span>
        </div>
        {c.precisa_humano && (
          <form action={marcarVisto}>
            <input type="hidden" name="conversaId" value={c.id} />
            <button className="btn g">Marcar como visto</button>
          </form>
        )}
        {c.modo === "bot" ? (
          <form action={assumir}>
            <input type="hidden" name="conversaId" value={c.id} />
            <button className="btn g">Assumir conversa</button>
          </form>
        ) : (
          <form action={devolverProBot}>
            <input type="hidden" name="conversaId" value={c.id} />
            <button className="btn s">Devolver pro bot</button>
          </form>
        )}
      </div>

      <div className="msgs">
        {(msgs || []).map((m: any) =>
          m.autor === "sistema" ? (
            <div key={m.id} className="m sistema">{m.texto}</div>
          ) : (
            <div key={m.id} className={`m ${m.autor}`}>
              <small>
                {AUTOR[m.autor] || nome.split(" ")[0]} · {rotuloDia(dataSP(m.criado_em))} {horaSP(m.criado_em)}
              </small>
              {m.texto}
            </div>
          )
        )}
      </div>

      <form action={responder} className="cin">
        <input type="hidden" name="conversaId" value={c.id} />
        <textarea name="texto" placeholder="Responder como equipe…" required />
        <button className="btn">Enviar</button>
      </form>
      <p className="note">
        Quando você responde, o bot para nessa conversa. Clica em “Devolver pro bot” quando terminar. O WhatsApp só deixa responder em até 24h
        depois da última mensagem do cliente.
      </p>
    </main>
  );
}
