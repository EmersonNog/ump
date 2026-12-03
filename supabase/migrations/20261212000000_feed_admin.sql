-- Diretoria no feed: editar e fixar comunicados.

alter table public.comunicados
  add column fixado boolean not null default false,
  add column editado_em timestamptz;

create index comunicados_fixados on public.comunicados (created_at desc) where fixado;

create policy "comunicado: admin edita" on public.comunicados
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
