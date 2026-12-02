-- Ficha cadastral do membro (o antigo Google Forms da UMP): preenchida uma vez e atualizada quando preciso.
-- A diretoria abre "campanhas de atualização": quem não salvou a ficha depois da última campanha fica pendente.

create table public.fichas (
  membro_id uuid primary key references public.profiles (id) on delete cascade default auth.uid(),
  nome_completo text not null check (char_length(trim(nome_completo)) between 3 and 120),
  faixa_etaria text not null check (faixa_etaria in ('menor_19', '19_23', '24_29', '30_35')),
  genero text not null check (genero in ('masculino', 'feminino')),
  estado_civil text not null check (estado_civil in ('solteiro', 'casado', 'divorciado', 'viuvo')),
  tem_filhos boolean not null,
  escolaridade text not null check (escolaridade in ('fundamental', 'medio', 'tecnico', 'superior', 'pos')),
  deficiencia text not null check (
    deficiencia in (
      'surdez', 'auditiva', 'cegueira', 'baixa_visao', 'fisica_inferiores', 'fisica_superiores',
      'neurologico', 'intelectual', 'nenhuma'
    )
  ),
  outras_necessidades text not null check (char_length(trim(outras_necessidades)) between 1 and 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.fichas enable row level security;

create policy "ficha: dono ou admin lê" on public.fichas
  for select to authenticated
  using (membro_id = (select auth.uid()) or (select public.is_admin()));

create policy "ficha: dono cria" on public.fichas
  for insert to authenticated
  with check (membro_id = (select auth.uid()));

create policy "ficha: dono altera" on public.fichas
  for update to authenticated
  using (membro_id = (select auth.uid()))
  with check (membro_id = (select auth.uid()));

create table public.campanhas_ficha (
  id uuid primary key default gen_random_uuid(),
  criada_em timestamptz not null default now(),
  criada_por uuid references public.profiles (id) on delete set null default auth.uid()
);

create index campanhas_ficha_criada_em on public.campanhas_ficha (criada_em desc);

alter table public.campanhas_ficha enable row level security;

create policy "campanha: membros leem" on public.campanhas_ficha
  for select to authenticated using (true);

create policy "campanha: admin cria" on public.campanhas_ficha
  for insert to authenticated with check ((select public.is_admin()));
