"use client";

import { Bell, Download, Maximize2, Share, SquarePlus, X, Zap } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Botao, cx } from "./ui";

type EventoInstalacao = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/*
 * Os avisos só param quando o app está instalado. Fechar o cartão vale até a página carregar de novo;
 * o convite volta uma vez por dia de uso.
 */
const CHAVE_CONVITE = "ump:convite-instalar-em";
const INTERVALO_CONVITE = 24 * 60 * 60 * 1000;
/** No iPhone o Safari não conta ao site se o app já está na Tela de Início: a pessoa avisa ("Já instalei"). */
const CHAVE_INSTALADO_IOS = "ump:instalado-ios";

/*
 * O navegador dispara `beforeinstallprompt` uma vez por carregamento, e o `prompt()` só pode ser usado uma vez.
 * Guardar o evento num lugar só deixa o card e o convite do primeiro acesso usarem a mesma instalação;
 * ouvir já no carregamento do módulo pega o evento mesmo se ele chegar antes da hidratação.
 */
let eventoGuardado: EventoInstalacao | null = null;
let instaladoAgora = false;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((o) => o());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    eventoGuardado = e as EventoInstalacao; // evento não tipado no DOM lib
    avisar();
  });
  window.addEventListener("appinstalled", () => {
    instaladoAgora = true;
    eventoGuardado = null;
    avisar();
  });
}

const inscrever = (o: () => void) => (ouvintes.add(o), () => void ouvintes.delete(o));

type Plataforma = "carregando" | "instalado" | "ios" | "outro";

function lerPlataforma(): Plataforma {
  const instalado =
    instaladoAgora || window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true);
  if (instalado) return "instalado";
  // No iPhone só o Safari instala (Chrome/Firefox do iOS não têm "Adicionar à Tela de Início").
  if (!/iphone|ipad|ipod/i.test(navigator.userAgent) || /crios|fxios/i.test(navigator.userAgent)) return "outro";
  return localStorage.getItem(CHAVE_INSTALADO_IOS) ? "instalado" : "ios";
}

/** Estado da instalação neste aparelho. `podeInstalar`: dá para mostrar o botão (Android/computador) ou os passos (iPhone). */
function useInstalacao() {
  const evento = useSyncExternalStore(inscrever, () => eventoGuardado, () => null);
  const plataforma = useSyncExternalStore(inscrever, lerPlataforma, () => "carregando" as const);

  async function instalar() {
    const e = eventoGuardado;
    if (!e) return false;
    eventoGuardado = null; // usado uma vez; o navegador oferece de novo num próximo carregamento
    avisar();
    await e.prompt();
    return (await e.userChoice).outcome === "accepted";
  }

  /** iPhone: a pessoa confirma que já adicionou à Tela de Início; os avisos param neste navegador. */
  function jaInstalei() {
    localStorage.setItem(CHAVE_INSTALADO_IOS, "1");
    avisar();
  }

  return {
    plataforma,
    ios: plataforma === "ios",
    podeInstalar: plataforma === "ios" || (plataforma === "outro" && evento !== null),
    instalar,
    jaInstalei,
  };
}

const VANTAGENS = [
  { Icone: Bell, texto: "Avisos na hora" },
  { Icone: Zap, texto: "Abre num toque" },
  { Icone: Maximize2, texto: "Tela cheia" },
];

function IconeApp({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/icons/icon-192.png" alt="" className={cx("shrink-0 rounded-[22%] shadow-lg ring-1 shadow-black/25 ring-white/25", className)} />
  );
}

