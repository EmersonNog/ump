"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirSessao, obterSessao } from "@/lib/auth";
import { tituloCobranca } from "@/lib/cobrancas";
import { lerValor, moeda } from "@/lib/format";
import { notificar } from "@/lib/push";
import { createServiceClient } from "@/lib/supabase/server";
import { normalizarTelefone } from "@/lib/telefone";

export type Resultado = { erro?: string; sucesso?: string };

type NovoPagamento = {
  cobrancaId: string;
  valor: string;
  dataPagamento: string;
  observacao: string;
  comprovantePath: string;
};

export async function registrarPagamento(dados: NovoPagamento): Promise<Resultado> {
  const { supabase, perfil } = await exigirSessao();
  // O arquivo já foi enviado pelo navegador; se o pagamento não for registrado, ele é apagado para não ficar sem dono.
  const proprio = dados.comprovantePath.startsWith(`${perfil.id}/`);
  const falhar = async (erro: string): Promise<Resultado> => {
    if (proprio) await supabase.storage.from("comprovantes").remove([dados.comprovantePath]);
    return { erro };
  };

  if (!proprio) return { erro: "Comprovante inválido." };
  const valor = lerValor(dados.valor);
  if (!valor) return falhar("Informe o valor pago.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dados.dataPagamento)) return falhar("Informe a data do pagamento.");

  const { data: cobranca } = await supabase
    .from("cobrancas")
    .select("id, tipo, titulo, competencia, ativa")
    .eq("id", dados.cobrancaId)
    .single();
  if (!cobranca?.ativa) return falhar("Esta cobrança não está mais disponível.");

  const { error } = await supabase.from("pagamentos").insert({
    cobranca_id: cobranca.id,
    membro_id: perfil.id,
    valor,
    data_pagamento: dados.dataPagamento,
    comprovante_path: dados.comprovantePath,
    observacao: dados.observacao.trim().slice(0, 500) || null,
  });

  if (error) {
    return falhar(
      error.code === "23505" ? "Você já enviou um comprovante para esta cobrança." : "Não foi possível registrar o pagamento. Tente novamente.",
    );
  }

  notificar(
    { papel: "admin" },
    {
      title: "Novo comprovante",
      body: `${perfil.nome} · ${tituloCobranca(cobranca)} · ${moeda(valor)}`,
      url: "/admin",
      tag: "novo-comprovante",
    },
  );

  revalidatePath("/", "layout");
  return { sucesso: "ok" };
}

export async function cancelarPagamento(id: string): Promise<Resultado> {
  const { supabase, perfil } = await exigirSessao();

  const { data: removido, error } = await supabase
    .from("pagamentos")
    .delete()
    .eq("id", id)
    .eq("membro_id", perfil.id)
    .eq("status", "em_analise")
    .select("comprovante_path")
    .maybeSingle();

  if (error || !removido) return { erro: "Só é possível cancelar envios que ainda estão em análise." };

  await supabase.storage.from("comprovantes").remove([removido.comprovante_path]);
  revalidatePath("/", "layout");
  return { sucesso: "Envio cancelado." };
}

export async function atualizarPerfil(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, perfil } = await exigirSessao();
  const nome = String(form.get("nome") ?? "").trim();
  const celular = normalizarTelefone(String(form.get("telefone") ?? ""));
  if (nome.length < 2) return { erro: "Informe seu nome completo." };
  if ("erro" in celular) return { erro: celular.erro };

  const { error } = await supabase
    .from("profiles")
    .update({ nome, telefone: celular.telefone })
    .eq("id", perfil.id);
  if (error) return { erro: "Não foi possível salvar." };

  revalidatePath("/", "layout");
  return { sucesso: "Dados atualizados." };
}

type InscricaoPush = { endpoint: string; keys: { p256dh: string; auth: string } };

/** Serviços de push dos navegadores (Chrome/Edge/Firefox/Safari). Mesma lista da restrição no banco. */
const SERVICO_PUSH = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;

