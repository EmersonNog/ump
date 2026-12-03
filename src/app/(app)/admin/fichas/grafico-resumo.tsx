"use client";

import { useState } from "react";
import { Selecao, Vazio, cx } from "@/components/ui";
import { PERGUNTAS, valorDe, type CampoEscolha, type Ficha } from "@/lib/ficha";

/** Mesma paleta dos gráficos do painel financeiro (azul royal, laranja, verde...). */
const PALETA = ["#0027CA", "#FF6600", "#12B76A", "#6F8BFF", "#F59E0B", "#8B5CF6", "#EC4899", "#14B8A6", "#9CA3AF"];

/** Perguntas com ordem natural (faixas, níveis) viram colunas; as demais, rosca. */
const EM_COLUNAS: CampoEscolha[] = ["faixa_etaria", "escolaridade"];

type Fatia = { valor: string; rotulo: string; detalhe?: string; n: number; cor: string };

/**
 * Gráfico de uma pergunta da ficha, escolhida no dropdown (uma por vez para não lotar a tela).
 * Colunas para faixas/níveis, rosca interativa para as demais; passar o mouse destaca a resposta.
 */
export function GraficoResumo({ preenchidas }: { preenchidas: { ficha: Ficha }[] }) {
  const [campo, setCampo] = useState<CampoEscolha>(PERGUNTAS[0].campo);
  const [ativo, setAtivo] = useState<string | null>(null);
  const p = PERGUNTAS.find((x) => x.campo === campo) ?? PERGUNTAS[0];
  const total = preenchidas.length;
  const fatias: Fatia[] = p.opcoes.map((o, i) => ({
    ...o,
    n: preenchidas.filter((l) => valorDe(l.ficha, p.campo) === o.valor).length,
    cor: PALETA[i % PALETA.length],
  }));
  const maior = fatias.reduce((a, b) => (b.n > a.n ? b : a), fatias[0]);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Selecao
          aria-label="Escolher pergunta do gráfico"
          value={campo}
          onChange={(e) => {
            setCampo(e.currentTarget.value as CampoEscolha);
            setAtivo(null);
          }}
          className="w-full sm:w-64"
        >
          {PERGUNTAS.map((x) => (
            <option key={x.campo} value={x.campo}>
              {x.titulo}
            </option>
          ))}
        </Selecao>
        {maior.n > 0 && (
          <p className="text-sm text-suave">
            Maioria: <span className="font-semibold text-texto">{maior.rotulo}</span> ({Math.round((maior.n / total) * 100)}%)
          </p>
        )}
      </div>

      {maior.n === 0 ? (
        <Vazio titulo="Sem respostas nessa pergunta" />
      ) : EM_COLUNAS.includes(campo) ? (
        <Colunas fatias={fatias} total={total} ativo={ativo} aoApontar={setAtivo} />
      ) : (
        <Rosca fatias={fatias.filter((f) => f.n > 0)} total={total} ativo={ativo} aoApontar={setAtivo} />
      )}
    </div>
  );
}

function pct(n: number, total: number) {
  return Math.round((n / total) * 100);
}

