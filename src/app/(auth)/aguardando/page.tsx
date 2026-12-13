import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Clock, LogOut } from "lucide-react";
import { sair } from "../actions";
import { obterSessao } from "@/lib/auth";
import { AppInstaladoNaConta, ConviteInstalar } from "@/components/instalar-app";
import { Notificacoes } from "@/components/notificacoes";

export const metadata: Metadata = { title: "Aguardando aprovação" };

/** Conta criada mas ainda não ativada pela diretoria (ou desativada): não mostra nenhum dado da UMP. */
export default async function PaginaAguardando() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/entrar");
  if (sessao.perfil.ativo) redirect("/");

  return (
    <>
      <span className="mb-5 grid size-12 place-items-center rounded-[14px] bg-azul-50 text-azul-700 dark:bg-azul-950/60 dark:text-azul-300">
        <Clock className="size-6" aria-hidden />
      </span>
      <h1 className="mb-2 text-3xl font-bold tracking-tight">Aguardando aprovação</h1>
      <p className="mb-6 text-[15px] leading-relaxed text-suave">
        Olá, {sessao.perfil.nome.split(" ")[0]}! Seu cadastro foi recebido. A diretoria da UMP vai conferir e liberar seu acesso;
        depois disso é só entrar de novo com o seu e-mail e senha.
      </p>
      {!sessao.perfil.aprovado_em && (
        <div className="mb-6 rounded-xl border border-borda bg-superficie p-4">
          <Notificacoes descricao="Ative para ser avisado neste aparelho assim que seu cadastro for aprovado." />
        </div>
      )}
      <form action={sair}>
        <button
          type="submit"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-borda bg-superficie px-4 text-[15px] font-semibold transition hover:bg-apagado"
        >
          <LogOut className="size-[18px]" aria-hidden /> Sair
        </button>
      </form>
      <AppInstaladoNaConta registrado={Boolean(sessao.perfil.app_instalado_em)} />
      <ConviteInstalar />
    </>
  );
}
