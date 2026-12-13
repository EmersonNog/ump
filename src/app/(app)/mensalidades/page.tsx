import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronRight, History } from "lucide-react";
import { AvisoAuto } from "@/components/aviso-auto";
import { EtiquetaData } from "@/components/etiqueta-data";
import { Bloco, BotaoLink, Logo, Titulo, cx } from "@/components/ui";
import { exigirSessao } from "@/lib/auth";
import { itensDoMembro, prazo, tituloCobranca, type Cobranca, type ItemCobranca } from "@/lib/cobrancas";
import { diaEmSP, hojeISO, moeda, primeiroDiaDoMes } from "@/lib/format";

export const metadata: Metadata = { title: "Mensalidades" };

const mesCurto = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const mesLongo = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const ROTULO_SITUACAO = { pago: "pago", em_analise: "em análise", pendente: "em aberto", nao_pago: "não pago" } as const;

export default async function PaginaMensalidades({ searchParams }: PageProps<"/mensalidades">) {
  const { enviado } = await searchParams;
  const { supabase, perfil } = await exigirSessao();
  const hoje = hojeISO();

  const [{ data: cobrancas }, { data: pagamentos }] = await Promise.all([
    supabase
      .from("cobrancas")
      .select("*")
      .eq("ativa", true)
      .order("competencia", { ascending: true, nullsFirst: false })
      .order("vencimento", { ascending: true, nullsFirst: false }),
    supabase.from("pagamentos").select("*").eq("membro_id", perfil.id),
  ]);

  const mesAtual = primeiroDiaDoMes(hoje);
  const mesEntrada = primeiroDiaDoMes(diaEmSP(perfil.created_at));

  // Mensalidades contam a partir do mês em que o membro entrou; eventos, só os que não tinham passado.
  const itens = itensDoMembro(cobrancas ?? [], pagamentos ?? [], perfil.created_at);
  const vigente = (c: Cobranca) => c.tipo === "evento" || (c.competencia ?? "") <= mesAtual;
  const aberta = (i: ItemCobranca) => i.situacao === "pendente" || i.situacao === "nao_pago";
  const aPagar = itens.filter((i) => vigente(i.cobranca) && aberta(i));
  const emAnalise = itens.filter((i) => i.situacao === "em_analise");
  const futuras = itens.filter((i) => !vigente(i.cobranca) && aberta(i));
  const totalAberto = aPagar.reduce((soma, i) => soma + Number(i.cobranca.valor), 0);

  // A mais urgente: menor vencimento (sem vencimento vai para o fim).
  const prioridade = [...aPagar].sort((a, b) =>
    (a.cobranca.vencimento ?? "9999").localeCompare(b.cobranca.vencimento ?? "9999"),
  )[0];
  const prazoPrioridade = prioridade ? prazo(prioridade.cobranca.vencimento, hoje, true) : null;

  // Linha do ano: situação de cada mês.
  const ano = hoje.slice(0, 4);
  const porMes = new Map(
    itens.flatMap((i) =>
      i.cobranca.tipo === "mensalidade" && i.cobranca.competencia?.startsWith(ano)
        ? [[Number(i.cobranca.competencia.slice(5, 7)), i.situacao] as const]
        : [],
    ),
  );
  const pagasAno = [...porMes.values()].filter((s) => s === "pago").length;
  const entrouEsteAno = mesEntrada.startsWith(ano) && mesEntrada > `${ano}-01-01`;

  const temLateral = emAnalise.length > 0 || futuras.length > 0;

  return (
    <div>
      <Titulo
        migalha="Início › Mensalidades"
        subtitulo="Suas cobranças, o que já foi pago e o que está em conferência."
        acao={
          <>
            <BotaoLink href="/historico" variante="secundario">
              <History className="size-4" aria-hidden /> Histórico
            </BotaoLink>
            {prioridade && (
              <BotaoLink href={`/pagar/${prioridade.cobranca.id}`}>
                Pagar agora <ArrowRight className="size-4" aria-hidden />
              </BotaoLink>
            )}
          </>
        }
      >
        Mensalidades
      </Titulo>

      {enviado && (
        <div className="mb-4">
          <AvisoAuto tipo="sucesso">Comprovante enviado! A diretoria vai conferir e você será avisado.</AvisoAuto>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
        {/* Destaque: situação do membro */}
        <section aria-label="Resumo" className="painel-marca rounded-[14px] p-5 text-white sm:px-7 sm:py-6.5 md:[@media(max-height:760px)]:py-5">
          <span aria-hidden className="marca-anel absolute -right-16 -bottom-24 -z-10 size-72 text-white/[0.08]" />

          {totalAberto > 0 ? (
            <div>
              <p className="text-sm text-[#c9ccff]">Em aberto</p>
              <p className="mt-1 text-[2.5rem] leading-none font-extrabold tracking-tight tabular-nums sm:text-[2.75rem]">
                {moeda(totalAberto)}
              </p>
              <p className="mt-2.5 text-sm">
                <span className="text-[#c9ccff]">
                  {aPagar.length} {aPagar.length === 1 ? "cobrança" : "cobranças"}
                </span>
                {prazoPrioridade && (
                  <span className={cx("font-semibold", prazoPrioridade.vencida ? "text-[#ffc29a]" : "text-white")}>
                    {" · "}
                    {prazoPrioridade.texto.charAt(0).toLowerCase() + prazoPrioridade.texto.slice(1)}
                  </span>
                )}
              </p>
            </div>
          ) : (
            // Momento da marca: estar em dia merece o anel da UMP, não só um número.
            <div className="flex items-center gap-4">
              <Logo girando className="size-16 text-white" />
              <div>
                <p className="text-4xl leading-none font-black tracking-tight">Em dia</p>
                <p className="mt-1.5 text-sm text-[#c9ccff]">
                  {emAnalise.length > 0
                    ? `${emAnalise.length} ${emAnalise.length === 1 ? "pagamento" : "pagamentos"} em conferência.`
                    : "Nada a pagar agora. Valeu!"}
                </p>
              </div>
            </div>
          )}

          {porMes.size > 0 && (
            <div className="mt-6">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <h2 className="text-[#c9ccff]">Mensalidades {ano}</h2>
                <span className="font-medium tabular-nums">
                  {pagasAno} de {porMes.size} {porMes.size === 1 ? "paga" : "pagas"}
                </span>
              </div>
              <ol className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-12">
                {Array.from({ length: 12 }, (_, i) => {
                  const mes = i + 1;
                  const situacao = porMes.get(mes);
                  const referencia = new Date(Date.UTC(Number(ano), i, 1));
                  const iso = `${ano}-${String(mes).padStart(2, "0")}-01`;
                  const antesDoCadastro = iso < mesEntrada;
                  const futura = iso > mesAtual;
                  const curto = mesCurto.format(referencia).replace(".", "");
                  const descricao = antesDoCadastro
                    ? "antes do seu cadastro"
                    : situacao
                      ? futura && situacao === "pendente"
                        ? "a vencer"
                        : ROTULO_SITUACAO[situacao]
                      : "sem cobrança";
                  return (
                    <li
                      key={mes}
                      className="flex flex-col items-center gap-1"
                      aria-label={`${mesLongo.format(referencia)}: ${descricao}`}
                    >
                      <span
                        aria-hidden
                        className={cx(
                          "h-5.5 w-full rounded-md",
                          (antesDoCadastro || !situacao) && "border border-dashed border-white/25 bg-white/10",
                          situacao === "pago" && "bg-emerald-400",
                          situacao === "em_analise" && "bg-azul-200",
                          (situacao === "pendente" || situacao === "nao_pago") &&
                            (futura ? "bg-white/30" : "bg-laranja-500"),
                        )}
                      />
                      <span aria-hidden className="text-xs text-[#c9ccff] capitalize">
                        {curto}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#c9ccff]" aria-hidden>
                <Legenda cor="bg-emerald-400">Pago</Legenda>
                <Legenda cor="bg-laranja-500">Em aberto</Legenda>
                <Legenda cor="bg-azul-200">Em análise</Legenda>
                <Legenda cor="bg-white/30">A vencer</Legenda>
              </p>
              {entrouEsteAno && (
                <p className="mt-2 text-xs text-[#c9ccff]">
                  Contando a partir de {mesLongo.format(new Date(`${mesEntrada}T00:00:00Z`))}, mês do seu cadastro.
                </p>
              )}
            </div>
          )}

          {prioridade && (
            <div className="mt-6 flex flex-wrap gap-2.5">
              <BotaoLink href={`/pagar/${prioridade.cobranca.id}`} className="max-sm:flex-1">
                Pagar {aPagar.length > 1 ? "a mais antiga" : "agora"} <ArrowRight className="size-4" aria-hidden />
              </BotaoLink>
            </div>
          )}
        </section>

        <Lista titulo="Para pagar" vazio="Você não tem cobranças em aberto." itens={aPagar} hoje={hoje} />
      </div>

      {temLateral && (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          {emAnalise.length > 0 && <Lista titulo="Em análise" itens={emAnalise} hoje={hoje} />}
          {futuras.length > 0 && (
            <details className="group overflow-hidden rounded-[14px] border border-borda bg-superficie">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4.5 transition hover:bg-apagado/60 sm:px-6 [&::-webkit-details-marker]:hidden">
                <span className="text-base font-semibold">
                  Adiantar mensalidades
                  <span className="ml-1.5 text-sm font-normal text-suave">· {futuras.length}</span>
                </span>
                <ChevronDown className="size-4 text-suave transition group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="divide-y divide-borda/60 border-t border-borda/60">
                {futuras.map((i) => (
                  <LinhaCobranca key={i.cobranca.id} item={i} hoje={hoje} />
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function Legenda({ cor, children }: { cor: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cx("size-2 rounded-[3px]", cor)} />
      {children}
    </span>
  );
}

function Lista({
  titulo,
  vazio,
  itens,
  hoje,
  className,
}: {
  titulo: string;
  vazio?: string;
  itens: ItemCobranca[];
  hoje: string;
  className?: string;
}) {
  return (
    <Bloco
      titulo={titulo}
      detalhe={itens.length > 0 ? itens.length : undefined}
      className={cx("overflow-hidden", className)}
      corpo={itens.length === 0 ? "px-5 pt-3 pb-5 sm:px-6" : "mt-3.5"}
    >
      {itens.length === 0 ? (
        <p className="text-sm text-suave">{vazio}</p>
      ) : (
        <ul className="divide-y divide-borda/60 border-t border-borda/60">
          {itens.map((i) => (
            <LinhaCobranca key={i.cobranca.id} item={i} hoje={hoje} />
          ))}
        </ul>
      )}
    </Bloco>
  );
}

function LinhaCobranca({ item, hoje }: { item: ItemCobranca; hoje: string }) {
  const { cobranca, pagamento, situacao } = item;
  const podePagar = situacao === "pendente" || situacao === "nao_pago";
  const prazoItem = prazo(cobranca.vencimento, hoje, podePagar);

  const status =
    situacao === "nao_pago"
      ? { texto: `Não pago${pagamento?.motivo ? `: ${pagamento.motivo}` : ""}`, classe: "text-red-700 dark:text-red-400" }
      : situacao === "em_analise"
        ? { texto: "A diretoria está conferindo", classe: "text-azul-700 dark:text-azul-300" }
        : prazoItem
          ? { texto: prazoItem.texto, classe: prazoItem.vencida ? "text-red-700 dark:text-red-400" : "text-suave" }
          : { texto: cobranca.tipo === "evento" ? "Evento" : "Mensalidade", classe: "text-suave" };

  const conteudo = (
    <>
      <EtiquetaData cobranca={cobranca} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 leading-snug font-medium">{tituloCobranca(cobranca)}</p>
        <p className={cx("mt-0.5 truncate text-sm", status.classe)}>{status.texto}</p>
      </div>
      <span className="font-semibold tabular-nums">{moeda(cobranca.valor)}</span>
      {podePagar && <ChevronRight className="-mr-1 size-4 shrink-0 text-suave" aria-hidden />}
    </>
  );

  return (
    <li>
      {podePagar ? (
        <Link
          href={`/pagar/${cobranca.id}`}
          className="flex items-center gap-3.5 px-5 py-3.5 transition hover:bg-apagado/60 focus-visible:bg-apagado/60 sm:px-6"
        >
          {conteudo}
        </Link>
      ) : (
        <div className="flex items-center gap-3.5 px-5 py-3.5 sm:px-6">{conteudo}</div>
      )}
    </li>
  );
}
