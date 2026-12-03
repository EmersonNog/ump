"use client";

import { AlertTriangle, HelpCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Botao, cx } from "./ui";

type Opcoes = {
  titulo: string;
  mensagem?: ReactNode;
  /** Texto do botão de confirmar. */
  confirmar?: string;
  /** Ação destrutiva: ícone de alerta e botão vermelho. */
  perigo?: boolean;
};

/**
 * Janela de confirmação do app (no lugar do `confirm()` do navegador).
 * Uso: `const [confirmar, janela] = useConfirmar();` → `if (await confirmar({ titulo: "..." })) ...` e renderize `{janela}`.
 * Fecha com Esc, clique fora ou Cancelar (= não confirma); o foco começa em Cancelar.
 */
export function useConfirmar() {
  const [opcoes, setOpcoes] = useState<Opcoes | null>(null);
  const resolver = useRef<((sim: boolean) => void) | null>(null);

  const confirmar = useCallback((o: Opcoes) => {
    setOpcoes(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const responder = useCallback((sim: boolean) => {
    resolver.current?.(sim);
    resolver.current = null;
    setOpcoes(null);
  }, []);

  const janela = opcoes ? <Janela opcoes={opcoes} aoResponder={responder} /> : null;
  return [confirmar, janela] as const;
}

function Janela({ opcoes, aoResponder }: { opcoes: Opcoes; aoResponder: (sim: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelar = useRef<HTMLButtonElement>(null);
  const Icone = opcoes.perigo ? AlertTriangle : HelpCircle;

  useEffect(() => {
    ref.current?.showModal();
    cancelar.current?.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirmar-titulo"
      onCancel={(e) => {
        e.preventDefault();
        aoResponder(false);
      }}
      onClick={(e) => e.target === ref.current && aoResponder(false)}
      className="animate-entrar m-auto w-[min(26rem,calc(100%-2rem))] rounded-[14px] border border-borda bg-superficie p-0 text-texto shadow-2xl backdrop:bg-azul-950/50 backdrop:backdrop-blur-[2px]"
    >
      <div className="p-5 sm:p-6">
        <div className="flex gap-4">
          <span
            className={cx(
              "grid size-10 shrink-0 place-items-center rounded-full",
              opcoes.perigo ? "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400" : "bg-azul-50 text-azul-700 dark:bg-azul-950/60 dark:text-azul-300",
            )}
          >
            <Icone className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 pt-1.5">
            <h2 id="confirmar-titulo" className="text-[17px] leading-snug font-semibold">
              {opcoes.titulo}
            </h2>
            {opcoes.mensagem && <p className="mt-1.5 text-sm leading-relaxed text-suave">{opcoes.mensagem}</p>}
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Botao ref={cancelar} variante="secundario" onClick={() => aoResponder(false)}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => aoResponder(true)}
            className={opcoes.perigo ? "bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500" : undefined}
          >
            {opcoes.confirmar ?? "Confirmar"}
          </Botao>
        </div>
      </div>
    </dialog>
  );
}
