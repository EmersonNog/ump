"use client";

import { useActionState } from "react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { Aviso, Bloco, Entrada, cx } from "@/components/ui";
import { PERGUNTAS, valorDe, type Ficha } from "@/lib/ficha";
import { salvarFicha } from "./actions";

/** Formulário da ficha cadastral: as mesmas perguntas do Google Forms, já preenchido quando o membro volta. */
export function FormFicha({ ficha, nomeSugerido }: { ficha: Ficha | null; nomeSugerido: string }) {
  const [estado, acao] = useActionState(salvarFicha, {});

  return (
    <form action={acao} className="space-y-5">
      <Bloco titulo="Nome completo">
        <Entrada
          name="nome_completo"
          defaultValue={ficha?.nome_completo ?? nomeSugerido}
          autoComplete="name"
          required
          minLength={3}
          maxLength={120}
          aria-label="Nome completo"
        />
      </Bloco>

      {PERGUNTAS.map((p) => {
        const atual = ficha ? valorDe(ficha, p.campo) : undefined;
        const comDetalhe = p.opcoes.some((o) => o.detalhe);
        return (
          <fieldset key={p.campo} className="min-w-0 rounded-[14px] border border-borda bg-superficie px-5 pt-4.5 pb-5 sm:px-6 sm:pb-6">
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
                    required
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
      })}

      <Bloco titulo="Há deficiências ou necessidades não mencionadas?">
        <p className="-mt-2 mb-3 text-sm text-suave">Se sim, descreva. Se não, escreva “Não”.</p>
        <Entrada
          name="outras_necessidades"
          defaultValue={ficha?.outras_necessidades ?? ""}
          required
          maxLength={500}
          placeholder="Não"
          aria-label="Outras deficiências ou necessidades"
        />
      </Bloco>

      {estado.erro && <Aviso>{estado.erro}</Aviso>}
      {estado.sucesso && <Aviso tipo="sucesso">{estado.sucesso}</Aviso>}
      <div className="flex justify-end">
        <BotaoEnviar className="max-sm:w-full">{ficha ? "Salvar ficha" : "Enviar ficha"}</BotaoEnviar>
      </div>
    </form>
  );
}
