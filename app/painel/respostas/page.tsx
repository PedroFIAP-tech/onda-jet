import { supabaseServer } from "@/lib/supabase/server";
import { excluirFaq, salvarConfig, salvarFaq, salvarPreco } from "../actions";

export const dynamic = "force-dynamic";

export default async function Respostas() {
  const sb = await supabaseServer();
  const { data: faqs } = await sb.from("faq").select("*").order("ordem");
  const { data: planos } = await sb.from("planos").select("id, nome, preco").order("ordem");
  const { data: cfg } = await sb.from("config").select("*").eq("id", 1).maybeSingle();

  return (
    <main className="wrap">
      <h1>Respostas e preços</h1>
      <p className="mut">Tudo aqui o bot usa na hora. Mudou o preço ou a resposta, o WhatsApp já responde com o novo.</p>

      <h2>Base de respostas</h2>
      <p className="note">
        As ativas aparecem no menu “Dúvidas” (até 9). Se o cliente digitar uma pergunta parecida, a IA responde usando só esse texto. Se não
        estiver aqui, o bot chama a equipe.
      </p>
      {(faqs || []).map((f: any) => (
        <div className="card" key={f.id}>
          <form action={salvarFaq}>
            <input type="hidden" name="id" value={f.id} />
            <label>Pergunta</label>
            <input name="pergunta" defaultValue={f.pergunta} maxLength={24 * 3} required />
            <label>Resposta</label>
            <textarea name="resposta" defaultValue={f.resposta} rows={3} required />
            <div className="linha">
              <label className="ck">
                <input type="checkbox" name="ativo" defaultChecked={f.ativo} /> Ativa
              </label>
              <button className="btn">Salvar</button>
            </div>
          </form>
          <form action={excluirFaq} style={{ marginTop: 8 }}>
            <input type="hidden" name="id" value={f.id} />
            <button className="btn r">Excluir</button>
          </form>
        </div>
      ))}
      <div className="card">
        <form action={salvarFaq}>
          <h3>Nova resposta</h3>
          <label>Pergunta</label>
          <input name="pergunta" placeholder="Ex.: Pode levar criança?" required />
          <label>Resposta</label>
          <textarea name="resposta" rows={3} required />
          <div className="linha">
            <button className="btn s">Adicionar</button>
          </div>
        </form>
      </div>
      <p className="note">No menu do WhatsApp a pergunta aparece cortada em 24 letras, então deixa ela curtinha.</p>

      <h2>Preços</h2>
      {(planos || []).map((p: any) => (
        <form action={salvarPreco} className="card linha" key={p.id} style={{ marginTop: 0 }}>
          <input type="hidden" name="id" value={p.id} />
          <div style={{ flex: "1 1 140px" }}>
            <label>{p.nome}</label>
            <input name="preco" type="number" step="0.01" min="0" defaultValue={p.preco} />
          </div>
          <button className="btn">Salvar</button>
        </form>
      ))}

      <h2>Configurações</h2>
      <form action={salvarConfig} className="card">
        <div className="grid2">
          <div>
            <label>Nome do negócio</label>
            <input name="nome_negocio" defaultValue={cfg?.nome_negocio} />
          </div>
          <div>
            <label>Chave Pix (o bot manda essa)</label>
            <input name="chave_pix" defaultValue={cfg?.chave_pix} />
          </div>
          <div>
            <label>Sua comissão (%)</label>
            <input name="pct_comissao" type="number" min="0" max="100" step="0.5" defaultValue={cfg?.pct_comissao} />
          </div>
          <div>
            <label>Calcular a comissão sobre</label>
            <select name="base_comissao" defaultValue={cfg?.base_comissao || "bruto"}>
              <option value="bruto">Faturamento bruto</option>
              <option value="liquido">Líquido (tirando gastos)</option>
            </select>
          </div>
          <div>
            <label>Abre às</label>
            <input name="abre" type="time" defaultValue={String(cfg?.abre || "09:00").slice(0, 5)} />
          </div>
          <div>
            <label>Fecha às</label>
            <input name="fecha" type="time" defaultValue={String(cfg?.fecha || "18:00").slice(0, 5)} />
          </div>
          <div>
            <label>Tolerância antes de cobrar extra (min)</label>
            <input name="tolerancia_min" type="number" min="0" defaultValue={cfg?.tolerancia_min ?? 5} />
          </div>
        </div>
        <div className="linha">
          <button className="btn">Salvar</button>
        </div>
      </form>
    </main>
  );
}
