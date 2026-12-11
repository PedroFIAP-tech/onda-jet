"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setCarregando(true);
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email, password: senha });
    setCarregando(false);
    if (error) {
      const msg = error.message || "";
      if (/invalid login credentials/i.test(msg)) return setErro("E-mail ou senha errados.");
      if (/email not confirmed/i.test(msg)) return setErro("Esse e-mail ainda não foi confirmado no Supabase.");
      if (/invalid api key|no api key/i.test(msg)) return setErro("Chave do Supabase inválida (confira a ANON_KEY na Vercel).");
      return setErro(`Não deu pra entrar: ${msg}`);
    }
    router.replace("/painel");
    router.refresh();
  }

  return (
    <main className="login">
      <form onSubmit={entrar}>
        <div className="logo" style={{ marginBottom: 6 }}>
          ONDA <span>JET</span>
        </div>
        <p className="mut" style={{ marginTop: 0 }}>Central de reservas</p>
        <label htmlFor="email">E-mail</label>
        <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        {erro && <p className="err">{erro}</p>}
        <button className="btn" style={{ width: "100%", marginTop: 16 }} disabled={carregando}>
          {carregando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
