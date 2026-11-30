import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Bloco, Selo, Titulo } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { situacaoPorCobranca, tituloCobranca } from "@/lib/cobrancas";
import { data, moeda } from "@/lib/format";
import { AcoesCobranca } from "./acoes";
import { numeroWhatsApp } from "@/lib/telefone";

export const metadata: Metadata = { title: "Cobrança" };


export default async function PaginaCobranca({ params }: PageProps<"/admin/cobrancas/[id]">) {
  const { id } = await params;
  const { supabase } = await exigirAdmin();

  const [{ data: cobranca }, { data: pagamentos }, { data: membros }] = await Promise.all([
    supabase.from("cobrancas").select("*").eq("id", id).maybeSingle(),
    supabase.from("pagamentos").select("*").eq("cobranca_id", id),
    supabase.from("profiles").select("id, nome, ativo, created_at, telefone").order("nome"),
  ]);
  if (!cobranca) notFound();

  // Ativos (mensalidade: só quem já era membro no mês) + quem já enviou algo.
  const comEnvio = new Set((pagamentos ?? []).map((p) => p.membro_id));
  const linhas = (membros ?? [])
    .filter(
      (m) =>
        comEnvio.has(m.id) ||
        (m.ativo &&
          (cobranca.tipo === "evento" || m.created_at.slice(0, 7) <= (cobranca.competencia ?? "").slice(0, 7))),
    )
    .map((m) => {
      const [item] = situacaoPorCobranca([cobranca], (pagamentos ?? []).filter((p) => p.membro_id === m.id));
      return { membro: m, ...item };
    });

  const ordem = { em_analise: 0, nao_pago: 1, pendente: 2, pago: 3 } as const;
  linhas.sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || a.membro.nome.localeCompare(b.membro.nome));

  const pagos = linhas.filter((l) => l.situacao === "pago");
  const arrecadado = pagos.reduce((s, l) => s + Number(l.pagamento?.valor ?? 0), 0);

  const progresso = linhas.length > 0 ? Math.round((pagos.length / linhas.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl">
      <Titulo
        migalha={
          <>
            Diretoria ›{" "}
            <Link href="/admin/cobrancas" className="underline-offset-4 transition hover:text-texto hover:underline">
              Cobranças
            </Link>{" "}
            › {cobranca.tipo === "evento" ? "Evento" : "Mensalidade"}
            {!cobranca.ativa && " · Encerrada"}
          </>
        }
        subtitulo={cobranca.descricao ? <span className="whitespace-pre-line">{cobranca.descricao}</span> : undefined}
      >
        <span className="break-words">{tituloCobranca(cobranca)}</span>
      </Titulo>

      <div className="space-y-6">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="min-w-0 rounded-[14px] border border-borda bg-superficie px-4 py-4.5 sm:px-5">
            <dt className="text-sm font-medium text-suave">Valor</dt>
            <dd className="mt-1.5 text-xl font-bold tracking-tight break-words tabular-nums sm:text-2xl">{moeda(cobranca.valor)}</dd>
            <dd className="mt-0.5 text-[13px] text-suave tabular-nums">
              {cobranca.vencimento ? `Vence em ${data(cobranca.vencimento)}` : "Sem vencimento"}
            </dd>
          </div>
          <div className="min-w-0 rounded-[14px] border border-borda bg-superficie px-4 py-4.5 sm:px-5">
            <dt className="text-sm font-medium text-suave">Arrecadado</dt>
            <dd className="mt-1.5 text-xl font-bold tracking-tight break-words text-emerald-700 tabular-nums sm:text-2xl dark:text-emerald-400">
              {moeda(arrecadado)}
            </dd>
            <dd className="mt-0.5 text-[13px] text-suave">Pagamentos confirmados</dd>
          </div>
          <div className="col-span-2 rounded-[14px] border border-borda bg-superficie px-5 py-4.5 sm:col-span-1">
            <dt className="text-sm font-medium text-suave">Pagos</dt>
            <dd className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">
              {pagos.length}
              <span className="text-base font-medium text-suave">/{linhas.length}</span>
            </dd>
            <dd
              className="mt-2.5 h-2 overflow-hidden rounded-full bg-apagado"
              role="progressbar"
              aria-label="Pagos sobre elegíveis"
              aria-valuenow={progresso}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${progresso}%` }} />
            </dd>
          </div>
        </dl>

        <Bloco titulo="Situação dos membros" detalhe={linhas.length} className="overflow-hidden" corpo="mt-4 border-t border-borda">
          <ul>
            {linhas.map(({ membro, pagamento, situacao }) => {
              const conteudo = (
                <>
                  <span className="min-w-0 flex-1 truncate font-medium">{membro.nome}</span>
                  {pagamento && situacao !== "pendente" && (
                    <span className="text-sm text-suave tabular-nums">{moeda(pagamento.valor)}</span>
                  )}
                  <Selo situacao={situacao} />
                </>
              );
              return (
                <li key={membro.id} className="border-b border-borda/60 last:border-0">
                  {pagamento ? (
                    <Link
                      href={`/admin/pagamentos/${pagamento.id}`}
                      className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-apagado/50 sm:px-[22px]"
                    >
                      {conteudo}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-5 py-3.5 sm:px-[22px]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{membro.nome}</span>
                        {membro.telefone && (
                          <a
                            href={`https://wa.me/${numeroWhatsApp(membro.telefone)}?text=${encodeURIComponent(
                              `Oi, ${membro.nome.split(" ")[0]}! Aqui é da diretoria da UMP Jóquei. Consta em aberto: ${tituloCobranca(cobranca).toLowerCase()} (${moeda(cobranca.valor)}). Dá para pagar e enviar o comprovante pelo app. Obrigado!`,
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-azul-700 underline-offset-4 hover:underline dark:text-azul-300"
                          >
                            <MessageCircle className="size-3.5" aria-hidden /> Lembrar no WhatsApp
                          </a>
                        )}
                      </span>
                      <Selo situacao={situacao} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Bloco>

        <Bloco titulo="Gerenciar cobrança">
          <AcoesCobranca id={cobranca.id} ativa={cobranca.ativa} />
        </Bloco>
      </div>
    </div>
  );
}
