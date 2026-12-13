"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/auth";
import { tituloCobranca } from "@/lib/cobrancas";
import { lerValor, moeda } from "@/lib/format";
import { notificar } from "@/lib/push";
import { createServiceClient } from "@/lib/supabase/server";

export type Resultado = { erro?: string; sucesso?: string };

/** Cadastro ainda nunca aprovado? (só esses entram na fila de aprovação e podem ser recusados) */
async function cadastroPendente(supabase: Awaited<ReturnType<typeof exigirAdmin>>["supabase"], id: string) {
  const { data } = await supabase.from("profiles").select("id, nome, ativo, aprovado_em").eq("id", id).maybeSingle();
  return data && !data.ativo && !data.aprovado_em ? data : null;
}

export async function aprovarCadastro(id: string): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const pendente = await cadastroPendente(supabase, id);
  if (!pendente) return { erro: "Este cadastro não está mais aguardando aprovação." };
  const { error } = await supabase.from("profiles").update({ ativo: true }).eq("id", id);
  if (error) return { erro: "Não foi possível aprovar." };
  // Chega nos aparelhos em que a pessoa ativou as notificações na tela de espera.
  notificar(
    { usuarios: [id] },
    { title: "Cadastro aprovado 🎉", body: "Bem-vindo à UMP Jóquei! Seu acesso ao app já está liberado.", url: "/", tag: "cadastro-aprovado" },
  );
  revalidatePath("/", "layout");
  return { sucesso: `${pendente.nome.split(" ")[0]} já pode acessar o app.` };
}

/** Recusar apaga a conta (a pessoa pode se cadastrar de novo, se for o caso). */
export async function recusarCadastro(id: string): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const pendente = await cadastroPendente(supabase, id);
  if (!pendente) return { erro: "Este cadastro não está mais aguardando aprovação." };
  const { error } = await createServiceClient().auth.admin.deleteUser(id);
  if (error) return { erro: "Não foi possível recusar." };
  revalidatePath("/", "layout");
  return { sucesso: "Cadastro recusado e removido." };
}

type Status = "em_analise" | "pago" | "nao_pago";

