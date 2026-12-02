"use client";

import { useActionState, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { Aviso, Bloco, Entrada, cx } from "@/components/ui";
import { PERGUNTAS, valorDe, type CampoEscolha, type Ficha } from "@/lib/ficha";
import { salvarFicha } from "./actions";

type Pergunta = (typeof PERGUNTAS)[number];

const ETAPAS: { titulo: string; subtitulo: string; campos: CampoEscolha[]; texto?: boolean }[] = [
  {
    titulo: "Dados pessoais",
    subtitulo: "Como a gente te conhece",
    campos: ["faixa_etaria", "genero", "estado_civil"],
  },
  {
    titulo: "Vida e cuidados",
    subtitulo: "Escolaridade, família e necessidades",
    campos: ["tem_filhos", "escolaridade", "deficiencia"],
    texto: true,
  },
];

/** Campo de escolha em cartão clicável (rádio estilizado). */
function PerguntaEscolha({ p, atual, obrigatoria }: { p: Pergunta; atual?: string; obrigatoria: boolean }) {
  const comDetalhe = p.opcoes.some((o) => o.detalhe);
  return (
    <fieldset className="min-w-0 rounded-[14px] border border-borda bg-superficie px-5 pt-4.5 pb-5 sm:px-6 sm:pb-6">
      <legend className="float-left mb-3.5 w-full text-base font-semibold">{p.titulo}</legend>
      <div className={cx("clear-both grid gap-2", comDetalhe ? "sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-4")}>
        {p.opcoes.map((o) => (
          <label
            key={o.valor}
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-borda px-3.5 py-3 transition hover:border-azul-300 has-checked:border-azul-600 has-checked:bg-azul-50/70 has-focus-visible:ring-3 has-focus-visible:ring-laranja-500/30 dark:hover:border-azul-700 dark:has-checked:border-azul-400 dark:has-checked:bg-azul-950/40"
          >
            <input
              type="radio"
              name={p.campo}
              value={o.valor}
              defaultChecked={atual === o.valor}
              required={obrigatoria}
              className="mt-0.5 size-4 shrink-0 accent-azul-600"
            />
            <span className="min-w-0">
              <span className="block text-[15px] leading-snug font-medium">{o.rotulo}</span>
              {o.detalhe && <span className="mt-0.5 block text-[13px] leading-snug text-suave">{o.detalhe}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Formulário da ficha cadastral em duas etapas, com barra de progresso: as mesmas perguntas do Google Forms,
 * já preenchidas quando o membro volta. Avançar só passa se a etapa estiver completa.
 */
export function FormFicha({ ficha, nomeSugerido }: { ficha: Ficha | null; nomeSugerido: string }) {
  const [estado, acao] = useActionState(salvarFicha, {});
  const [etapa, setEtapa] = useState(0);
  const [temOutras, setTemOutras] = useState((ficha?.outras_necessidades ?? "").trim().toLowerCase() !== "não");

  // Ao trocar de etapa, rola pro topo DEPOIS da etapa nova renderizar.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [etapa]);

  function avancar(e: React.FormEvent<HTMLFormElement>) {
    const campos = ETAPAS[etapa].campos;
    const faltando = campos.some((c) => !e.currentTarget.querySelector<HTMLInputElement>(`input[name="${c}"]:checked`));
    if (etapa === 0 && !e.currentTarget.nome_completo.value.trim()) {
      e.currentTarget.nome_completo.reportValidity();
      return;
    }
    if (faltando) {
      e.currentTarget
        .querySelector<HTMLInputElement>(`input[name="${campos[0]}"]`)
        ?.reportValidity();
      return;
    }
    setEtapa(etapa + 1);
  }

  function voltar() {
    setEtapa(etapa - 1);
  }

  return (
    <form
      action={acao}
      className="space-y-5"
      onSubmit={(e) => {
        if (etapa < ETAPAS.length - 1) {
          e.preventDefault();
          avancar(e);
        }
      }}
    >
      {/* Progresso: linha contínua atrás dos círculos, alinhada pelo centro */}
      <ol className="relative flex items-center" aria-label="Etapas do formulário">
        <span aria-hidden className="absolute top-3.5 right-8 left-8 h-0.5 -translate-y-1/2 rounded-full bg-apagado" />
        {ETAPAS.map((et, i) => (
          <li key={et.titulo} className="relative flex flex-1 items-center gap-2.5 last:flex-none">
            <span
              className={cx(
                "relative z-10 grid size-7 shrink-0 place-items-center rounded-full border-2 border-fundo text-[13px] font-bold",
                i < etapa
                  ? "bg-azul-600 text-white"
                  : i === etapa
                    ? "border-laranja-500 bg-laranja-500 text-azul-950"
                    : "bg-apagado text-suave",
              )}
            >
              {i + 1}
            </span>
            <span className={cx("text-sm font-semibold", i === etapa ? "text-texto" : "text-suave")}>{et.titulo}</span>
          </li>
        ))}
      </ol>

      <p className="-mt-3 text-sm text-suave">{ETAPAS[etapa].subtitulo}</p>

      {/* Etapa 1: dados pessoais (fica montada escondida para o nome ir no envio) */}
      <div className={cx(etapa !== 0 && "hidden")} aria-hidden={etapa !== 0}>
        <Bloco titulo="Nome completo">
          <Entrada
            name="nome_completo"
            defaultValue={ficha?.nome_completo ?? nomeSugerido}
            autoComplete="name"
            required={etapa === 0}
            minLength={3}
            maxLength={120}
            aria-label="Nome completo"
            tabIndex={etapa === 0 ? 0 : -1}
          />
        </Bloco>
        {ETAPAS[0].campos.map((campo) => {
          const p = PERGUNTAS.find((x) => x.campo === campo)!;
          return <PerguntaEscolha key={campo} p={p} atual={ficha ? valorDe(ficha, campo) : undefined} obrigatoria={etapa === 0} />;
        })}
      </div>

      {/* Etapa 2: vida e cuidados */}
      <div className={cx(etapa !== 1 && "hidden")} aria-hidden={etapa !== 1}>
        {ETAPAS[1].campos.map((campo) => {
          const p = PERGUNTAS.find((x) => x.campo === campo)!;
          return <PerguntaEscolha key={campo} p={p} atual={ficha ? valorDe(ficha, campo) : undefined} obrigatoria={etapa === 1} />;
        })}
        <Bloco titulo="Há deficiências ou necessidades não mencionadas?">
          <div className="grid grid-cols-2 gap-2">
            {[
              { valor: "sim", rotulo: "Sim" },
              { valor: "nao", rotulo: "Não" },
            ].map((o) => (
              <label
                key={o.valor}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-borda px-3.5 py-3 transition hover:border-azul-300 has-checked:border-azul-600 has-checked:bg-azul-50/70 has-focus-visible:ring-3 has-focus-visible:ring-laranja-500/30 dark:hover:border-azul-700 dark:has-checked:border-azul-400 dark:has-checked:bg-azul-950/40"
              >
                <input
                  type="radio"
                  name="tem_outras"
                  value={o.valor}
                  defaultChecked={(ficha?.outras_necessidades ?? "").toLowerCase() !== "não" ? o.valor === "sim" : o.valor === "nao"}
                  required={etapa === 1}
                  onChange={(e) => setTemOutras(e.currentTarget.value === "sim")}
                  className="size-4 shrink-0 accent-azul-600"
                />
                <span className="text-[15px] font-medium">{o.rotulo}</span>
              </label>
            ))}
          </div>
          {temOutras && (
            <div className="mt-3">
              <Entrada
                name="outras_necessidades"
                defaultValue={ficha?.outras_necessidades ?? ""}
                required={etapa === 1}
                maxLength={500}
                placeholder="Descreva aqui"
                aria-label="Descreva as outras deficiências ou necessidades"
              />
            </div>
          )}
          {!temOutras && <input type="hidden" name="outras_necessidades" value="Não" />}
        </Bloco>
      </div>

      {estado.erro && <Aviso>{estado.erro}</Aviso>}
      {estado.sucesso && <Aviso tipo="sucesso">{estado.sucesso}</Aviso>}

      <div className="flex items-center justify-between gap-3">
        {etapa > 0 ? (
          <button
            type="button"
            onClick={voltar}
            className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-borda px-4 text-sm font-semibold text-suave transition hover:border-azul-300 hover:text-texto max-sm:flex-1 max-sm:justify-center"
          >
            <ArrowLeft className="size-4" aria-hidden /> Voltar
          </button>
        ) : (
          <span />
        )}
        {etapa < ETAPAS.length - 1 ? (
          <button
            type="submit"
            className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-laranja-500 px-5 text-sm font-bold text-azul-950 transition hover:bg-laranja-400 max-sm:flex-1 max-sm:justify-center"
          >
            Continuar <ArrowRight className="size-4" aria-hidden />
          </button>
        ) : (
          <BotaoEnviar className="max-sm:flex-1">{ficha ? "Salvar ficha" : "Enviar ficha"}</BotaoEnviar>
        )}
      </div>
    </form>
  );
}
