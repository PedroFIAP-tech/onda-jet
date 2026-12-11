import { supabaseAdmin } from "./supabase/admin";
import { addDias, hojeSP, isoSP, paraHora, paraMin, horaSP } from "./tempo";

export type Config = {
  nome_negocio: string;
  chave_pix: string;
  abre: string;
  fecha: string;
};
export type Plano = { id: string; recurso_id: string; nome: string; minutos: number; preco: number };

export async function getConfig(): Promise<Config> {
  const { data } = await supabaseAdmin().from("config").select("*").eq("id", 1).single();
  return data as Config;
}

/** Por enquanto o bot atende só o jet ski (primeiro recurso por hora ativo). */
export async function getRecursoPrincipal() {
  const { data } = await supabaseAdmin()
    .from("recursos")
    .select("id, nome")
    .eq("ativo", true)
    .eq("cobranca", "por_hora")
    .order("criado_em")
    .limit(1)
    .single();
  return data as { id: string; nome: string };
}

export async function getPlanos(recursoId: string): Promise<Plano[]> {
  const { data } = await supabaseAdmin()
    .from("planos")
    .select("id, recurso_id, nome, minutos, preco")
    .eq("recurso_id", recursoId)
    .eq("ativo", true)
    .order("ordem");
  return (data || []) as Plano[];
}

export async function getPlano(id: string): Promise<Plano | null> {
  const { data } = await supabaseAdmin().from("planos").select("id, recurso_id, nome, minutos, preco").eq("id", id).single();
  return (data as Plano) || null;
}

/** Horários de início livres (de 30 em 30 min) para um plano num dia. */
export async function horariosLivres(plano: Plano, data: string): Promise<string[]> {
  const cfg = await getConfig();
  const ini = paraMin(cfg.abre);
  const fim = paraMin(cfg.fecha);

  const { data: ocupadas } = await supabaseAdmin()
    .from("reservas")
    .select("inicio, fim")
    .eq("recurso_id", plano.recurso_id)
    .neq("status", "cancelada")
    .lt("inicio", isoSP(addDias(data, 1), "00:00"))
    .gt("fim", isoSP(data, "00:00"));

  const blocos = (ocupadas || []).map((r: { inicio: string; fim: string }) => [
    new Date(r.inicio).getTime(),
    new Date(r.fim).getTime(),
  ]);

  const agora = Date.now();
  const livres: string[] = [];
  for (let t = ini; t + plano.minutos <= fim; t += 30) {
    const a = new Date(isoSP(data, paraHora(t))).getTime();
    const b = a + plano.minutos * 60000;
    if (a <= agora) continue;
    if (blocos.some(([x, y]) => a < y && x < b)) continue;
    livres.push(paraHora(t));
  }
  return livres;
}

/** Próximos dias com pelo menos um horário livre (máx. 10, limite da lista do WhatsApp). */
export async function diasDisponiveis(plano: Plano, quantos = 10): Promise<string[]> {
  const dias: string[] = [];
  const hoje = hojeSP();
  for (let i = 0; i < 21 && dias.length < quantos; i++) {
    const d = addDias(hoje, i);
    if ((await horariosLivres(plano, d)).length) dias.push(d);
  }
  return dias;
}

export async function criarReserva(args: { plano: Plano; clienteId: string; data: string; hora: string }) {
  const inicio = isoSP(args.data, args.hora);
  const fim = new Date(new Date(inicio).getTime() + args.plano.minutos * 60000).toISOString();
  const { data, error } = await supabaseAdmin()
    .from("reservas")
    .insert({
      recurso_id: args.plano.recurso_id,
      plano_id: args.plano.id,
      cliente_id: args.clienteId,
      inicio,
      fim,
      valor: args.plano.preco,
      origem: "whatsapp",
    })
    .select("id, inicio")
    .single();

  // 23P01 = a trava do banco pegou: alguém reservou esse horário antes
  if (error?.code === "23P01") return { ok: false as const, motivo: "ocupado" };
  if (error) {
    console.error("[agenda] erro ao criar reserva", error);
    return { ok: false as const, motivo: "erro" };
  }
  return { ok: true as const, id: data.id as string, hora: horaSP(data.inicio as string) };
}
