-- Toda cobrança tem vencimento. Nos eventos ele é a referência de data: quem se cadastra depois do vencimento
-- não deve o evento (ver valeParaMembro em src/lib/cobrancas.ts). Mensalidades já nascem com vencimento.
alter table public.cobrancas alter column vencimento set not null;