/** Colunas verticais com linhas de grade; todas as opções aparecem, mesmo as sem resposta (mostra a distribuição). */
function Colunas({ fatias, total, ativo, aoApontar }: { fatias: Fatia[]; total: number; ativo: string | null; aoApontar: (v: string | null) => void }) {
  // Eixo em números inteiros: até 4 marcas, sem repetir valor quando há poucas respostas.
  const maxN = Math.max(1, ...fatias.map((f) => f.n));
  const passo = maxN <= 4 ? 1 : Math.ceil(maxN / 4);
  const marcas = maxN <= 4 ? maxN : 4;
  const teto = passo * marcas;
  const passos = Array.from({ length: marcas + 1 }, (_, i) => (marcas - i) / marcas);
  return (
    <div className="flex gap-3">
      {/* Eixo Y */}
      <div className="flex h-60 flex-col justify-between text-right text-[11px] text-suave tabular-nums">
        {passos.map((s) => (
          <span key={s} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
            {Math.round(teto * s)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative h-60">
          {passos.map((s) => (
            <span key={s} aria-hidden className="absolute inset-x-0 border-t border-dashed border-borda" style={{ bottom: `${s * 100}%` }} />
          ))}
          <ul className="absolute inset-0 flex items-end justify-around gap-2 sm:gap-4" onMouseLeave={() => aoApontar(null)}>
            {fatias.map((f) => {
              const apagada = ativo !== null && ativo !== f.valor;
              return (
                <li
                  key={f.valor}
                  className="group relative flex h-full max-w-24 flex-1 flex-col items-center justify-end"
                  onMouseEnter={() => aoApontar(f.valor)}
                >
                  <span className={cx("mb-1.5 text-sm font-bold tabular-nums transition-opacity", apagada && "opacity-40")}>{f.n}</span>
                  <div
                    className={cx("w-full rounded-t-md transition-all duration-500", apagada && "opacity-35")}
                    style={{
                      height: `${(f.n / teto) * 100}%`,
                      minHeight: f.n ? 4 : 0,
                      background: `linear-gradient(180deg, ${f.cor} 0%, ${f.cor}cc 100%)`,
                    }}
                    title={`${f.rotulo}: ${f.n} (${pct(f.n, total)}%)`}
                  />
                </li>
              );
            })}
          </ul>
        </div>
        <ul className="mt-2 flex justify-around gap-2 border-t border-borda pt-2 sm:gap-4">
          {fatias.map((f) => (
            <li key={f.valor} className="max-w-24 flex-1 text-center">
              <span className={cx("block text-xs leading-tight font-medium", ativo === f.valor ? "text-texto" : "text-suave")}>{f.rotulo}</span>
              <span className="text-[11px] text-suave tabular-nums">{pct(f.n, total)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Rosca com o total no centro (ou a resposta apontada) e legenda clicável ao lado. */
function Rosca({ fatias, total, ativo, aoApontar }: { fatias: Fatia[]; total: number; ativo: string | null; aoApontar: (v: string | null) => void }) {
  const R = 15.9155; // circunferência = 100
  const inicios = fatias.reduce<number[]>((acc, _, i) => [...acc, i === 0 ? 0 : acc[i - 1] + (fatias[i - 1].n / total) * 100], []);
  const foco = fatias.find((f) => f.valor === ativo);
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-10">
      <div className="relative size-52 shrink-0" onMouseLeave={() => aoApontar(null)}>
        <svg viewBox="0 0 42 42" className="size-full -rotate-90" aria-hidden>
          <circle r={R} cx="21" cy="21" fill="none" strokeWidth="6" className="stroke-apagado" />
          {fatias.map((f, i) => {
            const p = (f.n / total) * 100;
            const apagada = ativo !== null && ativo !== f.valor;
            return (
              <circle
                key={f.valor}
                r={R}
                cx="21"
                cy="21"
                fill="none"
                stroke={f.cor}
                strokeWidth={ativo === f.valor ? 7.5 : 6}
                strokeDasharray={`${Math.max(0, p - (fatias.length > 1 ? 0.6 : 0))} ${100 - p + (fatias.length > 1 ? 0.6 : 0)}`}
                strokeDashoffset={-inicios[i]}
                className={cx("cursor-pointer transition-all duration-300", apagada && "opacity-35")}
                onMouseEnter={() => aoApontar(f.valor)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-3xl leading-none font-bold tabular-nums">{foco ? `${pct(foco.n, total)}%` : total}</p>
            <p className="mt-1 max-w-28 text-xs leading-tight text-suave">{foco ? foco.rotulo : total === 1 ? "ficha" : "fichas"}</p>
          </div>
        </div>
      </div>

      <ul className="grid w-full max-w-md min-w-0 flex-1 gap-1.5" onMouseLeave={() => aoApontar(null)}>
        {fatias.map((f) => (
          <li key={f.valor}>
            <button
              type="button"
              onMouseEnter={() => aoApontar(f.valor)}
              onFocus={() => aoApontar(f.valor)}
              onBlur={() => aoApontar(null)}
              className={cx(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition",
                ativo === f.valor ? "bg-apagado" : "hover:bg-apagado/60",
              )}
            >
              <span className="size-3 shrink-0 rounded-[4px]" style={{ background: f.cor }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{f.rotulo}</span>
                {f.detalhe && <span className="block truncate text-xs text-suave">{f.detalhe}</span>}
              </span>
              <span className="text-sm font-semibold tabular-nums">{f.n}</span>
              <span className="w-10 text-right text-xs text-suave tabular-nums">{pct(f.n, total)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
