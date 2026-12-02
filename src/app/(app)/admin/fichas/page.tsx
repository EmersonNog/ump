import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, ChevronDown, ClipboardCheck, ClipboardX, Download } from "lucide-react";
import { Bloco, BotaoLink, Indicador, Titulo, Vazio, cx, segmentos } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { PERGUNTAS, fichaPendente, rotuloDe, valorDe, type Ficha } from "@/lib/ficha";
import { BotaoCampanha } from "./botao-campanha";

export const metadata: Metadata = { title: "Fichas cadastrais" };

const FILTROS = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "pendentes", rotulo: "Pendentes" },
  { valor: "em-dia", rotulo: "Em dia" },
] as const;
type Filtro = (typeof FILTROS)[number]["valor"];
const ehFiltro = (v: unknown): v is Filtro => FILTROS.some((f) => f.valor === v);

const dataCurta = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
const dataLonga = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });

type Estado = "em_dia" | "desatualizada" | "sem_ficha";
const ESTADOS: Record<Estado, { rotulo: string; classe: string }> = {
  em_dia: { rotulo: "Em dia", classe: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200" },
  desatualizada: { rotulo: "Desatualizada", classe: "bg-laranja-50 text-laranja-800 dark:bg-laranja-950/60 dark:text-laranja-200" },
  sem_ficha: { rotulo: "Não preencheu", classe: "bg-apagado text-suave" },
};

/** Fichas cadastrais dos membros: quem está em dia, as respostas e o resumo de cada pergunta. */
export default async function PaginaFichas({ searchParams }: PageProps<"/admin/fichas">) {
  const { filtro: filtroParam } = await searchParams;
  const filtro: Filtro = ehFiltro(filtroParam) ? filtroParam : "todos";
  const { supabase } = await exigirAdmin();

  const [{ data: membros }, { data: fichas }, { data: campanha }] = await Promise.all([
    supabase.from("profiles").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("fichas").select("*"),
    supabase.from("campanhas_ficha").select("criada_em").order("criada_em", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const ultimaCampanha = campanha?.criada_em ?? null;
  const porMembro = new Map((fichas ?? []).map((f) => [f.membro_id, f]));

  const linhas = (membros ?? []).map((m) => {
    const ficha = porMembro.get(m.id) ?? null;
    const estado: Estado = !ficha ? "sem_ficha" : fichaPendente(ficha, ultimaCampanha) ? "desatualizada" : "em_dia";
    return { membro: m, ficha, estado };
  });
  const pendentes = linhas.filter((l) => l.estado !== "em_dia");
  const preenchidas = linhas.filter((l): l is typeof l & { ficha: Ficha } => l.ficha !== null);
  const visiveis = filtro === "todos" ? linhas : filtro === "pendentes" ? pendentes : linhas.filter((l) => l.estado === "em_dia");
  const contagem: Record<Filtro, number> = { todos: linhas.length, pendentes: pendentes.length, "em-dia": linhas.length - pendentes.length };

  return (
    <div>
      <Titulo
        migalha="Diretoria › Fichas cadastrais"
        subtitulo="Dados dos membros (o antigo formulário). Peça uma atualização quando precisar revisar."
        acao={
          <div className="flex flex-wrap items-center gap-2">
            <BotaoLink variante="secundario" href="/admin/fichas/exportar">
              <Download className="size-[18px]" aria-hidden /> Exportar planilha
            </BotaoLink>
            <BotaoCampanha ativos={linhas.length} />
          </div>
        }
      >
        Fichas cadastrais
      </Titulo>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Indicador
          rotulo="Preenchidas"
          valor={`${preenchidas.length} de ${linhas.length}`}
          detalhe="membros ativos"
          Icone={ClipboardCheck}
          cor="bg-azul-50 text-azul-700 dark:bg-azul-950/60 dark:text-azul-300"
        />
        <Indicador
          rotulo="Pendentes"
          valor={pendentes.length}
          detalhe={ultimaCampanha ? "sem ficha ou sem revisar após a campanha" : "ainda não preencheram"}
          Icone={ClipboardX}
          cor="bg-laranja-50 text-laranja-700 dark:bg-laranja-950/60 dark:text-laranja-300"
          classeValor={pendentes.length ? "text-laranja-700 dark:text-laranja-400" : undefined}
        />
        <Indicador
          rotulo="Última campanha"
          valor={ultimaCampanha ? dataLonga.format(new Date(ultimaCampanha)) : "Nenhuma"}
          detalhe={ultimaCampanha ? "pedido de atualização enviado" : "use “Pedir atualização”"}
          Icone={BellRing}
          cor="bg-apagado text-suave"
        />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Bloco
          titulo="Membros"
          detalhe={visiveis.length}
          corpo="pb-2"
          acao={
            <nav aria-label="Filtrar fichas" className={segmentos.grupo}>
              {FILTROS.map((f) => (
                <Link
                  key={f.valor}
                  href={f.valor === "todos" ? "/admin/fichas" : `/admin/fichas?filtro=${f.valor}`}
                  aria-current={filtro === f.valor ? "page" : undefined}
                  className={cx(segmentos.item, filtro === f.valor && segmentos.ativo)}
                >
                  {f.rotulo} <span className="tabular-nums opacity-70">{contagem[f.valor]}</span>
                </Link>
              ))}
            </nav>
          }
        >
          {visiveis.length === 0 ? (
            <div className="px-5 pt-4 pb-4 sm:px-6">
              <Vazio titulo={filtro === "pendentes" ? "Ninguém pendente" : "Nenhum membro aqui"} />
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-borda/60 border-t border-borda/60">
              {visiveis.map(({ membro, ficha, estado }) => (
                <li key={membro.id}>
                  <details className="group px-5 py-3.5 sm:px-6 [&_summary::-webkit-details-marker]:hidden">
                    <summary className={cx("flex items-center gap-3", ficha ? "cursor-pointer" : "list-none")}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{ficha?.nome_completo ?? membro.nome}</span>
                        <span className="block text-[13px] text-suave">
                          {ficha ? `Atualizada em ${dataCurta.format(new Date(ficha.atualizado_em))}` : "Sem ficha"}
                        </span>
                      </span>
                      <span className={cx("rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", ESTADOS[estado].classe)}>
                        {ESTADOS[estado].rotulo}
                      </span>
                      {ficha && <ChevronDown className="size-4 shrink-0 text-suave transition group-open:rotate-180" aria-hidden />}
                    </summary>
                    {ficha && (
                      <dl className="mt-3 grid gap-x-6 gap-y-2.5 rounded-[10px] bg-fundo p-3.5 text-sm sm:grid-cols-2">
                        {PERGUNTAS.map((p) => (
                          <div key={p.campo}>
                            <dt className="text-xs text-suave">{p.titulo}</dt>
                            <dd className="font-medium">{rotuloDe(p.campo, valorDe(ficha, p.campo))}</dd>
                          </div>
                        ))}
                        <div className="sm:col-span-2">
                          <dt className="text-xs text-suave">Outras deficiências ou necessidades</dt>
                          <dd className="font-medium break-words">{ficha.outras_necessidades}</dd>
                        </div>
                      </dl>
                    )}
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Bloco>

        <Bloco titulo="Resumo das respostas" detalhe={`${preenchidas.length} ${preenchidas.length === 1 ? "ficha" : "fichas"}`}>
          {preenchidas.length === 0 ? (
            <Vazio titulo="Nenhuma ficha ainda">O resumo aparece quando os membros começarem a responder.</Vazio>
          ) : (
            <div className="space-y-5">
              {PERGUNTAS.map((p) => {
                const total = preenchidas.length;
                const contas = p.opcoes
                  .map((o) => ({ ...o, n: preenchidas.filter((l) => valorDe(l.ficha, p.campo) === o.valor).length }))
                  .filter((o) => o.n > 0)
                  .sort((a, b) => b.n - a.n);
                return (
                  <div key={p.campo}>
                    <p className="mb-2 text-sm font-semibold">{p.titulo}</p>
                    <ul className="space-y-1.5">
                      {contas.map((o) => (
                        <li key={o.valor} className="text-[13px]">
                          <div className="mb-1 flex justify-between gap-3">
                            <span className="truncate">{o.rotulo}</span>
                            <span className="text-suave tabular-nums">
                              {o.n} · {Math.round((o.n / total) * 100)}%
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-apagado">
                            <div className="h-full rounded-full bg-azul-600 dark:bg-azul-400" style={{ width: `${(o.n / total) * 100}%` }} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </Bloco>
      </div>
    </div>
  );
}
