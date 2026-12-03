import Link from "next/link";
import { ArrowRight, ChevronRight, ClipboardList, PartyPopper } from "lucide-react";
import { AvisoAuto } from "@/components/aviso-auto";
import { InstalarApp } from "@/components/instalar-app";
import { BotaoLink, Titulo, Vazio, cx } from "@/components/ui";
import { urlArte } from "@/lib/arte";
import { exigirSessao } from "@/lib/auth";
import { itensDoMembro, prazo, type Cobranca, type ItemCobranca } from "@/lib/cobrancas";
import { fichaPendente } from "@/lib/ficha";
import { hojeISO, moeda, primeiroDiaDoMes } from "@/lib/format";
import { NovoComunicado } from "./_feed/novo-comunicado";
import { Postagem, type DadosPostagem } from "./_feed/postagem";

const FUSO = "America/Sao_Paulo";
const horaSP = new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hourCycle: "h23", timeZone: FUSO });
const dataExtenso = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: FUSO });
const diaEvento = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const mesCurto = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const diaMes = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: FUSO });

const DIA = 86_400_000;
/** Até quantos dias atrás o feed mostra eventos e comunicados. */
const JANELA_DIAS = 120;
/** Comunicados publicados nos últimos dias ficam no topo, acima dos próximos eventos. */
const COMUNICADO_NOVO_DIAS = 7;

/** "agora", "há 5 min", "há 3 h", "há 2 dias" ou a data, como nas redes. */
function publicadoHa(iso: string, agora: number, curto = false) {
  const min = Math.max(0, Math.round((agora - Date.parse(iso)) / 60_000));
  if (min < 1) return "agora";
  if (min < 60) return curto ? `${min} min` : `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return curto ? `${h} h` : `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 7) return curto ? `${d} d` : `há ${d} ${d === 1 ? "dia" : "dias"}`;
  return diaMes.format(new Date(iso)).replace(".", "");
}