/** Passos do iPhone (o Safari não tem botão de instalar). */
function PassosIos({ escuro = false }: { escuro?: boolean }) {
  const passo = (n: number, conteudo: ReactNode) => (
    <li className="flex items-center gap-3">
      <span
        className={cx(
          "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
          escuro ? "bg-white text-azul-800" : "bg-laranja-500 text-azul-950",
        )}
      >
        {n}
      </span>
      <span className="min-w-0">{conteudo}</span>
    </li>
  );
  const destaque = escuro ? "font-semibold text-white" : "font-semibold text-texto";
  return (
    <ol className={cx("space-y-2.5 text-sm", escuro ? "text-white/85" : "text-suave")}>
      {passo(
        1,
        <>
          No Safari, toque em <Share className="inline size-[18px] align-[-4px]" aria-label="Compartilhar" />{" "}
          <span className={destaque}>Compartilhar</span>
        </>,
      )}
      {passo(
        2,
        <>
          Escolha <SquarePlus className="inline size-[18px] align-[-4px]" aria-hidden />{" "}
          <span className={destaque}>Adicionar à Tela de Início</span>
        </>,
      )}
    </ol>
  );
}

function BotaoJaInstalei({ aoClicar, escuro = false }: { aoClicar: () => void; escuro?: boolean }) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      className={cx("text-sm font-medium underline-offset-4 hover:underline", escuro ? "text-white/75 hover:text-white" : "text-suave hover:text-texto")}
    >
      Já instalei
    </button>
  );
}

/**
 * Convite para instalar o app, enquanto ele não estiver instalado. No Início, cartão com a cara da marca
 * (o "X" esconde até a página carregar de novo); no Perfil (`sempreVisivel`), uma linha das preferências.
 */
export function InstalarApp({ sempreVisivel = false }: { sempreVisivel?: boolean }) {
  const { ios, podeInstalar, instalar, jaInstalei } = useInstalacao();
  const [dispensado, setDispensado] = useState(false);

  if (!podeInstalar || dispensado) return null;

  function dispensar() {
    setDispensado(true);
  }

  if (sempreVisivel) {
    return (
      <div className="py-4">
        <div className="flex items-center gap-3.5">
          <IconeApp className="size-9 rounded-[10px] shadow-none ring-0" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Instale o app</p>
            <p className="mt-0.5 text-sm text-suave">Abre direto da tela de início, em tela cheia, e recebe as notificações.</p>
          </div>
          {!ios && (
            <Botao type="button" className="h-9 gap-1.5 px-3.5 text-sm" onClick={instalar}>
              <Download className="size-4" aria-hidden /> Instalar
            </Botao>
          )}
        </div>
        {ios && (
          <div className="mt-3 space-y-2 sm:pl-[3.125rem]">
            <PassosIos />
            <BotaoJaInstalei aoClicar={jaInstalei} />
          </div>
        )}
      </div>
    );
  }

  return (
    <section aria-label="Instalar o app" className="painel-marca animate-entrar rounded-2xl p-5 shadow-lg shadow-azul-950/15 sm:p-6">
      {/* Anel "ump·jóquei" girando ao fundo, como no login. */}
      <span aria-hidden className="marca-anel animate-girar pointer-events-none absolute -right-12 -bottom-14 -z-10 size-48 text-white/10" />
      <button
        type="button"
        onClick={dispensar}
        aria-label="Dispensar"
        className="absolute top-3 right-3 grid size-8 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
      >
        <X className="size-4" />
      </button>

      <div className="flex items-center gap-4 pr-6">
        <IconeApp className="size-14" />
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.14em] text-laranja-300 uppercase">App da UMP</p>
          <h2 className="mt-0.5 text-lg leading-snug font-bold">Tenha a UMP na tela de início</h2>
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap gap-2">
        {VANTAGENS.map(({ Icone, texto }) => (
          <li key={texto} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-medium ring-1 ring-white/10">
            <Icone className="size-3.5 text-laranja-300" aria-hidden /> {texto}
          </li>
        ))}
      </ul>

      <div className="mt-5">
        {ios ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-white/10 p-3.5 ring-1 ring-white/10">
              <PassosIos escuro />
            </div>
            <BotaoJaInstalei aoClicar={jaInstalei} escuro />
          </div>
        ) : (
          <Botao type="button" className="h-11 w-full gap-2 text-[15px] font-semibold" onClick={instalar}>
            <Download className="size-[18px]" aria-hidden /> Instalar app
          </Botao>
        )}
      </div>
    </section>
  );
}

