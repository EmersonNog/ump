"use client";

import { BellRing, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Aviso, Botao } from "@/components/ui";
import { pedirAtualizacaoFichas, type Resultado } from "./actions";

/** Botão da diretoria para abrir uma campanha de atualização (pede confirmação antes de notificar todos). */
export function BotaoCampanha({ ativos }: { ativos: number }) {
  const [confirmar, setConfirmar] = useState(false);
  const [resultado, setResultado] = useState<Resultado>({});
  const [pendente, iniciar] = useTransition();

  if (!confirmar) {
    return (
      <div className="flex flex-col items-end gap-2">
        <Botao
          onClick={() => {
            setResultado({});
            setConfirmar(true);
          }}
        >
          <BellRing className="size-[18px]" aria-hidden /> Pedir atualização
        </Botao>
        {resultado.sucesso && <Aviso tipo="sucesso">{resultado.sucesso}</Aviso>}
        {resultado.erro && <Aviso>{resultado.erro}</Aviso>}
      </div>
    );
  }

  return (
    <div className="flex max-w-md flex-wrap items-center gap-2 rounded-[10px] border border-laranja-200 bg-laranja-50/60 p-3 text-sm dark:border-laranja-900 dark:bg-laranja-950/30">
      <span className="min-w-0 flex-1">
        Notificar {ativos} {ativos === 1 ? "membro" : "membros"} para revisar a ficha? Todos passam a constar como pendentes até salvar.
      </span>
      <Botao
        className="h-9 px-3"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const r = await pedirAtualizacaoFichas();
            setResultado(r);
            setConfirmar(false);
          })
        }
      >
        {pendente && <Loader2 className="size-4 animate-spin" aria-hidden />} Enviar
      </Botao>
      <Botao variante="secundario" className="h-9 px-3" disabled={pendente} onClick={() => setConfirmar(false)}>
        Cancelar
      </Botao>
    </div>
  );
}
