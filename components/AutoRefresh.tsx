"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Atualiza a tela sozinha pra reserva nova do WhatsApp aparecer sem dar F5.
export default function AutoRefresh({ segundos = 15 }: { segundos?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, segundos * 1000);
    return () => clearInterval(id);
  }, [router, segundos]);
  return null;
}
