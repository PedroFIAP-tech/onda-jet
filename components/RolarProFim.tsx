"use client";
import { useEffect } from "react";

/** Desce a conversa até a última mensagem quando abre ou quando chega mensagem nova. */
export default function RolarProFim({ alvo, qtd }: { alvo: string; qtd: number }) {
  useEffect(() => {
    const el = document.getElementById(alvo);
    if (el) el.scrollTop = el.scrollHeight;
  }, [alvo, qtd]);
  return null;
}