export default async function PaginaInicio({ searchParams }: PageProps<"/">) {
  const { senha, ficha: fichaSalva } = await searchParams;
  const { supabase, perfil } = await exigirSessao();
  const admin = perfil.papel === "admin";
  const hoje = hojeISO();
  const agora = new Date().getTime();
  const desde = new Date(Date.parse(`${hoje}T00:00:00Z`) - JANELA_DIAS * DIA).toISOString().slice(0, 10);

  const [
    { data: eventos },
    { data: comunicados },
    { data: cobrancas },
    { data: pagamentos },
    { data: ficha },
    { data: campanha },
  ] = await Promise.all([
    supabase
      .from("agenda_eventos")
      .select("id, titulo, data, hora, local, descricao, arte_path, created_at")
      .gte("data", desde)
      .order("data"),
    supabase.from("comunicados").select("id, texto, imagem_path, created_at").gte("created_at", desde).order("created_at", { ascending: false }),
    supabase.from("cobrancas").select("*").eq("ativa", true),
    supabase.from("pagamentos").select("*").eq("membro_id", perfil.id),
    supabase.from("fichas").select("atualizado_em").eq("membro_id", perfil.id).maybeSingle(),
    supabase.from("campanhas_ficha").select("criada_em").order("criada_em", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const idsEventos = (eventos ?? []).map((e) => e.id);
  const idsComunicados = (comunicados ?? []).map((c) => c.id);
  const semIds = ["00000000-0000-0000-0000-000000000000"];
  const [{ data: curtidas }, { data: comentarios }, { data: presencas }] = await Promise.all([
    supabase
      .from("curtidas")
      .select("evento_id, comunicado_id, membro_id")
      .or(`evento_id.in.(${(idsEventos.length ? idsEventos : semIds).join(",")}),comunicado_id.in.(${(idsComunicados.length ? idsComunicados : semIds).join(",")})`),
    supabase
      .from("comentarios")
      .select("id, evento_id, comunicado_id, membro_id, autor_nome, texto, created_at")
      .or(`evento_id.in.(${(idsEventos.length ? idsEventos : semIds).join(",")}),comunicado_id.in.(${(idsComunicados.length ? idsComunicados : semIds).join(",")})`)
      .order("created_at"),
    supabase.from("agenda_presencas").select("evento_id, membro_id, vai").in("evento_id", idsEventos.length ? idsEventos : semIds),
  ]);

  const interacoes = (chave: "evento_id" | "comunicado_id", id: string) => {
    const minhas = (curtidas ?? []).filter((c) => c[chave] === id);
    return {
      curtidas: minhas.length,
      curti: minhas.some((c) => c.membro_id === perfil.id),
      comentarios: (comentarios ?? [])
        .filter((c) => c[chave] === id)
        .map((c) => ({ id: c.id, autor: c.autor_nome, texto: c.texto, quando: publicadoHa(c.created_at, agora, true), meu: c.membro_id === perfil.id })),
    };
  };

  const postagemEvento = (e: NonNullable<typeof eventos>[number]): DadosPostagem => {
    const data = new Date(`${e.data}T00:00:00Z`);
    const dias = Math.round((data.getTime() - Date.parse(`${hoje}T00:00:00Z`)) / DIA);
    const passado = dias < 0;
    const respostas = (presencas ?? []).filter((p) => p.evento_id === e.id);
    return {
      tipo: "evento",
      id: e.id,
      publicado: publicadoHa(e.created_at, agora),
      titulo: e.titulo,
      texto: e.descricao,
      imagem: e.arte_path ? urlArte(e.arte_path) : null,
      evento: {
        data: e.data,
        dia: String(data.getUTCDate()),
        mes: mesCurto.format(data).replace(".", ""),
        quando: diaEvento.format(data),
        hora: e.hora ? e.hora.slice(0, 5).replace(":", "h") : null,
        local: e.local,
        passado,
        selo: passado ? "Já aconteceu" : dias === 0 ? "Hoje" : dias === 1 ? "Amanhã" : dias < 7 ? `Em ${dias} dias` : diaMes.format(data).replace(".", ""),
        vao: respostas.filter((p) => p.vai).length,
        minhaResposta: respostas.find((p) => p.membro_id === perfil.id)?.vai ?? null,
      },
      ...interacoes("evento_id", e.id),
    };
  };

  const postagemComunicado = (c: NonNullable<typeof comunicados>[number]): DadosPostagem => ({
    tipo: "comunicado",
    id: c.id,
    publicado: publicadoHa(c.created_at, agora),
    texto: c.texto,
    imagem: c.imagem_path ? urlArte(c.imagem_path) : null,
    ...interacoes("comunicado_id", c.id),
  });

  // Ordem: comunicados recentes → próximos eventos (do mais perto ao mais longe) → o que já passou (mais novo primeiro).
  const limiteNovo = agora - COMUNICADO_NOVO_DIAS * DIA;
  const comunicadosNovos = (comunicados ?? []).filter((c) => Date.parse(c.created_at) >= limiteNovo);
  const proximos = (eventos ?? []).filter((e) => e.data >= hoje);
  const anteriores = [
    ...(eventos ?? []).filter((e) => e.data < hoje).map((e) => ({ quando: e.data, p: postagemEvento(e) })),
    ...(comunicados ?? [])
      .filter((c) => Date.parse(c.created_at) < limiteNovo)
      .map((c) => ({ quando: c.created_at.slice(0, 10), p: postagemComunicado(c) })),
  ]
    .sort((a, b) => b.quando.localeCompare(a.quando))
    .map((x) => x.p);
  const feed = [...comunicadosNovos.map(postagemComunicado), ...proximos.map(postagemEvento), ...anteriores];

  // Resumo das mensalidades (a tela completa fica em /mensalidades).
  const mesAtual = primeiroDiaDoMes(hoje);
  const itens = itensDoMembro(cobrancas ?? [], pagamentos ?? [], perfil.created_at);
  const vigente = (c: Cobranca) => c.tipo === "evento" || (c.competencia ?? "") <= mesAtual;
  const aberta = (i: ItemCobranca) => i.situacao === "pendente" || i.situacao === "nao_pago";
  const aPagar = itens.filter((i) => vigente(i.cobranca) && aberta(i));
  const totalAberto = aPagar.reduce((soma, i) => soma + Number(i.cobranca.valor), 0);
  const maisUrgente = [...aPagar].sort((a, b) => (a.cobranca.vencimento ?? "9999").localeCompare(b.cobranca.vencimento ?? "9999"))[0];
  const prazoUrgente = maisUrgente ? prazo(maisUrgente.cobranca.vencimento, hoje, true) : null;

  const fichaPendenteAgora = fichaPendente(ficha, campanha?.criada_em ?? null);
  const hora = Number(horaSP.format(new Date()));
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const hojeExtenso = dataExtenso.format(new Date());

  return (
    <div>
      <Titulo migalha={hojeExtenso.charAt(0).toUpperCase() + hojeExtenso.slice(1)}>
        {saudacao}, {perfil.nome.split(" ")[0]}
      </Titulo>

      {(senha === "alterada" || fichaSalva === "salva") && (
        <div className="mb-4">
          <AvisoAuto tipo="sucesso">{fichaSalva === "salva" ? "Ficha salva. Obrigado por manter seus dados em dia!" : "Senha alterada com sucesso."}</AvisoAuto>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,36rem)_minmax(0,20rem)] lg:justify-center xl:gap-8">
        {/* Lateral (no celular, fica acima do feed): situação e pendências */}
        <aside className="space-y-3 lg:sticky lg:top-8 lg:order-2">
          <Link
            href="/mensalidades"
            className={cx(
              "group flex items-center gap-3 rounded-[14px] border px-4 py-3.5 transition",
              totalAberto > 0
                ? "border-laranja-200 bg-laranja-50 hover:border-laranja-300 dark:border-laranja-900/70 dark:bg-laranja-950/30"
                : "border-emerald-200 bg-emerald-50 hover:border-emerald-300 dark:border-emerald-900/60 dark:bg-emerald-950/30",
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-suave">Mensalidades</span>
              {totalAberto > 0 ? (
                <>
                  <span className="block text-xl font-extrabold tracking-tight tabular-nums">{moeda(totalAberto)} em aberto</span>
                  <span className={cx("block text-sm", prazoUrgente?.vencida ? "text-red-700 dark:text-red-400" : "text-suave")}>
                    {aPagar.length} {aPagar.length === 1 ? "cobrança" : "cobranças"}
                    {prazoUrgente && ` · ${prazoUrgente.texto.charAt(0).toLowerCase() + prazoUrgente.texto.slice(1)}`}
                  </span>
                </>
              ) : (
                <>
                  <span className="flex items-center gap-1.5 text-xl font-extrabold tracking-tight text-emerald-800 dark:text-emerald-300">
                    <PartyPopper className="size-5" aria-hidden /> Em dia
                  </span>
                  <span className="block text-sm text-suave">Nada a pagar agora.</span>
                </>
              )}
            </span>
            <ChevronRight className="size-5 shrink-0 text-suave transition group-hover:translate-x-0.5" aria-hidden />
          </Link>

          {fichaPendenteAgora && (
            <Link
              href="/ficha"
              className="group flex items-center gap-3 rounded-[14px] border border-azul-200 bg-azul-50 px-4 py-3.5 transition hover:border-azul-300 hover:bg-azul-100/60 dark:border-azul-700/60 dark:bg-azul-900/30 dark:hover:border-azul-600 dark:hover:bg-azul-900/45"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-azul-600 text-white">
                <ClipboardList className="size-[18px]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">{ficha ? "Revise sua ficha cadastral" : "Preencha sua ficha cadastral"}</span>
                <span className="block text-sm text-suave">{ficha ? "A diretoria pediu para conferir seus dados." : "Leva menos de um minuto."}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-azul-600 dark:text-azul-300" aria-hidden />
            </Link>
          )}

          <div className="empty:hidden">
            <InstalarApp />
          </div>
        </aside>

        {/* Feed */}
        <section aria-label="Feed da UMP" className="space-y-5 lg:order-1">
          {admin && <NovoComunicado nome={perfil.nome} />}

          {feed.length === 0 ? (
            <div className="rounded-[14px] border border-borda bg-superficie p-6">
              <Vazio titulo="Nada por aqui ainda">
                Os eventos do calendário e os comunicados da diretoria aparecem aqui.
                {admin && (
                  <BotaoLink href="/calendario" variante="secundario" className="mt-4">
                    Cadastrar evento <ArrowRight className="size-4" aria-hidden />
                  </BotaoLink>
                )}
              </Vazio>
            </div>
          ) : (
            feed.map((p) => <Postagem key={`${p.tipo}-${p.id}`} p={p} admin={admin} />)
          )}
        </section>
      </div>
    </div>
  );
}
