"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { comprimir, subir } from "@/lib/fotos";
import { salvarChecklist } from "@/app/painel/actions";

const COMBUSTIVEL = ["Cheio", "3/4", "1/2", "1/4", "Reserva"];
const ITENS_SAIDA = [
  ["casco_ok", "Casco sem avarias visíveis"],
  ["colete", "Colete entregue e vestido"],
  ["chave_seguranca", "Chave de segurança presa ao cliente"],
  ["area_explicada", "Área demarcada explicada"],
] as const;

type Props = {
  reservaId: string;
  tipo: "saida" | "entrada";
  extraSugerido?: number;
  explicacaoExtra?: string;
};

export default function ChecklistForm({ reservaId, tipo, extraSugerido = 0, explicacaoExtra }: Props) {
  const router = useRouter();
  const [itens, setItens] = useState<Record<string, boolean>>({});
  const [semAvaria, setSemAvaria] = useState(true);
  const [obs, setObs] = useState("");
  const [comb, setComb] = useState(tipo === "saida" ? "Cheio" : "1/2");
  const [horimetro, setHorimetro] = useState("");
  const [fotos, setFotos] = useState<File[]>([]);
  const [extra, setExtra] = useState(String(extraSugerido));
  const [erro, setErro] = useState("");
  const [status, setStatus] = useState("");

  const saida = tipo === "saida";

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (saida && ITENS_SAIDA.some(([k]) => !itens[k])) return setErro("Marca todos os itens antes de liberar.");
    if (!fotos.length) return setErro("Tira pelo menos uma foto do jet (é o que protege vocês se der discussão).");
    try {
      const caminhos: string[] = [];
      for (let i = 0; i < fotos.length; i++) {
        setStatus(`Enviando foto ${i + 1} de ${fotos.length}…`);
        const blob = await comprimir(fotos[i]);
        caminhos.push(await subir(`checklists/${reservaId}/${tipo}-${Date.now()}-${i}.jpg`, blob));
      }
      setStatus("Salvando…");
      await salvarChecklist({
        reservaId,
        tipo,
        combustivel: comb,
        horimetro: horimetro ? Number(horimetro.replace(",", ".")) : null,
        itens: saida ? itens : { sem_avaria: semAvaria },
        avaria: !saida && !semAvaria,
        observacao: obs.trim() || null,
        fotos: caminhos,
        extra: saida ? 0 : Math.max(0, Number(extra.replace(",", ".")) || 0),
      });
      router.push(saida ? "/painel" : `/painel/reserva/${reservaId}`);
      router.refresh();
    } catch (err: any) {
      setStatus("");
      setErro(`Não deu pra salvar: ${err?.message || err}`);
    }
  }

  return (
    <form onSubmit={enviar}>
      {saida ? (
        ITENS_SAIDA.map(([k, t]) => (
          <label key={k} className="ck">
            <input type="checkbox" checked={!!itens[k]} onChange={(e) => setItens({ ...itens, [k]: e.target.checked })} /> {t}
          </label>
        ))
      ) : (
        <>
          <label className="ck">
            <input type="checkbox" checked={semAvaria} onChange={(e) => setSemAvaria(e.target.checked)} /> Jet voltou sem avarias
          </label>
          <label htmlFor="obs">Avarias ou observações</label>
          <textarea id="obs" rows={2} value={obs} onChange={(e) => setObs(e.target.value)} placeholder={semAvaria ? "Opcional" : "Descreve o que aconteceu"} />
        </>
      )}

      <div className="grid2">
        <div>
          <label htmlFor="comb">Combustível {saida ? "na saída" : "na volta"}</label>
          <select id="comb" value={comb} onChange={(e) => setComb(e.target.value)}>
            {COMBUSTIVEL.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="hor">Horímetro</label>
          <input id="hor" inputMode="decimal" value={horimetro} onChange={(e) => setHorimetro(e.target.value)} placeholder="ex.: 312,4" />
        </div>
      </div>

      <label htmlFor="fotos">Fotos do jet (frente, laterais, traseira e painel)</label>
      <input id="fotos" type="file" accept="image/*" multiple onChange={(e) => setFotos([...(e.target.files || [])].slice(0, 8))} />
      {!!fotos.length && (
        <div className="th">
          {fotos.map((f, i) => (
            <img key={i} src={URL.createObjectURL(f)} alt={`foto ${i + 1}`} />
          ))}
        </div>
      )}

      {!saida && (
        <>
          <label htmlFor="extra">Tempo extra a cobrar (R$)</label>
          <input id="extra" type="number" min="0" step="0.01" value={extra} onChange={(e) => setExtra(e.target.value)} />
          {explicacaoExtra && <p className="note">{explicacaoExtra}</p>}
        </>
      )}

      {erro && <p className="err">{erro}</p>}
      {status && <p className="mut">{status}</p>}
      <div className="linha">
        <button className="btn" disabled={!!status}>{saida ? "Liberar e iniciar o tempo" : "Finalizar locação"}</button>
      </div>
    </form>
  );
}
