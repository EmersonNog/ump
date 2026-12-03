-- Reforço de segurança (auditoria de 2026-12).
-- 1. Cadastro aberto com aprovação: conta nova nasce inativa e não vê nada até a diretoria ativar;
--    "Desativar" passa a bloquear o acesso de verdade (inclusive de admin).
-- 2. Membro não altera carimbos de data que o sistema usa (entrada, ficha, envio de comprovante).
-- 3. Comprovante revisado não pode ser apagado pelo membro; limite de envios por dia.
-- 4. Inscrições push: só serviços de push conhecidos e no máximo 10 aparelhos por pessoa.
-- 5. Nunca fica sem admin ativo (nem por exclusão).

-- ───────────── Admin e membro ativos ─────────────
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and papel = 'admin' and ativo
  );
$$;

create or replace function public.membro_ativo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and ativo);
$$;

-- Conta nova nasce aguardando aprovação; só o primeiro usuário do sistema (sem nenhum admin) entra direto como admin.
alter table public.profiles alter column ativo set default false;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_primeiro boolean := not exists (select 1 from public.profiles where papel = 'admin');
begin
  insert into public.profiles (id, nome, email, telefone, papel, ativo)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(trim(new.raw_user_meta_data ->> 'telefone'), ''),
    case when v_primeiro then 'admin'::public.papel else 'membro'::public.papel end,
    v_primeiro
  );
  return new;
end;
$$;

-- Só admin altera papel/situação; e-mail vem do Auth; data de entrada é fixa; sempre sobra um admin ativo.
create or replace function public.proteger_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.papel is distinct from old.papel or new.ativo is distinct from old.ativo)
     and auth.uid() is not null and not public.is_admin() then
    raise exception 'Apenas administradores podem alterar papel ou situação.';
  end if;

  if auth.uid() is not null then
    new.email := old.email;
    new.created_at := old.created_at;
  end if;

  if old.papel = 'admin' and old.ativo and not (new.papel = 'admin' and new.ativo)
     and (select count(*) from public.profiles where papel = 'admin' and ativo) <= 1 then
    raise exception 'O sistema precisa de pelo menos um administrador ativo.';
  end if;

  return new;
end;
$$;

create or replace function public.proteger_ultimo_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.papel = 'admin' and old.ativo
     and (select count(*) from public.profiles where papel = 'admin' and ativo) <= 1 then
    raise exception 'O sistema precisa de pelo menos um administrador ativo.';
  end if;
  return old;
end;
$$;

create trigger proteger_ultimo_admin
  before delete on public.profiles
  for each row execute function public.proteger_ultimo_admin();

-- Políticas restritivas: além das regras de cada tabela, só quem está ativo acessa.
-- (profiles fica de fora para a conta pendente conseguir ler o próprio perfil e ver a tela de espera.)
create policy "somente ativos" on public.cobrancas as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));
create policy "somente ativos" on public.pagamentos as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));
create policy "somente ativos" on public.push_subscriptions as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));
create policy "somente ativos" on public.agenda_eventos as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));
create policy "somente ativos" on public.agenda_presencas as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));
create policy "somente ativos" on public.fichas as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));
create policy "somente ativos" on public.campanhas_ficha as restrictive for all to authenticated
  using ((select public.membro_ativo())) with check ((select public.membro_ativo()));
create policy "comprovante: somente ativos" on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'comprovantes' or (select public.membro_ativo()))
  with check (bucket_id <> 'comprovantes' or (select public.membro_ativo()));

-- ───────────── Carimbos de data definidos pelo banco ─────────────
create or replace function public.carimbar_ficha()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  new.criado_em := case when tg_op = 'INSERT' then now() else old.criado_em end;
  return new;
end;
$$;

create trigger carimbar_ficha
  before insert or update on public.fichas
  for each row execute function public.carimbar_ficha();

create or replace function public.carimbar_pagamento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := now();
  return new;
end;
$$;

create trigger carimbar_pagamento
  before insert on public.pagamentos
  for each row execute function public.carimbar_pagamento();

-- ───────────── Comprovantes ─────────────
-- Membro só apaga o próprio arquivo enquanto não houver pagamento revisado apontando para ele.
drop policy "comprovante: dono ou admin exclui" on storage.objects;
create policy "comprovante: dono ou admin exclui" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'comprovantes'
    and (
      (select public.is_admin())
      or (
        (storage.foldername(name))[1] = (select auth.uid())::text
        and not exists (
          select 1 from public.pagamentos p
          where p.comprovante_path = storage.objects.name and p.status <> 'em_analise'
        )
      )
    )
  );

-- No máximo 10 envios por dia por membro (evita encher o armazenamento).
drop policy "comprovante: membro envia na própria pasta" on storage.objects;
create policy "comprovante: membro envia na própria pasta" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comprovantes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (
      select count(*) from storage.objects o
      where o.bucket_id = 'comprovantes'
        and o.owner_id = (select auth.uid())::text
        and o.created_at > now() - interval '1 day'
    ) < 10
  );

-- ───────────── Notificações push ─────────────
alter table public.push_subscriptions
  add constraint push_endpoint_servico check (
    char_length(endpoint) <= 1024
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
  ),
  add constraint push_chaves_tamanho check (char_length(p256dh) <= 200 and char_length(auth) <= 100);

create or replace function public.limitar_inscricoes_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.push_subscriptions where user_id = new.user_id) >= 10 then
    raise exception 'Limite de aparelhos com notificação atingido.';
  end if;
  return new;
end;
$$;

create trigger limitar_inscricoes_push
  before insert on public.push_subscriptions
  for each row execute function public.limitar_inscricoes_push();
