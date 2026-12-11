/** Etiqueta de status da conversa: [classe css, texto]. */
export function statusConversa(c: { precisa_humano?: boolean; modo?: string; estado?: { passo?: string } }): [string, string] {
  if (c.precisa_humano) return ["hum", "Precisa de você"];
  if (c.modo === "humano") return ["eq", "Equipe atendendo"];
  if (c.estado?.passo === "pix") return ["pix", "Aguardando Pix"];
  return ["ia", "IA atendendo"];
}
