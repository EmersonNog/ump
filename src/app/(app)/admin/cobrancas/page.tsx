import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { EtiquetaData } from "@/components/etiqueta-data";
import { Bloco, BotaoLink, Titulo, cx } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { type Cobranca, valeParaMembro } from "@/lib/cobrancas";
import { competencia, data, diaEmSP, hojeISO, moeda } from "@/lib/format";

export const metadata: Metadata = { title: "Cobranças" };

export default async function PaginaCobrancas() {
  const { supabase } = await exigirAdmin();

  const [{ data: cobrancas }, { data: pagamentos }, { data: membros }] = await Promise.all([
    supabase
      .from("cobrancas")
      .select("*")
      .order("ativa", { ascending: false })
      .order("competencia", { ascending: false, nullsFirst: true })
      .order("created_at", { ascending: false }),
    supabase.from("pagamentos").select("cobranca_id, status").neq("status", "nao_pago"),
    supabase.from("profiles").select("created_at").eq("ativo", true),
  ]);

  const contagem = new Map<string, { pagos: number; analise: number }>();
  for (const p of pagamentos ?? []) {
    const c = contagem.get(p.cobranca_id) ?? { pagos: 0, analise: 0 };
    if (p.status === "pago") c.pagos++;
    else c.analise++;
    contagem.set(p.cobranca_id, c);
  }

  const eventos = (cobrancas ?? []).filter((c) => c.tipo === "evento");
  const mensalidades = (cobrancas ?? []).filter((c) => c.tipo === "mensalidade");
  const anoAtual = Number(hojeISO().slice(0, 4));

  // Mensalidades agrupadas por ano de competência (mais recente primeiro), mantendo a ordem da consulta.
  const porAno = new Map<string, Cobranca[]>();
  for (const c of mensalidades) {
    const ano = (c.competencia ?? "").slice(0, 4) || "Sem ano";
    porAno.set(ano, [...(porAno.get(ano) ?? []), c]);
  }
  const anos = [...porAno.keys()].sort((a, b) => b.localeCompare(a));

  // Quantos membros ativos devem a cobrança (mesma regra da tela do membro e do detalhe).
  const entradas = (membros ?? []).map((m) => diaEmSP(m.created_at));
  const elegiveisDe = (c: Cobranca) => entradas.filter((entrada) => valeParaMembro(c, entrada)).length;

  const linha = (c: Cobranca) => {
    const { pagos, analise } = contagem.get(c.id) ?? { pagos: 0, analise: 0 };
    const total = Math.max(elegiveisDe(c), pagos);
    const progresso = total > 0 ? Math.round((pagos / total) * 100) : 0;
    return (
      <li key={c.id} className="border-b border-borda/60 last:border-0">
        <Link
          href={`/admin/cobrancas/${c.id}`}
          className={cx(
            "flex items-center gap-4 px-5 py-3.5 transition hover:bg-apagado/50 sm:px-[22px]",
            !c.ativa && "opacity-60",
          )}
        >
          <EtiquetaData cobranca={c} />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 leading-snug font-medium">
              {c.tipo === "mensalidade" && c.competencia ? competencia(c.competencia) : c.titulo}
            </p>
            <p className="truncate text-sm text-suave">
              <span className="tabular-nums">{moeda(c.valor)}</span>
              {c.vencimento && ` · vence ${data(c.vencimento)}`}
              {!c.ativa && " · Encerrada"}
            </p>
          </div>
          <div className="w-24 shrink-0 text-right sm:w-36">
            <p className="text-sm whitespace-nowrap tabular-nums">
              <span className="font-semibold">{pagos}</span>/{total} <span className="text-suave">pagos</span>
            </p>
            <div
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-apagado"
              role="progressbar"
              aria-label="Pagos sobre elegíveis"
              aria-valuenow={progresso}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${progresso}%` }} />
            </div>
            {analise > 0 && (
              <p className="mt-1 text-xs whitespace-nowrap text-laranja-800 tabular-nums dark:text-laranja-300">
                {analise} em análise
              </p>
            )}
          </div>
          <ChevronRight className="-mr-1 size-4 shrink-0 text-suave" aria-hidden />
        </Link>
      </li>
    );
  };

  return (
    <div>
      <Titulo
        migalha="Diretoria › Cobranças"
        subtitulo="Eventos e mensalidades, com quantos já pagaram."
        acao={
          <BotaoLink href="/admin/cobrancas/nova">
            <Plus className="size-4" aria-hidden /> Nova cobrança
          </BotaoLink>
        }
      >
        Cobranças
      </Titulo>

      <div className="min-w-0 space-y-6">
        <Bloco titulo="Eventos" detalhe={eventos.length || undefined} className="overflow-hidden" corpo={eventos.length ? "mt-4 border-t border-borda" : undefined}>
          {eventos.length ? (
            <ul>{eventos.map(linha)}</ul>
          ) : (
            <p className="text-sm text-suave">Nenhum evento cadastrado.</p>
          )}
        </Bloco>

        {anos.length ? (
          [...porAno]
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([ano, lista]) => {
              // Meses antes de qualquer cadastro não têm a quem cobrar: ficam recolhidos para não poluir a lista.
              const semMembros = lista.filter((c) => elegiveisDe(c) === 0 && !contagem.has(c.id));
              const comMembros = lista.filter((c) => !semMembros.includes(c));
              return (
                <Bloco key={ano} titulo={`Mensalidades ${ano}`} detalhe={lista.length} className="overflow-hidden" corpo="mt-4 border-t border-borda">
                  <ul>{comMembros.map(linha)}</ul>
                  {semMembros.length > 0 && (
                    <details className="group border-t border-borda">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-sm text-suave transition hover:bg-apagado/50 hover:text-texto sm:px-[22px] [&::-webkit-details-marker]:hidden">
                        {semMembros.length} {semMembros.length === 1 ? "mês" : "meses"} sem membros cadastrados na época
                        <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" aria-hidden />
                      </summary>
                      <ul className="border-t border-borda/60">{semMembros.map(linha)}</ul>
                    </details>
                  )}
                </Bloco>
              );
            })
        ) : (
          <Bloco titulo={`Mensalidades ${anoAtual}`}>
            <p className="text-sm text-suave">Nenhuma mensalidade ainda. Use “Nova cobrança” e escolha Mensalidades.</p>
          </Bloco>
        )}
      </div>
    </div>
  );
}
