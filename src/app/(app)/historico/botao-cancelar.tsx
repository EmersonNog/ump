"use client";

import { useState, useTransition } from "react";
import { cancelarPagamento } from "../actions";

/** Cancelar envio em análise, com confirmação no próprio lugar (sem pop-up do navegador). */
export function BotaoCancelar({ id }: { id: string }) {
  const [pendente, iniciar] = useTransition();
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (erro) {
    return (
      <span role="alert" className="text-red-700 dark:text-red-400">
        {erro}
      </span>
    );
  }

  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="rounded font-medium text-red-700 transition hover:text-red-800 hover:underline dark:text-red-400 dark:hover:text-red-300"
      >
        Cancelar envio
      </button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg bg-red-50 py-1 pr-1 pl-2.5 dark:bg-red-950/50">
      <span className="font-medium text-red-800 dark:text-red-200">Cancelar este envio?</span>
      <button
        type="button"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const r = await cancelarPagamento(id);
            if (r.erro) setErro(r.erro);
          })
        }
        className="h-7 rounded-md bg-red-600 px-2.5 font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
      >
        {pendente ? "Cancelando…" : "Sim, cancelar"}
      </button>
      <button type="button" disabled={pendente} onClick={() => setConfirmando(false)} className="h-7 rounded-md px-2.5 font-medium text-suave transition hover:bg-superficie hover:text-texto disabled:opacity-50">
        Não
      </button>
    </span>
  );
}
