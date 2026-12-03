"use client";

import { Check, Heart, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { quemInteragiu, type Alvo, type Interacoes } from "@/app/(app)/feed-acoes";
import { cx, segmentos } from "@/components/ui";

type Aba = "curtidas" | "vao" | "naoVao";

/** Só diretoria: lista de nomes de quem curtiu e, nos eventos, de quem vai e de quem não vai. */
export function QuemInteragiu({ alvo, abaInicial, aoFechar }: { alvo: Alvo; abaInicial: Aba; aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [dados, setDados] = useState<(Interacoes & { erro?: string }) | null>(null);
  const [aba, setAba] = useState<Aba>(abaInicial);
  const evento = alvo.tipo === "evento";

  useEffect(() => {
    ref.current?.showModal();
    quemInteragiu(alvo).then(setDados);
  }, [alvo]);

  const abas: { valor: Aba; rotulo: string; total?: number; Icone: typeof Heart }[] = [
    { valor: "curtidas", rotulo: "Curtidas", total: dados?.curtiram.length, Icone: Heart },
    ...(evento
      ? [
          { valor: "vao" as const, rotulo: "Vão", total: dados?.vao.length, Icone: Check },
          { valor: "naoVao" as const, rotulo: "Não vão", total: dados?.naoVao.length, Icone: X },
        ]
      : []),
  ];
  const lista = dados ? (aba === "curtidas" ? dados.curtiram : aba === "vao" ? dados.vao : dados.naoVao) : [];
  const vazio = { curtidas: "Ninguém curtiu ainda.", vao: "Ninguém confirmou ainda.", naoVao: "Ninguém respondeu que não vai." }[aba];

  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="quem-interagiu"
      className="animate-entrar m-auto w-[min(24rem,calc(100%-2rem))] rounded-[14px] border border-borda bg-superficie p-0 text-texto shadow-2xl backdrop:bg-azul-950/50 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-center justify-between border-b border-borda px-4 py-3">
        <h2 id="quem-interagiu" className="text-base font-semibold">
          {evento ? "Interações no evento" : "Curtidas"}
        </h2>
        <button type="button" onClick={() => ref.current?.close()} aria-label="Fechar" className="grid size-8 place-items-center rounded-full text-suave hover:bg-apagado">
          <X className="size-5" aria-hidden />
        </button>
      </div>

      {abas.length > 1 && (
        <div className="px-4 pt-3">
          <div role="tablist" className={cx(segmentos.grupo, "w-full")}>
            {abas.map((a) => (
              <button
                key={a.valor}
                type="button"
                role="tab"
                aria-selected={aba === a.valor}
                onClick={() => setAba(a.valor)}
                className={cx(segmentos.item, "flex-1 justify-center", aba === a.valor && segmentos.ativo)}
              >
                <a.Icone className="size-3.5" aria-hidden /> {a.rotulo}
                {a.total !== undefined && <span className="text-xs text-suave tabular-nums">{a.total}</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="max-h-[min(24rem,60vh)] overflow-y-auto px-4 py-3">
        {!dados ? (
          <p className="flex items-center justify-center gap-2 py-6 text-sm text-suave">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Carregando…
          </p>
        ) : dados.erro ? (
          <p className="py-6 text-center text-sm text-red-700 dark:text-red-400">{dados.erro}</p>
        ) : lista.length === 0 ? (
          <p className="py-6 text-center text-sm text-suave">{vazio}</p>
        ) : (
          <ul className="space-y-2.5">
            {lista.map((nome, i) => (
              <li key={`${nome}-${i}`} className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-azul-50 text-xs font-bold text-azul-700 dark:bg-azul-950/60 dark:text-azul-200">
                  {nome
                    .split(/\s+/)
                    .filter((_, j, a) => j === 0 || j === a.length - 1)
                    .map((p) => p[0])
                    .join("")
                    .toUpperCase()}
                </span>
                <span className="truncate text-sm font-medium">{nome}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}
