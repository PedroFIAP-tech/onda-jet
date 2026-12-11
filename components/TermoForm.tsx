"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { subir } from "@/lib/fotos";
import { salvarTermo } from "@/app/painel/actions";

type Props = { reservaId: string; nome: string; cpf: string; negocio: string; plano: string };

export default function TermoForm({ reservaId, nome: nome0, cpf: cpf0, negocio, plano }: Props) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const assinou = useRef(false);
  const [nome, setNome] = useState(nome0);
  const [cpf, setCpf] = useState(cpf0);
  const [concordo, setConcordo] = useState(false);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  // quadro de assinatura com o dedo
  useEffect(() => {
    const c = canvas.current!;
    const dpr = window.devicePixelRatio || 1;
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    const x = c.getContext("2d")!;
    x.scale(dpr, dpr);
    x.lineWidth = 2.4;
    x.lineCap = "round";
    x.lineJoin = "round";
    x.strokeStyle = "#062033";
    let desenhando = false;
    const down = (e: PointerEvent) => {
      desenhando = true;
      assinou.current = true;
      c.setPointerCapture(e.pointerId);
      x.beginPath();
      x.moveTo(e.offsetX, e.offsetY);
    };
    const move = (e: PointerEvent) => {
      if (!desenhando) return;
      x.lineTo(e.offsetX, e.offsetY);
      x.stroke();
    };
    const up = () => (desenhando = false);
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    return () => {
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
    };
  }, []);

  function limpar() {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    assinou.current = false;
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (!nome.trim() || cpf.replace(/\D/g, "").length !== 11) return setErro("Preenche o nome e um CPF com 11 números.");
    if (!assinou.current) return setErro("Falta a assinatura.");
    if (!concordo) return setErro("Marca o “Li e concordo”.");
    setSalvando(true);
    try {
      const png = await new Promise<Blob>((ok, falha) => canvas.current!.toBlob((b) => (b ? ok(b) : falha(new Error("assinatura vazia"))), "image/png"));
      const caminho = await subir(`termos/${reservaId}-${Date.now()}.png`, png, "image/png");
      await salvarTermo({ reservaId, nome: nome.trim(), cpf: cpf.trim(), assinatura: caminho });
      router.push(`/painel/reserva/${reservaId}`);
      router.refresh();
    } catch (err: any) {
      setErro(`Não deu pra salvar: ${err?.message || err}`);
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={enviar}>
      <div className="termo">
        <p>Declaro que estou alugando o jet ski de {negocio} ({plano}) por livre vontade e que:</p>
        <ol>
          <li>Vou pilotar somente dentro da área demarcada informada pela equipe.</li>
          <li>Vou usar colete salva-vidas o tempo todo e prender a chave de segurança ao corpo.</li>
          <li>Não vou pilotar sob efeito de álcool ou drogas nem levar mais passageiros do que o permitido.</li>
          <li>Me responsabilizo por danos ao equipamento causados por uso indevido e por danos a terceiros.</li>
          <li>Se a gasolina acabar durante o uso, o abastecimento extra é por minha conta.</li>
          <li>Se passar do tempo contratado, pago o tempo extra conforme a tabela.</li>
        </ol>
      </div>
      <p className="note">Modelo de exemplo: revisem o texto com o dono do jet antes de usar de verdade.</p>
      <div className="grid2">
        <div>
          <label htmlFor="t-nome">Nome completo</label>
          <input id="t-nome" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="t-cpf">CPF</label>
          <input id="t-cpf" value={cpf} onChange={(e) => setCpf(e.target.value)} inputMode="numeric" placeholder="000.000.000-00" />
        </div>
      </div>
      <label>Assinatura (com o dedo)</label>
      <canvas ref={canvas} className="sig" />
      <label className="ck" style={{ marginTop: 8 }}>
        <input type="checkbox" checked={concordo} onChange={(e) => setConcordo(e.target.checked)} /> Li e concordo com o termo
      </label>
      {erro && <p className="err">{erro}</p>}
      <div className="linha">
        <button type="button" className="btn g" onClick={limpar}>Limpar assinatura</button>
        <button className="btn" disabled={salvando}>{salvando ? "Salvando…" : "Assinar termo"}</button>
      </div>
    </form>
  );
}
