import { createClient } from "@supabase/supabase-js";

// Cliente com a service_role: passa por cima do RLS.
// Usar SÓ no servidor (webhook do WhatsApp). Nunca importar em componente "use client".
let cache: ReturnType<typeof createClient> | null = null;

export function supabaseAdmin() {
  if (!cache) {
    cache = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return cache;
}
