-- Correção: a regra de "no máximo 10 envios por dia" contava os arquivos lendo storage.objects dentro de uma política
-- de storage.objects, o que o Postgres recusa (recursão infinita) e bloqueava TODO envio de comprovante.
-- A contagem passa para uma função security definer, que lê a tabela sem passar pelas políticas.

create or replace function public.envios_comprovante_hoje()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) from storage.objects
  where bucket_id = 'comprovantes'
    and owner_id = auth.uid()::text
    and created_at > now() - interval '1 day';
$$;

revoke all on function public.envios_comprovante_hoje() from public, anon;
grant execute on function public.envios_comprovante_hoje() to authenticated;

drop policy "comprovante: membro envia na própria pasta" on storage.objects;
create policy "comprovante: membro envia na própria pasta" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comprovantes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.envios_comprovante_hoje()) < 10
  );
