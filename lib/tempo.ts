// Tudo no horário de São Paulo. O Brasil não tem mais horário de verão, então o fuso é fixo -03:00.
export const FUSO = "America/Sao_Paulo";
const OFFSET = "-03:00";
const DS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const fmtData = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }); // AAAA-MM-DD
const fmtHora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hour12: false });

export const hojeSP = () => fmtData.format(new Date());
export const dataSP = (d: Date | string) => fmtData.format(new Date(d));
export const horaSP = (d: Date | string) => fmtHora.format(new Date(d));

export function addDias(data: string, n: number) {
  const [y, m, d] = data.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** "2026-12-12" + "14:30" -> "2026-12-12T14:30:00-03:00" */
export const isoSP = (data: string, hora: string) => `${data}T${hora}:00${OFFSET}`;

export const paraMin = (h: string) => {
  const [a, b] = h.slice(0, 5).split(":").map(Number);
  return a * 60 + b;
};
export const paraHora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function rotuloDia(data: string) {
  const hoje = hojeSP();
  const [y, m, d] = data.split("-").map(Number);
  const dd = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
  if (data === hoje) return `Hoje ${dd}`;
  if (data === addDias(hoje, 1)) return `Amanhã ${dd}`;
  const semana = DS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${semana} ${dd}`;
}

export const brl = (v: number | string) =>
  Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
