-- 1. Autor nas postagens: o feed mostra o admin que publicou (membros não leem perfis dos outros,
--    então o nome fica gravado na postagem, preenchido pelo banco).
-- 2. Stories dos admins (24 h), com quem visualizou.

-- ───────────── Autor das postagens ─────────────
alter table public.comunicados add column autor_nome text not null default '';
alter table public.agenda_eventos add column autor_nome text not null default '';

update public.comunicados c set autor_nome = coalesce(p.nome, '') from public.profiles p where p.id = c.criado_por;
update public.agenda_eventos e set autor_nome = coalesce(p.nome, '') from public.profiles p where p.id = e.criado_por;

create or replace function public.preencher_autor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.criado_por := coalesce(auth.uid(), new.criado_por);
  new.autor_nome := coalesce((select nome from public.profiles where id = new.criado_por), '');
  return new;
end;
$$;

create trigger preencher_autor before insert on public.comunicados
  for each row execute function public.preencher_autor();
create trigger preencher_autor before insert on public.agenda_eventos
  for each row execute function public.preencher_autor();

-- ───────────── Stories ─────────────
create table public.stories (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  autor_nome text not null default '',
  -- Foto/arte no bucket público `artes`, ou só texto sobre fundo colorido.
  imagem_path text check (imagem_path is null or imagem_path ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$'),
  texto text check (texto is null or char_length(trim(texto)) between 1 and 300),
  fundo text not null default 'azul' check (fundo in ('azul', 'laranja', 'marinho', 'gradiente')),
  created_at timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '24 hours',
  check (imagem_path is not null or texto is not null)
);

create index stories_ativos on public.stories (expira_em desc);

create or replace function public.preencher_story()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.autor_id := coalesce(auth.uid(), new.autor_id);
  new.autor_nome := coalesce((select nome from public.profiles where id = new.autor_id), '');
  new.created_at := now();
  new.expira_em := now() + interval '24 hours';
  return new;
end;
$$;

create trigger preencher_story before insert on public.stories
  for each row execute function public.preencher_story();

alter table public.stories enable row level security;

create policy "story: membros veem os que não expiraram" on public.stories
  for select to authenticated using (expira_em > now() or (select public.is_admin()));
create policy "story: admin publica" on public.stories
  for insert to authenticated with check ((select public.is_admin()) and autor_id = (select auth.uid()));
create policy "story: admin exclui" on public.stories
  for delete to authenticated using ((select public.is_admin()));
create policy "somente ativos" on public.stories as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));

-- Quem viu cada story: o membro registra a própria visualização; só admin lê a lista.
create table public.story_visualizacoes (
  story_id uuid not null references public.stories (id) on delete cascade,
  membro_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  visto_em timestamptz not null default now(),
  primary key (story_id, membro_id)
);

alter table public.story_visualizacoes enable row level security;

create policy "visualização: membro registra a própria" on public.story_visualizacoes
  for insert to authenticated with check (membro_id = (select auth.uid()));
create policy "visualização: membro vê as próprias, admin vê todas" on public.story_visualizacoes
  for select to authenticated using (membro_id = (select auth.uid()) or (select public.is_admin()));
create policy "somente ativos" on public.story_visualizacoes as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));

-- ───────────── Limpeza: imagem de story ativo tem dono ─────────────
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
        and not exists (select 1 from public.comunicados c where c.imagem_path = o.name)
        and not exists (select 1 from public.stories s where s.imagem_path = o.name))
    )
  order by o.created_at
  limit 1000;
$$;
