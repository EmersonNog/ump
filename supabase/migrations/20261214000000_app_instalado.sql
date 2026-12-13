-- Primeira vez que a pessoa abriu o app instalado (pelo ícone na tela de início), em qualquer aparelho.
-- O Safari do iPhone não informa ao site se o app já está na Tela de Início, e o app instalado guarda os dados
-- separados do Safari; esta data, gravada pelo próprio app instalado, faz os avisos de instalação pararem no Safari.
alter table public.profiles add column app_instalado_em timestamptz;
