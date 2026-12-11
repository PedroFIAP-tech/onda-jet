"use client";
import { useEffect, useState } from "react";

const dois = (n: number) => String(n).padStart(2, "0");

/** Tempo restante da locação. Passou do tempo, fica vermelho e conta o excedente. */
export default function Cronometro({ saiuEm, minutos }: { saiuEm: string; minutos: number }) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const resta = Math.round((new Date(saiuEm).getTime() + minutos * 60000 - agora) / 1000);
  const passou = resta < 0;
  const s = Math.abs(resta);
  const txt = `${passou ? "+" : ""}${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${dois(Math.floor((s % 3600) / 60))}:${dois(s % 60)}`;

  return (
    <div>
      <span style={{ color: "#cfe6f2", fontSize: 14 }}>{passou ? "Passou do tempo" : "Tempo restante"}</span>
      <div className={`clk${passou ? " over" : ""}`} suppressHydrationWarning>
        {txt}
      </div>
    </div>
  );
}
