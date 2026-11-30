import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ChevronRight, Clock, WalletCards } from "lucide-react";
import { Aviso, Bloco, Selo, Titulo, Vazio, cx, segmentos, Indicador } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { tituloCobranca } from "@/lib/cobrancas";
import { data, dataHoraCurta, hojeISO, moeda, primeiroDiaDoMes } from "@/lib/format";

export const metadata: Metadata = { title: "Comprovantes" };

const FILTROS = [
  { valor: "em_analise", rotulo: "Em análise" },
  { valor: "pago", rotulo: "Pagos" },
  { valor: "nao_pago", rotulo: "Não pagos" },
  { valor: "todos", rotulo: "Todos" },
] as const;

type Filtro = (typeof FILTROS)[number]["valor"];
const ehFiltro = (valor: unknown): valor is Filtro => FILTROS.some((f) => f.valor === valor);

export default async function PaginaAdmin({ searchParams }: PageProps<"/admin">) {
  const { status, feito } = await searchParams;
  const filtro: Filtro = ehFiltro(status) ? status : "em_analise";
  const { supabase } = await exigirAdmin();

  let consulta = supabase
    .from("pagamentos")
    .select("id, valor, data_pagamento, status, created_at, membro:profiles!pagamentos_membro_id_fkey(nome), cobranca:cobrancas(tipo, titulo, competencia, valor)")
    .order("created_at", { ascending: filtro === "em_analise" })
    .limit(200);
  if (filtro !== "todos") consulta = consulta.eq("status", filtro);

  const inicioMes = primeiroDiaDoMes(hojeISO());
  const [{ data: pagamentos }, { count: emAnalise }, { data: pagosMes }] = await Promise.all([
    consulta,
    supabase.from("pagamentos").select("id", { count: "exact", head: true }).eq("status", "em_analise"),
    supabase.from("pagamentos").select("valor").eq("status", "pago").gte("data_pagamento", inicioMes),
  ]);
  const recebidoMes = (pagosMes ?? []).reduce((s, p) => s + Number(p.valor), 0);

  return (
    <div>
      <Titulo migalha="Diretoria › Comprovantes" subtitulo="Confira os comprovantes enviados pelos membros.">
        Comprovantes
      </Titulo>
      <div className="space-y-6">
        {(feito === "pago" || feito === "nao_pago") && (
          <Aviso tipo="sucesso">
            {feito === "pago" ? "Pagamento confirmado." : "Marcado como não pago."} Não há mais comprovantes em análise.
          </Aviso>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Indicador
            rotulo="Aguardando conferência"
            valor={String(emAnalise ?? 0)}
            detalhe={emAnalise ? "Comprovantes em análise" : "Nada pendente"}
            Icone={Clock}
            cor="bg-laranja-50 text-laranja-800 dark:bg-laranja-950/50 dark:text-laranja-300"
          />
          <Indicador
            rotulo="Confirmado este mês"
            valor={moeda(recebidoMes)}
            detalhe="Pagamentos confirmados no mês"
            Icone={WalletCards}
            cor="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
          />
        </div>

        <nav aria-label="Filtrar por situação">
          <ul className={segmentos.grupo}>
            {FILTROS.map((f) => (
              <li key={f.valor}>
                <Link
                  href={f.valor === "em_analise" ? "/admin" : `/admin?status=${f.valor}`}
                  aria-current={filtro === f.valor ? "page" : undefined}
                  className={cx(segmentos.item, filtro === f.valor && segmentos.ativo)}
                >
                  {f.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <Bloco
          titulo="Comprovantes"
          detalhe={
            pagamentos?.length
              ? `${pagamentos.length} ${pagamentos.length === 1 ? "comprovante" : "comprovantes"}`
              : undefined
          }
          corpo="pt-4"
        >
          {!pagamentos?.length ? (
            <div className="px-5 pb-5 sm:px-6">
              {filtro === "em_analise" ? (
                <Vazio titulo="Tudo conferido!">Nenhum comprovante aguardando análise.</Vazio>
              ) : (
                <Vazio titulo="Nada por aqui">Nenhum comprovante nesta situação. Escolha outro filtro.</Vazio>
              )}
            </div>
          ) : (
            <>
              <table className="hidden w-full text-sm md:table">
                <thead>
                  <tr className="border-y border-borda bg-fundo/60 text-left text-xs font-semibold text-suave">
                    <th scope="col" className="py-2.5 pr-3 pl-[22px] font-semibold">Membro</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Cobrança</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Pago em</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Enviado</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Valor</th>
                    <th scope="col" className="py-2.5 pr-[22px] pl-3 font-semibold">Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {pagamentos.map((p) => {
                    const divergente = p.cobranca && Number(p.valor) !== Number(p.cobranca.valor);
                    const href = `/admin/pagamentos/${p.id}`;
                    return (
                      <tr key={p.id} className="border-b border-borda/60 transition last:border-0 hover:bg-apagado/50">
                        <td className="py-3 pr-3 pl-[22px]">
                          <Link href={href} className="flex items-center gap-3 font-medium hover:underline">
                            <Inicial nome={p.membro?.nome} />
                            <span className="truncate">{p.membro?.nome ?? "Membro removido"}</span>
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-suave">{p.cobranca ? tituloCobranca(p.cobranca) : "—"}</td>
                        <td className="px-3 py-3 text-suave tabular-nums">{data(p.data_pagamento)}</td>
                        <td className="px-3 py-3 text-suave tabular-nums">{dataHoraCurta(p.created_at)}</td>
                        <td className="px-3 py-3 text-right">
                          <Valor valor={p.valor} divergente={!!divergente} />
                        </td>
                        <td className="py-3 pr-[22px] pl-3">
                          <Selo situacao={p.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <ul className="border-t border-borda md:hidden">
                {pagamentos.map((p) => {
                  const divergente = p.cobranca && Number(p.valor) !== Number(p.cobranca.valor);
                  return (
                    <li key={p.id} className="border-b border-borda/60 last:border-0">
                      <Link
                        href={`/admin/pagamentos/${p.id}`}
                        className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-apagado/50"
                      >
                        <Inicial nome={p.membro?.nome} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{p.membro?.nome ?? "Membro removido"}</p>
                          <p className="truncate text-sm text-suave">{p.cobranca ? tituloCobranca(p.cobranca) : "—"}</p>
                          <p className="truncate text-xs text-suave">
                            Pago {data(p.data_pagamento)} · enviado {dataHoraCurta(p.created_at)}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <Valor valor={p.valor} divergente={!!divergente} />
                          <Selo situacao={p.status} />
                        </div>
                        <ChevronRight className="-mr-1 size-4 shrink-0 text-suave" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Bloco>
      </div>
    </div>
  );
}

function Inicial({ nome }: { nome?: string | null }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full bg-azul-50 text-sm font-semibold text-azul-700 dark:bg-azul-950/60 dark:text-azul-200"
    >
      {(nome ?? "?").charAt(0).toUpperCase()}
    </span>
  );
}

function Valor({ valor, divergente }: { valor: number | string; divergente: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 font-semibold whitespace-nowrap tabular-nums",
        divergente && "text-amber-700 dark:text-amber-300",
      )}
      title={divergente ? "Valor diferente do cobrado" : undefined}
    >
      {divergente && <AlertTriangle className="size-3.5" aria-hidden />}
      {moeda(valor)}
      {divergente && <span className="sr-only"> (valor diferente do cobrado)</span>}
    </span>
  );
}
