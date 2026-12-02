-- Arte de divulgação das programações da agenda (a mesma imagem postada nas redes).
-- Bucket público: são artes já divulgadas abertamente; o link direto permite cache e imagem na notificação.

alter table public.agenda_eventos
  add column arte_path text check (arte_path is null or arte_path ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('artes', 'artes', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "arte: admin envia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'artes' and (select public.is_admin()));

create policy "arte: admin exclui" on storage.objects
  for delete to authenticated
  using (bucket_id = 'artes' and (select public.is_admin()));

-- A API do Storage só exclui o que a pessoa consegue listar (a leitura pública pela URL não conta).
create policy "arte: admin lista" on storage.objects
  for select to authenticated
  using (bucket_id = 'artes' and (select public.is_admin()));
