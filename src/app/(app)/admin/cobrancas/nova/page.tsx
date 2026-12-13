import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronRight, Tent } from "lucide-react";
import { Bloco, Titulo } from "@/components/ui";
import { hojeISO } from "@/lib/format";
import { FormEvento, FormMensalidades } from "../formularios";

export const metadata: Metadata = { title: "Nova cobrança" };

const OPCOES = [
  {
    tipo: "mensalidade",
    icone: CalendarDays,
    titulo: "Mensalidades",
    descricao: "Cria as mensalidades do ano a partir do mês escolhido, com o mesmo valor e dia de vencimento.",
  },
  {
    tipo: "evento",
    icone: Tent,
    titulo: "Evento",
    descricao: "Acampamento, retiro, congresso… Uma cobrança só, com nome, valor e vencimento.",
  },
] as const;

type Tipo = (typeof OPCOES)[number]["tipo"];
const ehTipo = (valor: unknown): valor is Tipo => OPCOES.some((o) => o.tipo === valor);

export default async function PaginaNovaCobranca({ searchParams }: PageProps<"/admin/cobrancas/nova">) {
  const { tipo: tipoParam } = await searchParams;
  const tipo = ehTipo(tipoParam) ? tipoParam : null;

  if (!tipo) {
    return (
      <div className="mx-auto max-w-3xl">
        <Titulo
          migalha={
            <>
              Diretoria ›{" "}
              <Link href="/admin/cobrancas" className="underline-offset-4 transition hover:text-texto hover:underline">
                Cobranças
              </Link>{" "}
              › Nova
            </>
          }
          subtitulo="Escolha o que você vai cadastrar."
        >
          Nova cobrança
        </Titulo>
        <ul className="grid gap-4 sm:grid-cols-2">
          {OPCOES.map(({ tipo, icone: Icone, titulo, descricao }) => (
            <li key={tipo}>
              <Link
                href={`/admin/cobrancas/nova?tipo=${tipo}`}
                className="group flex h-full items-start gap-4 rounded-[14px] border border-borda bg-superficie px-5.5 py-5 transition hover:border-laranja-400 hover:bg-laranja-50/40 focus-visible:outline-2 focus-visible:outline-laranja-500 dark:hover:border-laranja-700 dark:hover:bg-laranja-950/20"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-laranja-50 text-laranja-800 dark:bg-laranja-950/50 dark:text-laranja-300">
                  <Icone className="size-[18px]" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold">{titulo}</span>
                  <span className="mt-1 block text-sm text-suave text-pretty">{descricao}</span>
                </span>
                <ChevronRight
                  className="mt-0.5 size-[18px] shrink-0 text-suave transition group-hover:translate-x-0.5 group-hover:text-texto"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const opcao = OPCOES.find((o) => o.tipo === tipo)!;
  return (
    <div className="mx-auto max-w-xl">
      <Titulo
        migalha={
          <>
            Diretoria ›{" "}
            <Link href="/admin/cobrancas" className="underline-offset-4 transition hover:text-texto hover:underline">
              Cobranças
            </Link>{" "}
            ›{" "}
            <Link href="/admin/cobrancas/nova" className="underline-offset-4 transition hover:text-texto hover:underline">
              Nova
            </Link>{" "}
            › {opcao.titulo}
          </>
        }
        subtitulo={opcao.descricao}
      >
        {tipo === "evento" ? "Novo evento" : "Gerar mensalidades do ano"}
      </Titulo>
      <Bloco
        titulo={tipo === "evento" ? "Dados do evento" : "Dados das mensalidades"}
        acao={
          <Link href="/admin/cobrancas/nova" className="text-sm font-medium text-azul-700 underline-offset-4 hover:underline dark:text-azul-300">
            Trocar tipo
          </Link>
        }
      >
        {tipo === "evento" ? (
          <FormEvento />
        ) : (
          <FormMensalidades anoAtual={Number(hojeISO().slice(0, 4))} mesAtual={Number(hojeISO().slice(5, 7))} />
        )}
      </Bloco>
    </div>
  );
}