/** Além do resultado, devolve o próximo comprovante em análise (mais antigo primeiro) para seguir conferindo. */
export async function revisarPagamento(
  id: string,
  status: Status,
  motivo: string,
): Promise<Resultado & { proximo?: string | null }> {
  const { supabase } = await exigirAdmin();
  const motivoLimpo = motivo.trim().slice(0, 500);
  if (status === "nao_pago" && !motivoLimpo) return { erro: "Informe o motivo para o membro entender o que corrigir." };

  const { data: pagamento, error } = await supabase
    .from("pagamentos")
    .update({ status, motivo: status === "nao_pago" ? motivoLimpo : null })
    .eq("id", id)
    .select("membro_id, valor, cobranca:cobrancas(tipo, titulo, competencia)")
    .single();

  if (error) {
    return {
      erro:
        error.code === "23505"
          ? "Este membro já tem outro envio válido para esta cobrança."
          : "Não foi possível atualizar o status.",
    };
  }

  if (status !== "em_analise" && pagamento.cobranca) {
    const titulo = tituloCobranca(pagamento.cobranca);
    notificar(
      { usuarios: [pagamento.membro_id] },
      status === "pago"
        ? { title: "Pagamento confirmado ✅", body: `${titulo} · ${moeda(pagamento.valor)}`, url: "/historico", tag: `pg-${id}` }
        : { title: "Pagamento não aprovado", body: `${titulo}: ${motivoLimpo}`, url: "/mensalidades", tag: `pg-${id}` },
    );
  }

  revalidatePath("/", "layout");

  const { data: proximo } = await supabase
    .from("pagamentos")
    .select("id")
    .eq("status", "em_analise")
    .neq("id", id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  return {
    sucesso: status === "pago" ? "Pagamento confirmado." : status === "nao_pago" ? "Marcado como não pago." : "Voltou para análise.",
    proximo: proximo?.id ?? null,
  };
}

export async function criarEvento(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const titulo = String(form.get("titulo") ?? "").trim();
  const descricao = String(form.get("descricao") ?? "").trim();
  const valor = lerValor(String(form.get("valor") ?? ""));
  const vencimento = String(form.get("vencimento") ?? "");
  const avisar = form.get("avisar") === "on";

  if (titulo.length < 2) return { erro: "Informe o nome do evento." };
  if (!valor) return { erro: "Informe um valor válido." };
  // O vencimento é a data de referência do evento: quem se cadastra depois dele não deve o evento.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(vencimento)) return { erro: "Informe o vencimento do evento." };

  const { error } = await supabase
    .from("cobrancas")
    .insert({ tipo: "evento", titulo, descricao: descricao || null, valor, vencimento });
  if (error) return { erro: "Não foi possível criar o evento." };

  if (avisar) {
    notificar({ papel: "todos" }, { title: "Nova cobrança: " + titulo, body: `Valor: ${moeda(valor)}`, url: "/mensalidades", tag: "nova-cobranca" });
  }

  revalidatePath("/", "layout");
  return { sucesso: `Evento “${titulo}” criado.` };
}

export async function gerarMensalidades(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const ano = Number(form.get("ano"));
  const valor = lerValor(String(form.get("valor") ?? ""));
  const dia = Number(form.get("dia") || 10);
  // Mês inicial: permite começar no meio do ano (ex.: só dezembro no ano em que o app começa a ser usado).
  const inicio = Number(form.get("inicio") || 1);
  const avisar = form.get("avisar") === "on";

  if (!Number.isInteger(ano) || ano < 2020 || ano > 2100) return { erro: "Ano inválido." };
  if (!Number.isInteger(inicio) || inicio < 1 || inicio > 12) return { erro: "Mês inicial inválido." };
  if (!valor) return { erro: "Informe um valor válido." };
  if (!Number.isInteger(dia) || dia < 1 || dia > 28) return { erro: "O dia de vencimento deve ser entre 1 e 28." };

  const { data: existentes } = await supabase
    .from("cobrancas")
    .select("competencia")
    .eq("tipo", "mensalidade")
    .gte("competencia", `${ano}-01-01`)
    .lte("competencia", `${ano}-12-01`);
  const jaCriadas = new Set((existentes ?? []).map((c) => c.competencia));

  const novas = Array.from({ length: 13 - inicio }, (_, i) => {
    const mes = String(inicio + i).padStart(2, "0");
    return {
      tipo: "mensalidade" as const,
      titulo: `Mensalidade ${mes}/${ano}`,
      valor,
      competencia: `${ano}-${mes}-01`,
      vencimento: `${ano}-${mes}-${String(dia).padStart(2, "0")}`,
    };
  }).filter((c) => !jaCriadas.has(c.competencia));

  if (novas.length === 0) return { erro: `Essas mensalidades de ${ano} já existem.` };

  const { error } = await supabase.from("cobrancas").insert(novas);
  if (error) return { erro: "Não foi possível gerar as mensalidades." };

  if (avisar) {
    notificar(
      { papel: "todos" },
      { title: `Mensalidades de ${ano}`, body: `Já disponíveis no app · ${moeda(valor)}/mês`, url: "/mensalidades", tag: "nova-cobranca" },
    );
  }

  revalidatePath("/", "layout");
  return { sucesso: `${novas.length} mensalidade(s) de ${ano} criada(s).` };
}

export async function alternarCobranca(id: string, ativa: boolean): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("cobrancas").update({ ativa }).eq("id", id);
  if (error) return { erro: "Não foi possível atualizar a cobrança." };
  revalidatePath("/", "layout");
  return { sucesso: ativa ? "Cobrança reativada." : "Cobrança encerrada." };
}

export async function excluirCobranca(id: string): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const { count } = await supabase
    .from("pagamentos")
    .select("id", { count: "exact", head: true })
    .eq("cobranca_id", id);
  if (count) return { erro: "Esta cobrança já tem pagamentos. Encerre-a em vez de excluir." };

  const { error } = await supabase.from("cobrancas").delete().eq("id", id);
  if (error) return { erro: "Não foi possível excluir." };
  revalidatePath("/", "layout");
  redirect("/admin/cobrancas");
}

export async function atualizarMembro(
  id: string,
  mudanca: { papel?: "membro" | "admin"; ativo?: boolean },
): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  // Só os campos permitidos, com o tipo certo (a ação é um endpoint público; não confiar no objeto recebido).
  const campos: { papel?: "membro" | "admin"; ativo?: boolean } = {};
  if (mudanca.papel === "membro" || mudanca.papel === "admin") campos.papel = mudanca.papel;
  if (typeof mudanca.ativo === "boolean") campos.ativo = mudanca.ativo;
  if (!Object.keys(campos).length) return { erro: "Nada para atualizar." };
  const { error } = await supabase.from("profiles").update(campos).eq("id", id);
  if (error) {
    return {
      erro: error.message.includes("pelo menos um administrador")
        ? "O sistema precisa de pelo menos um administrador ativo."
        : "Não foi possível atualizar o membro.",
    };
  }
  revalidatePath("/admin/membros");
  return { sucesso: "Membro atualizado." };
}