const inscricaoValida = (i: InscricaoPush) => SERVICO_PUSH.test(i?.endpoint ?? "") && Boolean(i.keys?.p256dh && i.keys?.auth);

/**
 * Quem pode ligar este aparelho às notificações: membro ativo (pelas regras normais do banco) ou conta que ainda
 * aguarda a primeira aprovação, para ser avisada quando for aprovada. A regra "somente ativos" do banco barra a
 * conta pendente, então para ela a gravação é feita pelo servidor, sempre presa ao `user_id` da própria sessão.
 * Conta desativada (já aprovada antes) não recebe nada.
 */
async function sessaoDoAparelho() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/entrar");
  const { supabase, perfil } = sessao;
  if (perfil.ativo) return { db: supabase, perfil, pendente: false };
  if (!perfil.aprovado_em) return { db: createServiceClient(), perfil, pendente: true };
  redirect("/aguardando");
}

type Banco = Awaited<ReturnType<typeof sessaoDoAparelho>>["db"];

/**
 * Liga o aparelho à conta logada. Notificação vai para o aparelho, não para a pessoa: se outra conta usou este
 * aparelho antes, a inscrição dela é removida (só quando as chaves batem — quem tem as chaves é o próprio aparelho).
 */
async function vincularAparelho(db: Banco, usuario: string, inscricao: InscricaoPush) {
  await createServiceClient()
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", inscricao.endpoint)
    .eq("p256dh", inscricao.keys.p256dh)
    .eq("auth", inscricao.keys.auth)
    .neq("user_id", usuario);
  const { error } = await db.from("push_subscriptions").upsert(
    { user_id: usuario, endpoint: inscricao.endpoint, p256dh: inscricao.keys.p256dh, auth: inscricao.keys.auth },
    { onConflict: "endpoint" },
  );
  return !error;
}

export async function salvarInscricaoPush(inscricao: InscricaoPush): Promise<Resultado> {
  const { db, perfil, pendente } = await sessaoDoAparelho();
  if (!inscricaoValida(inscricao)) return { erro: "Inscrição inválida." };
  if (!(await vincularAparelho(db, perfil.id, inscricao))) return { erro: "Não foi possível ativar as notificações." };

  notificar(
    { usuarios: [perfil.id], pendentes: pendente },
    pendente
      ? { title: "Notificações ativadas 🔔", body: "Você será avisado aqui quando a diretoria aprovar seu cadastro.", url: "/aguardando", tag: "teste" }
      : { title: "Notificações ativadas 🔔", body: "Você será avisado sobre seus pagamentos.", url: "/perfil", tag: "teste" },
  );
  return { sucesso: "Notificações ativadas." };
}

/** Chamado ao abrir o app: se este aparelho recebe notificações, elas passam a ser da conta logada agora (sem aviso). */
export async function sincronizarAparelho(inscricao: InscricaoPush): Promise<void> {
  const { supabase, perfil } = await exigirSessao();
  if (!inscricaoValida(inscricao)) return;
  const { data } = await supabase.from("push_subscriptions").select("id").eq("endpoint", inscricao.endpoint).maybeSingle();
  if (data) return; // já é desta conta
  await vincularAparelho(supabase, perfil.id, inscricao);
}

export async function removerInscricaoPush(endpoint: string): Promise<Resultado> {
  const { db, perfil } = await sessaoDoAparelho();
  await db.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", perfil.id);
  return { sucesso: "Notificações desativadas." };
}

/**
 * Chamado pelo app aberto pelo ícone (modo instalado): marca na conta que ela já usa o app instalado, para os
 * avisos de instalação pararem também no Safari do iPhone (que não informa isso ao site). Vale para conta pendente.
 */
export async function registrarAppInstalado(): Promise<void> {
  const sessao = await obterSessao();
  if (!sessao || sessao.perfil.app_instalado_em) return;
  await createServiceClient()
    .from("profiles")
    .update({ app_instalado_em: new Date().toISOString() })
    .eq("id", sessao.perfil.id)
    .is("app_instalado_em", null);
}
