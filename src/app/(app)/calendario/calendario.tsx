"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { Bloco, cx } from "@/components/ui";
import { CartaoEvento, FormEvento, type EventoAgenda } from "./evento";

export type { EventoAgenda };

const DIAS_SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const NOMES_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const nomeMes = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const nomeMesAno = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const diaLongo = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** Hoje no fuso de Brasília, "YYYY-MM-DD". */
function hojeSP() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/** "YYYY-MM" deslocado `n` meses. */
function somarMes(mes: string, n: number) {
  return new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1)).toISOString().slice(0, 7);
}

const dataUTC = (iso: string) => new Date(`${iso}T00:00:00Z`);
const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

type Formulario = { data: string; evento?: EventoAgenda } | null;

/**
 * Agenda da UMP. Abre no mês atual (ou no dia vindo de uma notificação) e, se o mês virar com a tela
 * aberta ou o app voltar do segundo plano em outro mês, passa sozinho para o mês novo. A pessoa navega
 * livremente pelas setas, deslizando o dedo ou pelas setas do teclado. Tocar num dia mostra a programação
 * e os botões "Vou" / "Não vou"; a diretoria também adiciona e edita eventos ali.
 */
export function Calendario({
  eventos,
  hojeInicial,
  dataInicial,
  admin,
}: {
  eventos: EventoAgenda[];
  hojeInicial: string;
  dataInicial: string | null;
  admin: boolean;
}) {
  const router = useRouter();
  const [hoje, setHoje] = useState(hojeInicial);
  const [mes, setMes] = useState((dataInicial ?? hojeInicial).slice(0, 7));
  const [dia, setDia] = useState<string>(dataInicial ?? hojeInicial);
  const [direcao, setDirecao] = useState<1 | -1 | 0>(0);
  const [formulario, setFormulario] = useState<Formulario>(null);
  const hojeRef = useRef(hojeInicial);
  const mesRef = useRef(mes);
  const diaRef = useRef(dia);
  const toqueX = useRef<number | null>(null);
  const fecharFormulario = useCallback(() => setFormulario(null), []);

  useEffect(() => {
    mesRef.current = mes;
    diaRef.current = dia;
  }, [mes, dia]);

  // Acompanha a virada do dia/mês: a cada 30 s e sempre que o app volta a ficar visível.
  useEffect(() => {
    function conferir() {
      const novo = hojeSP();
      const antigo = hojeRef.current;
      if (novo === antigo) return;
      hojeRef.current = novo;
      setHoje(novo);
      // Quem estava olhando o mês que acabou vai para o mês novo; quem navegou para outro mês fica onde está.
      if (novo.slice(0, 7) !== antigo.slice(0, 7)) {
        if (mesRef.current === antigo.slice(0, 7)) {
          setDirecao(1);
          setMes(novo.slice(0, 7));
          setDia(novo);
        }
      } else if (diaRef.current === antigo) {
        setDia(novo);
      }
      router.refresh();
    }
    conferir();
    const intervalo = setInterval(conferir, 30_000);
    const aoVoltar = () => document.visibilityState === "visible" && conferir();
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", conferir);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", conferir);
    };
  }, [router]);

  function irPara(novoMes: string) {
    if (novoMes === mes) return;
    setDirecao(novoMes > mes ? 1 : -1);
    setMes(novoMes);
    // No mês atual, seleciona hoje; nos outros, o dia 1.
    setDia(novoMes === hoje.slice(0, 7) ? hoje : `${novoMes}-01`);
    setFormulario(null);
  }

  function aoSoltar(evento: TouchEvent) {
    if (toqueX.current === null) return;
    const dx = evento.changedTouches[0].clientX - toqueX.current;
    toqueX.current = null;
    if (Math.abs(dx) > 50) irPara(somarMes(mes, dx < 0 ? 1 : -1));
  }

  const [ano, numMes] = [Number(mes.slice(0, 4)), Number(mes.slice(5, 7))];
  const primeiroDiaSemana = new Date(Date.UTC(ano, numMes - 1, 1)).getUTCDay();
  const diasNoMes = new Date(Date.UTC(ano, numMes, 0)).getUTCDate();
  const nomeDoMes = nomeMes.format(dataUTC(`${mes}-01`));

  const porDia = new Map<string, EventoAgenda[]>();
  for (const e of eventos) porDia.set(e.data, [...(porDia.get(e.data) ?? []), e]);
  const doDia = porDia.get(dia) ?? [];
  const proximos = eventos.filter((e) => e.data > dia && e.data >= hoje).slice(0, 3);

  const botaoPequeno =
    "inline-flex h-8 items-center justify-center rounded-lg border border-borda bg-superficie text-sm font-semibold text-texto transition hover:bg-apagado";

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
      <div
        aria-label="Calendário"
        role="region"
        className="md:sticky md:top-24"
        onTouchStart={(e) => (toqueX.current = e.touches[0].clientX)}
        onTouchEnd={aoSoltar}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") irPara(somarMes(mes, -1));
          if (e.key === "ArrowRight") irPara(somarMes(mes, 1));
        }}
      >
        <Bloco
          titulo={<span aria-live="polite">{capitalizar(nomeMesAno.format(dataUTC(`${mes}-01`)))}</span>}
          acao={
            <div className="flex items-center gap-1.5">
              {mes !== hoje.slice(0, 7) && (
                <button type="button" onClick={() => irPara(hoje.slice(0, 7))} className={cx(botaoPequeno, "px-3")}>
                  Hoje
                </button>
              )}
              <button type="button" onClick={() => irPara(somarMes(mes, -1))} aria-label="Mês anterior" className={cx(botaoPequeno, "w-8")}>
                <ChevronLeft className="size-4" aria-hidden />
              </button>
              <button type="button" onClick={() => irPara(somarMes(mes, 1))} aria-label="Próximo mês" className={cx(botaoPequeno, "w-8")}>
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          }
        >
          <div
            key={mes}
            className={cx(direcao === 1 && "animate-mes-proximo", direcao === -1 && "animate-mes-anterior", "motion-reduce:animate-none")}
          >
            <div className="grid grid-cols-7 text-center text-xs font-semibold text-suave" aria-hidden>
              {DIAS_SEMANA.map((d, i) => (
                <span key={i} className="pb-2">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: primeiroDiaSemana }, (_, i) => (
                <span key={`vazio-${i}`} />
              ))}
              {Array.from({ length: diasNoMes }, (_, i) => {
                const iso = `${mes}-${String(i + 1).padStart(2, "0")}`;
                const daquele = porDia.get(iso) ?? [];
                const ehHoje = iso === hoje;
                const selecionado = iso === dia;
                const passou = iso < hoje;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      setDia(iso);
                      setFormulario(null);
                    }}
                    aria-pressed={selecionado}
                    aria-label={`${i + 1} de ${nomeDoMes}, ${NOMES_SEMANA[(primeiroDiaSemana + i) % 7]}${ehHoje ? ", hoje" : ""}${
                      daquele.length ? `, ${daquele.length} ${daquele.length === 1 ? "evento" : "eventos"}` : ""
                    }`}
                    className={cx(
                      "relative flex aspect-square flex-col items-center justify-center gap-1 rounded-[10px] text-sm tabular-nums transition",
                      selecionado
                        ? "bg-azul-600 font-semibold text-white dark:bg-azul-500"
                        : ehHoje
                          ? "bg-laranja-500 font-bold text-azul-950"
                          : daquele.length
                            ? "bg-laranja-50 font-semibold text-laranja-800 hover:bg-laranja-100 dark:bg-laranja-950/50 dark:text-laranja-200"
                            : cx("hover:bg-apagado", passou ? "text-suave" : "text-texto"),
                    )}
                  >
                    {i + 1}
                    <span className="flex h-1.5 gap-0.5" aria-hidden>
                      {daquele.slice(0, 3).map((e) => (
                        <span
                          key={e.id}
                          className={cx(
                            "size-1.5 rounded-full",
                            selecionado || ehHoje ? "bg-current" : e.minhaResposta === true ? "bg-emerald-600" : "bg-laranja-500",
                          )}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-suave">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-laranja-500" aria-hidden /> Tem evento
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-600" aria-hidden /> Você confirmou
            </span>
          </div>
        </Bloco>
      </div>

      <div className="space-y-6">
        <div aria-live="polite">
          <Bloco
            titulo={capitalizar(diaLongo.format(dataUTC(dia)))}
            acao={
              <div className="flex items-center gap-2">
                <span
                  className={cx(
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
                    doDia.length
                      ? "bg-laranja-50 text-laranja-800 dark:bg-laranja-950/50 dark:text-laranja-200"
                      : "bg-apagado text-suave",
                  )}
                >
                  {doDia.length ? `${doDia.length} ${doDia.length === 1 ? "evento" : "eventos"}` : "Sem eventos"}
                </span>
                {admin && !formulario && (
                  <button
                    type="button"
                    onClick={() => setFormulario({ data: dia })}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-laranja-500 px-3 text-sm font-semibold text-azul-950 transition hover:bg-laranja-400"
                  >
                    <Plus className="size-4" aria-hidden /> Evento
                  </button>
                )}
              </div>
            }
            corpo="space-y-3 px-5 pt-4 pb-5 sm:px-6 sm:pb-6"
          >
            {formulario && (
              <FormEvento
                key={formulario.evento?.id ?? formulario.data}
                data={formulario.data}
                evento={formulario.evento}
                aoFechar={fecharFormulario}
              />
            )}

            {doDia.length === 0 ? (
              <p className="py-6 text-center text-sm text-suave">
                Nenhum evento neste dia.
                {admin && !formulario && " Toque em “Evento” para adicionar."}
              </p>
            ) : (
              doDia.map((e) => (
                <CartaoEvento
                  key={e.id}
                  evento={e}
                  hoje={hoje}
                  admin={admin}
                  aoEditar={() => setFormulario({ data: e.data, evento: e })}
                />
              ))
            )}
          </Bloco>
        </div>

        {proximos.length > 0 && (
          <Bloco titulo="Próximos eventos" corpo="pt-3" className="overflow-hidden">
            <ul className="border-t border-borda">
              {proximos.map((e) => (
                <li key={e.id} className="border-b border-borda/60 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (e.data.slice(0, 7) !== mes) {
                        setDirecao(e.data.slice(0, 7) > mes ? 1 : -1);
                        setMes(e.data.slice(0, 7));
                      }
                      setDia(e.data);
                      setFormulario(null);
                    }}
                    className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-apagado sm:px-[22px]"
                  >
                    <span className="w-12 shrink-0 text-sm font-semibold text-laranja-700 tabular-nums dark:text-laranja-300">
                      {e.data.slice(8)}/{e.data.slice(5, 7)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{e.titulo}</span>
                    {e.minhaResposta !== null && (
                      <span
                        className={cx(
                          "shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold",
                          e.minhaResposta
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                            : "bg-apagado text-suave",
                        )}
                      >
                        {e.minhaResposta ? "Vou" : "Não vou"}
                      </span>
                    )}
                    <ChevronRight className="size-4 shrink-0 text-suave" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </Bloco>
        )}
      </div>
    </div>
  );
}
