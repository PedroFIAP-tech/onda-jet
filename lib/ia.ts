// IA para dúvidas que não estão no menu.
// Ela só pode responder com o que está na base de respostas; se não souber, devolve null
// e o bot passa a conversa pra equipe.

type Faq = { pergunta: string; resposta: string };

export async function responderDuvida(
  pergunta: string,
  contexto: { negocio: string; faqs: Faq[]; precos: string; horario: string }
): Promise<string | null> {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) return null;

  const modelo = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const instrucao = [
    `Você é o atendente virtual da ${contexto.negocio}, que aluga jet ski numa represa.`,
    "Responda em português do Brasil, curto (no máximo 3 frases), simpático e informal.",
    "Use SOMENTE as informações abaixo. Não invente preço, regra, horário nem promessa.",
    "Se a resposta não estiver nas informações, responda exatamente: ENCAMINHAR",
    "",
    `Horário de funcionamento: ${contexto.horario}`,
    `Preços:\n${contexto.precos}`,
    "Perguntas frequentes:",
    ...contexto.faqs.map((f) => `- P: ${f.pergunta}\n  R: ${f.resposta}`),
  ].join("\n");

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instrucao }] },
        contents: [{ role: "user", parts: [{ text: pergunta }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 300 },
      }),
    });
    if (!r.ok) {
      console.error("[ia] erro", r.status, await r.text());
      return null;
    }
    const json = await r.json();
    const texto: string = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("").trim() || "";
    if (!texto || texto.toUpperCase().includes("ENCAMINHAR")) return null;
    return texto;
  } catch (e) {
    console.error("[ia] falhou", e);
    return null;
  }
}
