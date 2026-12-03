"use server";

import { createHash } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { destinoSeguro } from "@/lib/destino";
import { notificar } from "@/lib/push";
import { sessaoPorLink } from "@/lib/sessao";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { normalizarTelefone } from "@/lib/telefone";

export type EstadoForm = { erro?: string; sucesso?: string };

const MENSAGENS: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Confirme seu e-mail antes de entrar (veja sua caixa de entrada).",
  // Mesma mensagem para e-mail já usado, sem confirmar que a conta existe.
  user_already_exists: "Não foi possível criar a conta com este e-mail. Se você já tem cadastro, use Entrar ou Esqueci minha senha.",
  email_exists: "Não foi possível criar a conta com este e-mail. Se você já tem cadastro, use Entrar ou Esqueci minha senha.",
  weak_password: "Senha muito fraca. Use pelo menos 8 caracteres.",
  over_email_send_rate_limit: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  over_request_rate_limit: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  same_password: "A nova senha precisa ser diferente da atual.",
};

function traduzir(erro: { code?: string; message: string }) {
  return (erro.code && MENSAGENS[erro.code]) || "Não foi possível concluir. Tente novamente.";
}

function texto(form: FormData, campo: string) {
  return String(form.get(campo) ?? "").trim();
}

async function origem() {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

export async function entrar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = texto(form, "email");
  const senha = String(form.get("senha") ?? "");
  if (!email || !senha) return { erro: "Informe e-mail e senha." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: traduzir(error) };

  redirect(destinoSeguro(texto(form, "voltar")));
}

export async function cadastrar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const nome = texto(form, "nome");
  const celular = normalizarTelefone(texto(form, "telefone"));
  const email = texto(form, "email");
  const senha = String(form.get("senha") ?? "");

  if (nome.length < 2) return { erro: "Informe seu nome completo." };
  if (!email.includes("@")) return { erro: "Informe um e-mail válido." };
  if (senha.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };
  if ("erro" in celular) return { erro: celular.erro };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: { data: { nome, telefone: celular.telefone }, emailRedirectTo: `${await origem()}/auth/callback` },
  });
  if (error) return { erro: traduzir(error) };

  // Conta nova nasce aguardando aprovação; só a diretoria é avisada (Diretoria → Aprovações).
  notificar(
    { papel: "admin" },
    { title: "Novo cadastro aguardando aprovação", body: `${nome} · ${email}`, url: "/admin/aprovacoes", tag: "novo-cadastro" },
  );
  if (data.session) redirect("/aguardando");
  return { sucesso: "Conta criada! Enviamos um link de confirmação para o seu e-mail." };
}

export async function recuperarSenha(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = texto(form, "email").toLowerCase();
  if (!email.includes("@")) return { erro: "Informe um e-mail válido." };

  // Limite por e-mail: 3 pedidos por hora (conta mesmo se o e-mail não tiver conta, para não revelar quem é cadastrado).
  const emailHash = createHash("sha256").update(email).digest("hex");
  const { data: esperar, error: erroLimite } = await createServiceClient().rpc("registrar_tentativa_recuperacao", { p_email_hash: emailHash });
  if (erroLimite) return { erro: "Não foi possível concluir. Tente novamente." };
  if (esperar > 0) {
    return {
      erro: `Você já pediu 3 links de recuperação para este e-mail na última hora. Por segurança, aguarde ${esperar} ${esperar === 1 ? "minuto" : "minutos"} para pedir de novo. Enquanto isso, confira também a caixa de spam.`,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origem()}/auth/callback?proximo=/nova-senha`,
  });
  if (error?.code?.startsWith("over_")) return { erro: traduzir(error) };

  // Mesma resposta exista ou não a conta, para não expor e-mails cadastrados.
  return { sucesso: "Se houver uma conta com este e-mail, você receberá um link para criar uma nova senha." };
}

export async function definirSenha(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const senha = String(form.get("senha") ?? "");
  if (senha.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };
  if (senha !== String(form.get("confirmacao") ?? "")) return { erro: "As senhas não conferem." };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/entrar");

  // Fora do link de recuperação, exige a senha atual: impede troca de senha em aparelho desbloqueado/sessão roubada.
  if (!sessaoPorLink(claims.amr)) {
    const atual = String(form.get("senha_atual") ?? "");
    if (!atual) return { erro: "Informe sua senha atual." };
    const verificador = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: erroAtual } = await verificador.auth.signInWithPassword({ email: String(claims.email ?? ""), password: atual });
    if (erroAtual) return { erro: erroAtual.code?.startsWith("over_") ? traduzir(erroAtual) : "Senha atual incorreta." };
    await verificador.auth.signOut({ scope: "local" });
  }

  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) return { erro: traduzir(error) };

  redirect("/?senha=alterada");
}

/** Sai e desliga as notificações deste aparelho (para o próximo usuário do aparelho não receber avisos da conta). */
export async function sair(form?: FormData) {
  const supabase = await createClient();
  const endpoint = form ? String(form.get("endpoint") ?? "") : "";
  if (endpoint) await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  await supabase.auth.signOut();
  redirect("/entrar");
}
