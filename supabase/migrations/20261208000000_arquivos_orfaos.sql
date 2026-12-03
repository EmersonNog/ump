-- Arquivos que ficaram sem dono no Storage: comprovante sem pagamento (pagamento ou cobrança apagados pelo painel do
-- Supabase, envio que falhou depois do upload) e arte sem evento. O Postgres não pode apagar o arquivo em si (isso só
-- pela API do Storage), então esta função só lista; o ping diário (/api/manter-ativo) apaga pela API.
-- Margem de 1 dia para não pegar um envio que ainda está terminando.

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
        and not exists (select 1 from public.agenda_eventos e where e.arte_path = o.name))
    )
  order by o.created_at
  limit 1000;
$$;

-- Só o servidor (chave secreta) chama; membros e visitantes não.
revoke all on function public.arquivos_orfaos() from public, anon, authenticated;
grant execute on function public.arquivos_orfaos() to service_role;
