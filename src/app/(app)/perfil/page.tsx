import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClipboardList, KeyRound, LogOut, Mail, ShieldCheck, SunMoon, UserRound, type LucideIcon } from "lucide-react";
import { sair } from "@/app/(auth)/actions";
import { CampoAparelho } from "@/components/campo-aparelho";
import { InstalarApp } from "@/components/instalar-app";
import { Notificacoes } from "@/components/notificacoes";
import { EscolhaTema } from "@/components/tema";
import { Bloco, BotaoLink, cx } from "@/components/ui";
import { exigirSessao } from "@/lib/auth";
import { fichaPendente } from "@/lib/ficha";
import { FormPerfil } from "./form-perfil";

export const metadata: Metadata = { title: "Perfil" };

const mesAno = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
const dataCurta = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

/** Iniciais do primeiro e do último nome (ex.: "Maria da Silva" → "MS"). */
function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primeira = partes[0].charAt(0);
  const ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : "";
  return (primeira + ultima).toUpperCase();
}

const TONS = {
  azul: "bg-azul-50 text-azul-700 dark:bg-azul-950/60 dark:text-azul-200",
  vermelho: "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400",
} as const;

/** Linha de configuração: ícone num quadradinho, título, descrição e a ação à direita. */
function Linha({
  Icone,
  titulo,
  descricao,
  tom = "azul",
  children,
}: {
  Icone: LucideIcon;
  titulo: ReactNode;
  descricao?: ReactNode;
  tom?: keyof typeof TONS;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3.5 py-4">
      <span className={cx("grid size-9 shrink-0 place-items-center rounded-[10px]", TONS[tom])}>
        <Icone className="size-[18px]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{titulo}</p>
        {descricao && <p className="mt-0.5 text-sm text-suave">{descricao}</p>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}

const lista = "divide-y divide-borda/60 *:px-5 sm:*:px-6";

export default async function PaginaPerfil() {
  const { supabase, perfil } = await exigirSessao();
  const [{ data: ficha }, { data: campanha }] = await Promise.all([
    supabase.from("fichas").select("atualizado_em").eq("membro_id", perfil.id).maybeSingle(),
    supabase.from("campanhas_ficha").select("criada_em").order("criada_em", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const pendente = fichaPendente(ficha, campanha?.criada_em ?? null);
  const admin = perfil.papel === "admin";

  const situacaoFicha = !ficha
    ? { rotulo: "Não preenchida", classe: "bg-laranja-50 text-laranja-800 dark:bg-laranja-950/60 dark:text-laranja-200" }
    : pendente
      ? { rotulo: "Revisar", classe: "bg-laranja-50 text-laranja-800 dark:bg-laranja-950/60 dark:text-laranja-200" }
      : { rotulo: "Em dia", classe: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200" };

  /*
   * Computador: duas colunas — conta (dados e acesso) à esquerda, ficha e preferências à direita.
   * Celular: uma coluna em ordem de uso (dados, ficha, preferências) e o acesso, com "Sair", por último.
   * As colunas viram `contents` no celular para a ordem valer entre os blocos.
   */
  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-7 flex items-center gap-4">
        <span
          aria-hidden
          className="grid size-16 shrink-0 place-items-center rounded-2xl bg-azul-600 text-xl font-bold text-white shadow-sm dark:bg-azul-500"
        >
          {iniciais(perfil.nome)}
        </span>
        <div className="min-w-0">
          <p className="mb-0.5 text-[13px] text-suave">Início › Perfil</p>
          <h1 className="truncate text-[1.75rem] leading-tight font-bold tracking-tight sm:text-3xl">{perfil.nome}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-suave">
            <span
              className={cx(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
                admin ? "bg-azul-600 text-white dark:bg-azul-500" : "bg-apagado text-texto",
              )}
            >
              {admin ? <ShieldCheck className="size-3.5" aria-hidden /> : <UserRound className="size-3.5" aria-hidden />}
              {admin ? "Diretoria" : "Membro"}
            </span>
            <span>Na UMP desde {mesAno.format(new Date(perfil.created_at))}</span>
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <Bloco titulo="Dados pessoais" className="max-lg:order-1">
            <p className="-mt-1 mb-4 text-sm text-suave">A diretoria usa seu nome e celular para identificar seus pagamentos.</p>
            <FormPerfil nome={perfil.nome} telefone={perfil.telefone ?? ""} />
          </Bloco>

          <Bloco titulo="Acesso à conta" corpo="pt-1 pb-1" className="max-lg:order-4">
            <div className={lista}>
              <Linha Icone={Mail} titulo="E-mail de acesso" descricao={<span className="block truncate">{perfil.email}</span>} />
              <Linha Icone={KeyRound} titulo="Senha" descricao="Para trocar, você confirma a senha atual.">
                <BotaoLink href="/nova-senha" variante="secundario" className="h-9 px-3.5 text-sm">
                  Alterar
                </BotaoLink>
              </Linha>
              <Linha Icone={LogOut} tom="vermelho" titulo="Sair da conta" descricao="Também desliga as notificações deste aparelho.">
                <form action={sair}>
                  <CampoAparelho />
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center rounded-lg border border-borda bg-superficie px-3.5 text-sm font-semibold text-red-700 transition hover:border-red-200 hover:bg-red-50 dark:text-red-400 dark:hover:border-red-900 dark:hover:bg-red-950/40"
                  >
                    Sair
                  </button>
                </form>
              </Linha>
            </div>
          </Bloco>
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <Bloco
            titulo="Ficha cadastral"
            corpo="pt-1 pb-1"
            className="max-lg:order-2"
            acao={<span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", situacaoFicha.classe)}>{situacaoFicha.rotulo}</span>}
          >
            <div className={lista}>
              <Linha
                Icone={ClipboardList}
                titulo="Ficha da UMP"
                descricao={
                  !ficha
                    ? "Você ainda não preencheu. Leva menos de um minuto."
                    : pendente
                      ? "A diretoria pediu para revisar seus dados."
                      : `Atualizada em ${dataCurta.format(new Date(ficha.atualizado_em))}.`
                }
              >
                <BotaoLink href="/ficha" variante={pendente ? "primario" : "secundario"} className="h-9 px-3.5 text-sm">
                  {!ficha ? "Preencher" : pendente ? "Revisar" : "Abrir"}
                </BotaoLink>
              </Linha>
            </div>
          </Bloco>

          <Bloco titulo="Preferências" corpo="pt-1 pb-1" className="max-lg:order-3">
            <div className={lista}>
              <div className="py-4">
                <Notificacoes />
              </div>
              <div className="py-4">
                <div className="flex items-center gap-3.5">
                  <span className={cx("grid size-9 shrink-0 place-items-center rounded-[10px]", TONS.azul)}>
                    <SunMoon className="size-[18px]" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">Aparência</p>
                    <p className="mt-0.5 text-sm text-suave">“Automático” segue o tema do aparelho.</p>
                  </div>
                </div>
                <div className="mt-3 sm:pl-[3.125rem]">
                  <EscolhaTema />
                </div>
              </div>
              {/* Some sozinho quando o app já está instalado; o invólucro vazio some junto. */}
              <div className="empty:hidden">
                <InstalarApp sempreVisivel />
              </div>
            </div>
          </Bloco>
        </div>
      </div>

      <p className="mt-10 text-center text-xs text-suave">“Alegrai-vos sempre no Senhor; outra vez digo: alegrai-vos.” · Fp 4.4</p>
    </div>
  );
}