/**
 * Convite (não obrigatório) para instalar: aparece no primeiro acesso e volta uma vez por dia de uso, até o app
 * ser instalado. "Agora não" só fecha; o cartão do Início continua disponível.
 */
export function ConviteInstalar() {
  const { ios, podeInstalar, instalar, jaInstalei } = useInstalacao();
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!podeInstalar) return;
    if (Date.now() - Number(localStorage.getItem(CHAVE_CONVITE) ?? 0) < INTERVALO_CONVITE) return;
    // Um respiro depois de a tela carregar, para não pular na cara de quem acabou de entrar.
    const espera = setTimeout(() => {
      localStorage.setItem(CHAVE_CONVITE, String(Date.now()));
      setAberto(true);
    }, 1200);
    return () => clearTimeout(espera);
  }, [podeInstalar]);

  useEffect(() => {
    if (aberto) ref.current?.showModal();
  }, [aberto]);

  if (!aberto) return null;

  const fechar = () => {
    ref.current?.close();
    setAberto(false);
  };

  async function instalarAgora() {
    await instalar();
    fechar();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="convite-instalar-titulo"
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
      onClick={(e) => e.target === ref.current && fechar()}
      className={cx(
        "animate-entrar overflow-hidden border-0 bg-superficie p-0 text-texto shadow-2xl backdrop:bg-azul-950/55 backdrop:backdrop-blur-[2px]",
        // Celular: folha que sobe da base; computador: janela no centro.
        "mx-0 mt-auto mb-0 w-full max-w-none rounded-t-3xl sm:m-auto sm:w-[min(26rem,calc(100%-2rem))] sm:rounded-3xl",
      )}
    >
      <div className="painel-marca px-6 pt-7 pb-6 text-center">
        {/* Foco inicial no conteúdo (e não no "X"), para não abrir já com o contorno de foco no botão de fechar. */}
        <span tabIndex={-1} autoFocus className="absolute inset-0 -z-10 outline-none" />
        <span aria-hidden className="marca-anel animate-girar pointer-events-none absolute top-1/2 left-1/2 -z-10 size-72 -translate-x-1/2 -translate-y-1/2 text-white/[0.07]" />
        <button
          type="button"
          onClick={fechar}
          aria-label="Fechar"
          className="absolute top-3 right-3 grid size-9 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
        >
          <X className="size-5" />
        </button>
        <IconeApp className="mx-auto size-20" />
        <h2 id="convite-instalar-titulo" className="mt-4 text-2xl leading-tight font-bold">
          Tenha a UMP sempre à mão
        </h2>
        <p className="mx-auto mt-2 max-w-[19rem] text-[15px] leading-relaxed text-white/80">
          Instale o app e tenha avisos, agenda e mensalidades a um toque, direto da tela de início.
        </p>
      </div>

      <div className="pb-safe px-6 pt-5">
        <ul className="grid grid-cols-3 gap-2 text-center">
          {VANTAGENS.map(({ Icone, texto }) => (
            <li key={texto} className="rounded-2xl bg-apagado px-2 py-3">
              <Icone className="mx-auto size-5 text-laranja-600 dark:text-laranja-400" aria-hidden />
              <p className="mt-1.5 text-xs leading-tight font-semibold">{texto}</p>
            </li>
          ))}
        </ul>

        <div className="mt-5 mb-5 space-y-2.5">
          {ios ? (
            <>
              <div className="rounded-2xl border border-borda p-4">
                <PassosIos />
              </div>
              <Botao type="button" variante="secundario" className="h-11 w-full" onClick={fechar}>
                Entendi
              </Botao>
              <div className="text-center">
                <BotaoJaInstalei
                  aoClicar={() => {
                    jaInstalei();
                    fechar();
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <Botao type="button" className="h-12 w-full gap-2 text-base font-semibold" onClick={instalarAgora}>
                <Download className="size-5" aria-hidden /> Instalar app
              </Botao>
              <Botao type="button" variante="fantasma" className="h-11 w-full" onClick={fechar}>
                Agora não
              </Botao>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
