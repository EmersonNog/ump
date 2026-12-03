-- Limite do "Esqueci minha senha": no máximo 3 pedidos por e-mail a cada hora.
-- Guarda só o hash do e-mail (não o e-mail em si) e apaga registros com mais de 1 dia.
-- Só o servidor do app (chave secreta) usa; membros e visitantes não leem nem escrevem.

create table public.tentativas_recuperacao (
  id bigint generated always as identity primary key,
  email_hash text not null,
  criado_em timestamptz not null default now()
);

create index tentativas_recuperacao_email on public.tentativas_recuperacao (email_hash, criado_em desc);

alter table public.tentativas_recuperacao enable row level security;
revoke all on table public.tentativas_recuperacao from anon, authenticated;

/**
 * Registra um pedido de recuperação para o e-mail (em hash).
 * Devolve 0 se o pedido está liberado, ou quantos minutos faltam para liberar quando já houve 3 na última hora.
 */
create or replace function public.registrar_tentativa_recuperacao(p_email_hash text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
  v_mais_antiga timestamptz;
begin
  -- Pedidos simultâneos do mesmo e-mail entram em fila, para não passarem do limite juntos.
  perform pg_advisory_xact_lock(hashtext(p_email_hash));

  delete from public.tentativas_recuperacao where criado_em < now() - interval '1 day';

  select count(*), min(criado_em) into v_total, v_mais_antiga
  from public.tentativas_recuperacao
  where email_hash = p_email_hash and criado_em > now() - interval '1 hour';

  if v_total >= 3 then
    return greatest(1, ceil(extract(epoch from (v_mais_antiga + interval '1 hour' - now())) / 60))::integer;
  end if;

  insert into public.tentativas_recuperacao (email_hash) values (p_email_hash);
  return 0;
end;
$$;

revoke all on function public.registrar_tentativa_recuperacao(text) from public, anon, authenticated;
grant execute on function public.registrar_tentativa_recuperacao(text) to service_role;
