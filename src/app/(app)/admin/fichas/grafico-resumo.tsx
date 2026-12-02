"use client";

import { useState } from "react";
import { Selecao, Vazio, cx } from "@/components/ui";
import { PERGUNTAS, valorDe, type Ficha } from "@/lib/ficha";

/**
 * Gráfico de uma pergunta da ficha, escolhido num dropdown (uma pergunta por vez para não lotar a tela).
 * Barras horizontais azuis com contagem e percentual.
 */
export function GraficoResumo({ preenchidas }: { preenchidas: { ficha: Ficha }[] }) {
  const [campo, setCampo] = useState<string>(PERGUNTAS[0].campo);
  const p = PERGUNTAS.find((x) => x.campo === campo) ?? PERGUNTAS[0];
  const total = preenchidas.length;
  const contas = p.opcoes
    .map((o) => ({ ...o, n: preenchidas.filter((l) => valorDe(l.ficha, p.campo) === o.valor).length }))
    .filter((o) => o.n > 0)
    .sort((a, b) => b.n - a.n);

  return (
    <div>
      <Selecao aria-label="Escolher pergunta do gráfico" value={campo} onChange={(e) => setCampo(e.currentTarget.value)} className="mb-4 w-full sm:w-auto">
        {PERGUNTAS.map((x) => (
          <option key={x.campo} value={x.campo}>
            {x.titulo}
          </option>
        ))}
      </Selecao>

      {contas.length === 0 ? (
        <Vazio titulo="Sem respostas nessa pergunta" />
      ) : (
        <div>
          <p className="mb-2 text-sm font-semibold">{p.titulo}</p>
          <ul className="space-y-2">
            {contas.map((o) => (
              <li key={o.valor} className="text-[13px]">
                <div className="mb-1 flex justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{o.rotulo}</span>
                    {o.detalhe && <span className="block truncate text-suave">{o.detalhe}</span>}
                  </span>
                  <span className="shrink-0 text-suave tabular-nums">
                    {o.n} · {Math.round((o.n / total) * 100)}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-apagado">
                  <div
                    className={cx("h-full rounded-full transition-all", o.n === contas[0].n ? "bg-azul-600 dark:bg-azul-400" : "bg-azul-300 dark:bg-azul-700")}
                    style={{ width: `${(o.n / total) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
