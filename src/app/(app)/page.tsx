import Link from "next/link";
import { ArrowRight, CalendarDays, Check, ChevronDown, ChevronRight, ClipboardList, Clock, MapPin, X } from "lucide-react";
import { EtiquetaData } from "@/components/etiqueta-data";
import { InstalarApp } from "@/components/instalar-app";
import { Bloco, BotaoLink, Logo, Titulo, cx } from "@/components/ui";
import { AvisoAuto } from "@/components/aviso-auto";
import { urlArte } from "@/lib/arte";
import { exigirSessao } from "@/lib/auth";
import { itensDoMembro, prazo, tituloCobranca, type Cobranca, type ItemCobranca } from "@/lib/cobrancas";
import { fichaPendente } from "@/lib/ficha";
import { hojeISO, moeda, primeiroDiaDoMes } from "@/lib/format";

const horaSP = new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hourCycle: "h23", timeZone: "America/Sao_Paulo" });
const dataExtenso = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
const diaSemana = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });
const mesCurto = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const mesLongo = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });

const ROTULO_SITUACAO = { pago: "pago", em_analise: "em análise", pendente: "em aberto", nao_pago: "não pago" } as const;

const DIA = 86_400_000;

export default async function PaginaInicio({ searchParams }: PageProps<"/">) {
  const { senha, enviado, ficha: fichaSalva } = await searchParams;
  const { supabase, perfil } = await exigirSessao();
  const hoje = hojeISO();

  const [
    { data: cobrancas },
    { data: pagamentos },
    { data: proximoEvento },
    { data: presencas },
    { data: ficha },
    { data: campanha },
  ] = await Promise.all([
    supabase
      .from("cobrancas")
      .select("*")
      .eq("ativa", true)
      .order("competencia", { ascending: true, nullsFirst: false })
      .order("vencimento", { ascending: true, nullsFirst: false }),
    supabase.from("pagamentos").select("*").eq("membro_id", perfil.id),
    supabase
      .from("agenda_eventos")
      .select("id, titulo, data, hora, local, arte_path")
      .gte("data", hoje)
      .order("data")
      .order("hora", { nullsFirst: true })
      .limit(1)
      .maybeSingle(),
    supabase.from("agenda_presencas").select("evento_id, vai").eq("membro_id", perfil.id),
    supabase.from("fichas").select("atualizado_em").eq("membro_id", perfil.id).maybeSingle(),
    supabase.from("campanhas_ficha").select("criada_em").order("criada_em", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const fichaPendenteAgora = fichaPendente(ficha, campanha?.criada_em ?? null);

  const mesAtual = primeiroDiaDoMes(hoje);
  const mesEntrada = primeiroDiaDoMes(perfil.created_at.slice(0, 10));

  // Mensalidades contam a partir do mês em que o membro entrou.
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

  const hora = Number(horaSP.format(new Date()));
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const hojeExtenso = dataExtenso.format(new Date());

  const minhaResposta = proximoEvento
    ? (presencas ?? []).find((p) => p.evento_id === proximoEvento.id)?.vai ?? null
    : null;
  const diasAteEvento = proximoEvento
    ? Math.round((Date.parse(`${proximoEvento.data}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / DIA)
    : 0;
  const quandoEvento = diasAteEvento === 0 ? "hoje" : diasAteEvento === 1 ? "amanhã" : `em ${diasAteEvento} dias`;

  const temLateral = emAnalise.length > 0 || futuras.length > 0;

  return (
    <div>
      <Titulo
        migalha={hojeExtenso.charAt(0).toUpperCase() + hojeExtenso.slice(1)}
        acao={
          prioridade && (
            <BotaoLink href={`/pagar/${prioridade.cobranca.id}`}>
              Pagar agora <ArrowRight className="size-4" aria-hidden />
            </BotaoLink>
          )
        }
      >
        {saudacao}, {perfil.nome.split(" ")[0]}
      </Titulo>

      {(senha === "alterada" || enviado || fichaSalva === "salva") && (
        <div className="mb-4">
          <AvisoAuto tipo="sucesso">
            {fichaSalva === "salva"
              ? "Ficha salva. Obrigado por manter seus dados em dia!"
              : enviado
                ? "Comprovante enviado! A diretoria vai conferir e você será avisado."
                : "Senha alterada com sucesso."}
          </AvisoAuto>
        </div>
      )}

      {fichaPendenteAgora && (
        <Link
          href="/ficha"
          className="group mb-4 flex items-center gap-3 rounded-[14px] border border-azul-200 bg-azul-50 px-4 py-3.5 transition hover:border-azul-300 hover:bg-azul-100/60 dark:border-azul-700/60 dark:bg-azul-900/30 dark:hover:border-azul-600 dark:hover:bg-azul-900/45"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-azul-600 text-white">
            <ClipboardList className="size-[18px]" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{ficha ? "Revise sua ficha cadastral" : "Preencha sua ficha cadastral"}</span>
            <span className="block text-sm text-suave">
              {ficha ? "A diretoria pediu para conferir seus dados." : "Leva menos de um minuto e ajuda a diretoria a planejar."}
            </span>
          </span>
          <span className="hidden shrink-0 items-center gap-1 rounded-lg bg-azul-600 px-3 py-1.5 text-sm font-semibold text-white transition group-hover:bg-azul-700 sm:inline-flex dark:bg-azul-500 dark:group-hover:bg-azul-400">
            {ficha ? "Revisar" : "Preencher"} <ChevronRight className="size-4" aria-hidden />
          </span>
          <ChevronRight className="size-5 shrink-0 text-azul-600 sm:hidden dark:text-azul-300" aria-hidden />
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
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

        {/* Próximo evento da agenda */}
        <Bloco
          titulo="Próximo evento"
          detalhe={proximoEvento ? quandoEvento : undefined}
          acao={
            <Link
              href="/calendario"
              className="rounded text-sm font-medium text-azul-700 hover:underline dark:text-azul-300"
            >
              Calendário
            </Link>
          }
        >
          {proximoEvento ? (
            <div className="rounded-[14px] border border-borda p-4">
              {proximoEvento.arte_path && (
                <Link
                  href={`/calendario?data=${proximoEvento.data}`}
                  className="mb-4 block overflow-hidden rounded-xl border border-borda bg-apagado/60"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={urlArte(proximoEvento.arte_path)}
                    alt={`Arte de divulgação: ${proximoEvento.titulo}`}
                    className="mx-auto max-h-64 w-auto object-contain"
                  />
                </Link>
              )}
              <div className="flex items-start gap-3.5">
                <EtiquetaData cobranca={{ tipo: "evento", competencia: null, vencimento: proximoEvento.data }} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-[17px] leading-snug font-semibold break-words">{proximoEvento.titulo}</h3>
                  <p className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-[13px] text-suave">
                    <span className="inline-flex items-center gap-1.5 capitalize">
                      <CalendarDays className="size-3.5" aria-hidden />
                      {diaSemana.format(new Date(`${proximoEvento.data}T00:00:00Z`))}
                    </span>
                    {proximoEvento.hora && (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="size-3.5" aria-hidden /> {proximoEvento.hora.slice(0, 5).replace(":", "h")}
                      </span>
                    )}
                    {proximoEvento.local && (
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <MapPin className="size-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{proximoEvento.local}</span>
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-borda/60 pt-4">
                {minhaResposta === true ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                    <Check className="size-4" aria-hidden /> Vou
                  </span>
                ) : minhaResposta === false ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-apagado px-3 py-1 text-sm font-semibold text-suave">
                    <X className="size-4" aria-hidden /> Não vou
                  </span>
                ) : (
                  <span className="text-sm text-suave">Você ainda não respondeu.</span>
                )}
                <BotaoLink
                  href={`/calendario?data=${proximoEvento.data}`}
                  variante="secundario"
                  className="h-9 px-3.5 text-sm"
                >
                  {minhaResposta === null ? "Responder" : "Alterar"}
                  <ArrowRight className="size-4" aria-hidden />
                </BotaoLink>
              </div>
            </div>
          ) : (
            <div className="py-6 text-center">
              <p className="font-medium">Nenhum evento marcado</p>
              <Link
                href="/calendario"
                className="mt-1 inline-block rounded text-sm font-medium text-azul-700 hover:underline dark:text-azul-300"
              >
                Ver calendário
              </Link>
            </div>
          )}
        </Bloco>
      </div>

      {/* Cobranças */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <Lista
          titulo="Para pagar"
          vazio="Você não tem cobranças em aberto."
          itens={aPagar}
          hoje={hoje}
          className={temLateral ? undefined : "lg:col-span-2"}
        />

        {temLateral && (
          <div className="space-y-4">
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

      <div className="mt-4 empty:hidden">
        <InstalarApp />
      </div>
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
