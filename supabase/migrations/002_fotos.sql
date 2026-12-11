-- =====================================================================
-- 002 · Fotos dos checklists e assinaturas do termo (Supabase Storage)
-- Rodar no Supabase: SQL Editor > New query > colar > Run
-- =====================================================================

-- Pasta privada: só quem faz login no painel vê as fotos
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

create policy "equipe envia fotos" on storage.objects
  for insert to authenticated with check (bucket_id = 'fotos');

create policy "equipe ve fotos" on storage.objects
  for select to authenticated using (bucket_id = 'fotos');

create policy "equipe apaga fotos" on storage.objects
  for delete to authenticated using (bucket_id = 'fotos');
