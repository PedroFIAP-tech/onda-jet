import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { dataSP, hojeSP, horaSP, rotuloDia } from "@/lib/tempo";
import RolarProFim from "@/components/RolarProFim";
import { assumir, devolverProBot, marcarVisto, responder } from "../../actions";
import { statusConversa } from "@/lib/conversa";

export const dynamic = "force-dynamic";

export default async function Conversa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: c } = await sb
    .from("conversas")
    .select("id, modo, precisa_humano, estado, clientes(nome, nome_perfil, telefone)")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();

  const { data: msgs } = await sb
    .from("mensagens")
    .select("id, autor, texto, criado_em")
    .eq("conversa_id", id)
    .order("criado_em")
    .limit(300);

  const conv: any = c;
  const cli: any = conv.clientes || {};
  const nome = cli.nome || cli.nome_perfil || `+${cli.telefone}`;
  const [st, stTexto] = statusConversa(conv);
  const hoje = hojeSP();
  const quando = (t: string) => (dataSP(t) === hoje ? horaSP(t) : `${rotuloDia(dataSP(t))} ${horaSP(t)}`);
  const lista = (msgs || []) as any[];

  return (
    <>
      <div className="chd">
        <Link href="/painel/conversas" className="btn g back">‹ Voltar</Link>
        <div className="who">
          <b>{nome}</b>
          <div className="mut">
            +{cli.telefone} · <span className={`st st-${st}`}>{stTexto}</span>
          </div>
        </div>
        {conv.precisa_humano && (
          <form action={marcarVisto}>
            <input type="hidden" name="conversaId" value={conv.id} />
            <button className="btn g">Marcar como visto</button>
          </form>
        )}
        {conv.modo === "bot" ? (
          <form action={assumir}>
            <input type="hidden" name="conversaId" value={conv.id} />
            <button className="btn g">Assumir conversa</button>
          </form>
        ) : (
          <form action={devolverProBot}>
            <input type="hidden" name="conversaId" value={conv.id} />
            <button className="btn s">Devolver pra IA</button>
          </form>
        )}
      </div>

      <div className="msgs" id="msgs">
        {lista.map((m) =>
          m.autor === "sistema" ? (
            <div key={m.id} className="m sistema">{m.texto}</div>
          ) : (
            <div key={m.id} className={`m ${m.autor}`}>
              <small>
                {m.autor === "bot" ? "IA Onda Jet" : m.autor === "equipe" ? "Equipe" : nome.split(" ")[0]} · {quando(m.criado_em)}
              </small>
              {m.texto}
            </div>
          )
        )}
      </div>
      <RolarProFim alvo="msgs" qtd={lista.length} />

      <form action={responder} className="cin">
        <input type="hidden" name="conversaId" value={conv.id} />
        <textarea name="texto" placeholder="Responder como equipe…" required rows={1} />
        <button className="btn">Enviar</button>
      </form>
      <p className="note" style={{ padding: "0 12px 10px" }}>
        Quando você responde, a IA para nessa conversa até você clicar em “Devolver pra IA”. O WhatsApp só deixa responder até 24h depois da
        última mensagem do cliente.
      </p>
    </>
  );
}
