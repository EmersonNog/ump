import type { Metadata } from "next";
import { ClipboardList, KeyRound, LogOut, SunMoon } from "lucide-react";
import { sair } from "@/app/(auth)/actions";
import { CampoAparelho } from "@/components/campo-aparelho";
import { InstalarApp } from "@/components/instalar-app";
import { Notificacoes } from "@/components/notificacoes";
import { EscolhaTema } from "@/components/tema";
import { Bloco, BotaoLink } from "@/components/ui";
import { exigirSessao } from "@/lib/auth";
import { fichaPendente } from "@/lib/ficha";
import { FormPerfil } from "./form-perfil";

export const metadata: Metadata = { title: "Perfil" };

/** Iniciais do primeiro e do último nome (ex.: "Maria da Silva" → "MS"). */
function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primeira = partes[0].charAt(0);
  const ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : "";
  return (primeira + ultima).toUpperCase();
}

export default async function PaginaPerfil() {
  const { supabase, perfil } = await exigirSessao();
  const [{ data: ficha }, { data: campanha }] = await Promise.all([
    supabase.from("fichas").select("atualizado_em").eq("membro_id", perfil.id).maybeSingle(),
    supabase.from("campanhas_ficha").select("criada_em").order("criada_em", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const fichaEmDia = !fichaPendente(ficha, campanha?.criada_em ?? null);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-7 flex items-center gap-4">
        <span
          aria-hidden
          className="grid size-14 shrink-0 place-items-center rounded-xl bg-azul-50 text-xl font-bold text-azul-700 dark:bg-azul-950/60 dark:text-azul-300"
        >
          {iniciais(perfil.nome)}
        </span>
        <div className="min-w-0">
          <p className="mb-0.5 text-[13px] text-suave">Início › Perfil</p>
          <h1 className="truncate text-[1.75rem] leading-tight font-bold tracking-tight sm:text-3xl">{perfil.nome}</h1>
          <p className="truncate text-[15px] text-suave">{perfil.email}</p>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Bloco titulo="Preferências" corpo="pt-2 pb-1">
          <div className="divide-y divide-borda/60 *:px-5 sm:*:px-6">
            <div className="py-4">
              <Notificacoes />
            </div>
            <div className="py-4">
              <div className="flex items-center gap-3">
                <SunMoon className="size-5 shrink-0 text-suave" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">Aparência</p>
                  <p className="text-sm text-suave">“Automático” segue o tema claro/escuro do aparelho.</p>
                </div>
              </div>
              <div className="mt-3">
                <EscolhaTema />
              </div>
            </div>
            {/* Some sozinho quando o app já está instalado; o invólucro vazio some junto. */}
            <div className="empty:hidden">
              <InstalarApp sempreVisivel />
            </div>
          </div>
        </Bloco>

        <div className="space-y-5">
          <Bloco titulo="Dados pessoais">
            <FormPerfil nome={perfil.nome} telefone={perfil.telefone ?? ""} />
          </Bloco>

          <Bloco titulo="Ficha cadastral">
            <div className="flex flex-wrap items-center gap-3">
              <ClipboardList className="size-5 shrink-0 text-suave" aria-hidden />
              <p className="min-w-0 flex-1 text-sm text-suave">
                {!ficha
                  ? "Você ainda não preencheu a ficha da UMP."
                  : fichaEmDia
                    ? `Em dia · atualizada em ${new Date(ficha.atualizado_em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`
                    : "A diretoria pediu para revisar seus dados."}
              </p>
              <BotaoLink href="/ficha" variante={fichaEmDia ? "secundario" : "primario"} className="max-sm:w-full">
                {!ficha ? "Preencher ficha" : fichaEmDia ? "Ver ou atualizar" : "Revisar ficha"}
              </BotaoLink>
            </div>
          </Bloco>

          <Bloco titulo="Senha">
            <div className="flex flex-wrap items-center gap-3">
              <KeyRound className="size-5 shrink-0 text-suave" aria-hidden />
              <p className="min-w-0 flex-1 text-sm text-suave">Para trocar, você confirma a senha atual e escolhe uma nova.</p>
              <BotaoLink href="/nova-senha" variante="secundario" className="max-sm:w-full">
                Alterar senha
              </BotaoLink>
            </div>
          </Bloco>

          <form action={sair}>
            <CampoAparelho />
            <button
              type="submit"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-borda bg-superficie px-4 text-[15px] font-semibold text-red-700 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <LogOut className="size-[18px] shrink-0" aria-hidden /> Sair da conta
            </button>
          </form>
        </div>
      </div>

      <p className="mt-10 text-center text-xs text-suave">“Alegrai-vos sempre no Senhor; outra vez digo: alegrai-vos.” · Fp 4.4</p>
    </div>
  );
}
