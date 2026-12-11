-- =====================================================================
-- Onda Jet · Banco de dados (Supabase / Postgres)
-- Rodar no Supabase: SQL Editor > New query > colar tudo > Run
-- Já pensado pra mais de um recurso (jet ski hoje, casa no futuro)
-- =====================================================================

create extension if not exists btree_gist;   -- pra impedir reserva sobreposta

-- ---------- Configuração geral (uma linha só) ----------
create table config (
  id              int primary key default 1 check (id = 1),
  nome_negocio    text not null default 'Onda Jet',
  chave_pix       text not null default '',
  pct_comissao    numeric(5,2) not null default 10,
  base_comissao   text not null default 'bruto' check (base_comissao in ('bruto','liquido')),
  abre            time not null default '09:00',
  fecha           time not null default '18:00',
  tolerancia_min  int  not null default 5,
  fuso            text not null default 'America/Sao_Paulo'
);

-- ---------- Recursos: o que pode ser reservado ----------
create table recursos (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,                                  -- 'Jet Ski', 'Casa'
  cobranca   text not null check (cobranca in ('por_hora','por_diaria')),
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

-- ---------- Planos / preços de cada recurso ----------
create table planos (
  id          uuid primary key default gen_random_uuid(),
  recurso_id  uuid not null references recursos(id) on delete cascade,
  nome        text not null,                                 -- '30 min', '1 hora', 'Diária'
  minutos     int  not null check (minutos > 0),
  preco       numeric(10,2) not null check (preco >= 0),
  ordem       int  not null default 0,
  ativo       boolean not null default true
);

-- ---------- Clientes (identificados pelo WhatsApp) ----------
create table clientes (
  id         uuid primary key default gen_random_uuid(),
  nome       text,                                           -- nome completo que o cliente informa
  nome_perfil text,                                          -- nome do perfil do WhatsApp
  telefone   text not null unique,                           -- formato E.164: 5511999999999
  cpf        text,
  criado_em  timestamptz not null default now()
);

-- ---------- Reservas ----------
create table reservas (
  id          uuid primary key default gen_random_uuid(),
  recurso_id  uuid not null references recursos(id),
  plano_id    uuid not null references planos(id),
  cliente_id  uuid not null references clientes(id),
  inicio      timestamptz not null,
  fim         timestamptz not null,
  valor       numeric(10,2) not null,
  extra       numeric(10,2) not null default 0,
  status      text not null default 'aguardando_pix' check (status in
              ('aguardando_pix','confirmada','termo_assinado','na_agua','finalizada','cancelada')),
  pago        boolean not null default false,
  origem      text not null default 'whatsapp' check (origem in ('whatsapp','manual')),
  observacao  text,
  saiu_em     timestamptz,                                   -- quando liberou o jet
  voltou_em   timestamptz,                                   -- quando voltou
  criado_em   timestamptz not null default now(),
  check (fim > inicio),
  periodo     tstzrange generated always as (tstzrange(inicio, fim, '[)')) stored,
  -- o próprio banco bloqueia 2 reservas no mesmo recurso e mesmo horário
  constraint sem_sobreposicao exclude using gist (recurso_id with =, periodo with &&)
    where (status <> 'cancelada')
);
create index reservas_inicio_idx on reservas (inicio);

-- ---------- Termo de responsabilidade ----------
create table termos (
  id              uuid primary key default gen_random_uuid(),
  reserva_id      uuid not null unique references reservas(id) on delete cascade,
  nome            text not null,
  cpf             text not null,
  assinatura_url  text,                                      -- imagem no Supabase Storage
  texto_versao    text not null default 'v1',
  assinado_em     timestamptz not null default now()
);

-- ---------- Checklists de saída e entrada ----------
create table checklists (
  id           uuid primary key default gen_random_uuid(),
  reserva_id   uuid not null references reservas(id) on delete cascade,
  tipo         text not null check (tipo in ('saida','entrada')),
  combustivel  text,
  horimetro    numeric(10,1),
  itens        jsonb not null default '{}'::jsonb,           -- {"colete": true, "casco_ok": true}
  avaria       boolean not null default false,
  observacao   text,
  fotos        text[] not null default '{}',                 -- caminhos no Storage
  feito_em     timestamptz not null default now(),
  unique (reserva_id, tipo)
);

-- ---------- WhatsApp: conversas e mensagens ----------
create table conversas (
  id              uuid primary key default gen_random_uuid(),
  cliente_id      uuid not null unique references clientes(id),
  modo            text not null default 'bot' check (modo in ('bot','humano')),
  precisa_humano  boolean not null default false,
  estado          jsonb not null default '{}'::jsonb,        -- onde o bot parou: plano, dia, horário...
  ultima_msg_em   timestamptz not null default now()
);

create table mensagens (
  id             uuid primary key default gen_random_uuid(),
  conversa_id    uuid not null references conversas(id) on delete cascade,
  autor          text not null check (autor in ('cliente','bot','equipe','sistema')),
  texto          text not null,
  wa_message_id  text unique,                                -- evita processar a mesma msg 2x
  criado_em      timestamptz not null default now()
);
create index mensagens_conversa_idx on mensagens (conversa_id, criado_em);

-- ---------- Base de respostas (o bot responde com isso) ----------
create table faq (
  id          uuid primary key default gen_random_uuid(),
  recurso_id  uuid references recursos(id) on delete cascade, -- null = vale pra tudo
  pergunta    text not null,
  resposta    text not null,
  ativo       boolean not null default true,
  ordem       int not null default 0
);

-- ---------- Gastos (gasolina, manutenção...) ----------
create table gastos (
  id          uuid primary key default gen_random_uuid(),
  recurso_id  uuid references recursos(id),
  descricao   text not null,
  valor       numeric(10,2) not null check (valor >= 0),
  data        date not null default current_date
);

-- =====================================================================
-- Segurança: só quem faz login no painel acessa.
-- O webhook do WhatsApp usa a service_role key (no servidor), que passa por cima disso.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['config','recursos','planos','clientes','reservas','termos',
                           'checklists','conversas','mensagens','faq','gastos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy equipe_total on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- =====================================================================
-- Dados iniciais (troca os valores pelos reais)
-- =====================================================================
insert into config (chave_pix, pct_comissao, base_comissao) values ('(11) 90000-0000', 10, 'bruto');

with jet as (
  insert into recursos (nome, cobranca) values ('Jet Ski', 'por_hora') returning id
)
insert into planos (recurso_id, nome, minutos, preco, ordem)
select id, p.nome, p.minutos, p.preco, p.ordem from jet,
  (values ('30 min', 30, 300, 1), ('1 hora', 60, 500, 2), ('2 horas', 120, 900, 3), ('Diária', 540, 2500, 4))
  as p(nome, minutos, preco, ordem);

insert into faq (pergunta, resposta, ordem) values
  ('A gasolina está inclusa?', 'Sim, o jet sai abastecido. Se a gasolina acabar durante o uso, o abastecimento extra fica por conta do cliente.', 1),
  ('Precisa de habilitação?', 'Não precisa. A gente usa uma área reservada e explica tudo antes de você sair.', 2),
  ('Tem colete?', 'Sim, o colete está incluso e é obrigatório o tempo todo.', 3),
  ('E se chover?', 'Se o tempo não permitir, a gente reagenda sem custo.', 4),
  ('Como pago?', 'Pelo Pix, na hora da reserva. A gente confirma assim que você mandar o comprovante.', 5);
