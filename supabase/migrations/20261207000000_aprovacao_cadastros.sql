-- Fila de aprovação de cadastros: separa "conta nova aguardando" de "membro desativado".
-- aprovado_em nulo = nunca aprovado (aparece em Diretoria → Aprovações).

alter table public.profiles add column aprovado_em timestamptz;

-- Quem está ativo já foi aprovado na prática. (Inativos criados depois do cadastro com aprovação seguem pendentes.)
update public.profiles set aprovado_em = created_at where ativo;

-- Primeiro usuário (admin) já nasce aprovado.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_primeiro boolean := not exists (select 1 from public.profiles where papel = 'admin');
begin
  insert into public.profiles (id, nome, email, telefone, papel, ativo, aprovado_em)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(trim(new.raw_user_meta_data ->> 'telefone'), ''),
    case when v_primeiro then 'admin'::public.papel else 'membro'::public.papel end,
    v_primeiro,
    case when v_primeiro then now() end
  );
  return new;
end;
$$;

-- Só admin altera papel/situação; e-mail, data de entrada e aprovação não são editáveis pelo membro;
-- ativar pela primeira vez carimba a aprovação; sempre sobra um admin ativo.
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
    new.aprovado_em := old.aprovado_em;
  end if;

  if new.ativo and new.aprovado_em is null then
    new.aprovado_em := now();
  end if;

  if old.papel = 'admin' and old.ativo and not (new.papel = 'admin' and new.ativo)
     and (select count(*) from public.profiles where papel = 'admin' and ativo) <= 1 then
    raise exception 'O sistema precisa de pelo menos um administrador ativo.';
  end if;

  return new;
end;
$$;
