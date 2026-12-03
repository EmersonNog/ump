"use client";

import { Check, Loader2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { useConfirmar } from "@/components/confirmar";
import { Aviso, Botao } from "@/components/ui";
import { aprovarCadastro, recusarCadastro, type Resultado } from "../actions";

/** Aprovar (libera o acesso) ou recusar (apaga a conta, com confirmação). */
export function AcoesAprovacao({ id, nome }: { id: string; nome: string }) {
  const [pendente, iniciar] = useTransition();
  const [acao, setAcao] = useState<"aprovar" | "recusar" | null>(null);
  const [resultado, setResultado] = useState<Resultado>({});
  const [confirmar, janela] = useConfirmar();

  const executar = async (tipo: "aprovar" | "recusar") => {
    const sim = await confirmar(
      tipo === "aprovar"
        ? {
            titulo: `Aprovar o cadastro de ${nome}?`,
            mensagem: "A pessoa passa a acessar o app como membro, e as mensalidades contam a partir do mês do cadastro.",
            confirmar: "Aprovar",
          }
        : {
            titulo: `Recusar o cadastro de ${nome}?`,
            mensagem: "A conta será apagada e a pessoa não terá acesso ao app. Se for alguém da UMP, ela pode se cadastrar de novo.",
            confirmar: "Recusar e apagar",
            perigo: true,
          },
    );
    if (!sim) return;
    setAcao(tipo);
    iniciar(async () => setResultado(await (tipo === "aprovar" ? aprovarCadastro(id) : recusarCadastro(id))));
  };

  if (resultado.erro) return <Aviso>{resultado.erro}</Aviso>;

  return (
    <div className="flex gap-2 max-sm:w-full">
      {janela}
      <Botao variante="secundario" className="h-10 px-3.5 text-red-700 max-sm:flex-1 dark:text-red-400" disabled={pendente} onClick={() => executar("recusar")}>
        {pendente && acao === "recusar" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <X className="size-4" aria-hidden />} Recusar
      </Botao>
      <Botao className="h-10 px-3.5 max-sm:flex-1" disabled={pendente} onClick={() => executar("aprovar")}>
        {pendente && acao === "aprovar" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} Aprovar
      </Botao>
    </div>
  );
}
