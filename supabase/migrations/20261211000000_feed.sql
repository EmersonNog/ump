-- Feed do Início: comunicados da diretoria (texto + imagem opcional), curtidas e comentários
-- em eventos da agenda e em comunicados. Só contas ativas veem e interagem; só admin publica comunicado.

-- ───────────── Comunicados ─────────────
create table public.comunicados (
  id uuid primary key default gen_random_uuid(),
  texto text not null check (char_length(trim(texto)) between 1 and 2000),
  -- Imagem no bucket público `artes` (mesmo formato de nome das artes de eventos).
  imagem_path text check (imagem_path is null or imagem_path ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$'),
  criado_por uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index comunicados_criado on public.comunicados (created_at desc);

alter table public.comunicados enable row level security;

create policy "comunicado: membros leem" on public.comunicados
  for select to authenticated using (true);
create policy "comunicado: admin publica" on public.comunicados
  for insert to authenticated with check ((select public.is_admin()));
create policy "comunicado: admin exclui" on public.comunicados
  for delete to authenticated using ((select public.is_admin()));
create policy "somente ativos" on public.comunicados as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));

-- ───────────── Curtidas ─────────────
-- Uma postagem é um evento OU um comunicado (exatamente um dos dois).
create table public.curtidas (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid references public.agenda_eventos (id) on delete cascade,
  comunicado_id uuid references public.comunicados (id) on delete cascade,
  membro_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  check (num_nonnulls(evento_id, comunicado_id) = 1)
);

create unique index curtidas_evento_membro on public.curtidas (evento_id, membro_id) where evento_id is not null;
create unique index curtidas_comunicado_membro on public.curtidas (comunicado_id, membro_id) where comunicado_id is not null;

alter table public.curtidas enable row level security;

create policy "curtida: membros leem" on public.curtidas
  for select to authenticated using (true);
create policy "curtida: membro curte por si" on public.curtidas
  for insert to authenticated with check (membro_id = (select auth.uid()));
create policy "curtida: membro descurte a própria" on public.curtidas
  for delete to authenticated using (membro_id = (select auth.uid()));
create policy "somente ativos" on public.curtidas as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));

-- ───────────── Comentários ─────────────
create table public.comentarios (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid references public.agenda_eventos (id) on delete cascade,
  comunicado_id uuid references public.comunicados (id) on delete cascade,
  membro_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  -- Membros não leem o perfil dos outros; o nome do autor fica gravado no comentário (preenchido pelo banco).
  autor_nome text not null default '',
  texto text not null check (char_length(trim(texto)) between 1 and 500),
  created_at timestamptz not null default now(),
  check (num_nonnulls(evento_id, comunicado_id) = 1)
);

create index comentarios_evento on public.comentarios (evento_id, created_at) where evento_id is not null;
create index comentarios_comunicado on public.comentarios (comunicado_id, created_at) where comunicado_id is not null;

create or replace function public.preencher_comentario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.membro_id := coalesce(auth.uid(), new.membro_id);
  new.autor_nome := coalesce((select nome from public.profiles where id = new.membro_id), 'Membro');
  new.created_at := now();
  return new;
end;
$$;

create trigger preencher_comentario
  before insert on public.comentarios
  for each row execute function public.preencher_comentario();

alter table public.comentarios enable row level security;

create policy "comentário: membros leem" on public.comentarios
  for select to authenticated using (true);
create policy "comentário: membro comenta por si" on public.comentarios
  for insert to authenticated with check (membro_id = (select auth.uid()));
create policy "comentário: autor ou admin apaga" on public.comentarios
  for delete to authenticated using (membro_id = (select auth.uid()) or (select public.is_admin()));
create policy "somente ativos" on public.comentarios as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));

-- ───────────── Limpeza de arquivos sem dono: imagem de comunicado também tem dono ─────────────
create or replace function public.arquivos_orfaos()
returns table (bucket text, nome text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.bucket_id, o.name
  from storage.objects o
  where o.created_at < now() - interval '1 day'
    and (
      (o.bucket_id = 'comprovantes'
        and not exists (select 1 from public.pagamentos p where p.comprovante_path = o.name))
      or (o.bucket_id = 'artes'
        and not exists (select 1 from public.agenda_eventos e where e.arte_path = o.name)
        and not exists (select 1 from public.comunicados c where c.imagem_path = o.name))
    )
  order by o.created_at
  limit 1000;
$$;
