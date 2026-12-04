import Link from "next/link";
import { ArrowRight, ChevronRight, ClipboardList, ImagePlus, Megaphone, PartyPopper } from "lucide-react";
import { AvisoAuto } from "@/components/aviso-auto";
import { InstalarApp } from "@/components/instalar-app";
import { BotaoLink, Vazio, cx } from "@/components/ui";
import { urlArte } from "@/lib/arte";
import { exigirSessao } from "@/lib/auth";
import { itensDoMembro, prazo, type Cobranca, type ItemCobranca } from "@/lib/cobrancas";
import { fichaPendente } from "@/lib/ficha";
import { hojeISO, moeda, primeiroDiaDoMes } from "@/lib/format";
import { Postagem, type DadosPostagem } from "./_feed/postagem";
import { NovoComunicado } from "./_feed/novo-comunicado";
import { Stories, type Fundo, type GrupoStory } from "./_feed/stories";

const FUSO = "America/Sao_Paulo";
const diaEvento = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const mesCurto = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const diaMes = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: FUSO });

const DIA = 86_400_000;
/** Até quantos dias atrás o feed mostra eventos e comunicados. */
const JANELA_DIAS = 120;
/** Comunicados publicados nos últimos dias ficam no topo, acima dos próximos eventos. */
const COMUNICADO_NOVO_DIAS = 7;

/** Iniciais do primeiro e do último nome ("Ana Diretora" → "AD"). */
const iniciaisDe = (nome: string) =>
  nome
    .trim()
    .split(/\s+/)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((n) => n[0] ?? "")
    .join("")
    .toUpperCase() || "UJ";

/** Tempo desde a publicação, como no Instagram: curto ("2 h", "3 d", "12 nov") e longo ("há 2 horas"). */
function publicadoHa(iso: string, agora: number) {
  const min = Math.max(0, Math.round((agora - Date.parse(iso)) / 60_000));
  const h = Math.round(min / 60);
  const d = Math.round(h / 24);
  const data = diaMes.format(new Date(iso)).replace(".", "");
  if (min < 1) return { curto: "agora", longo: "agora mesmo" };
  if (min < 60) return { curto: `${min} min`, longo: `há ${min} ${min === 1 ? "minuto" : "minutos"}` };
  if (h < 24) return { curto: `${h} h`, longo: `há ${h} ${h === 1 ? "hora" : "horas"}` };
  if (d < 7) return { curto: `${d} d`, longo: `há ${d} ${d === 1 ? "dia" : "dias"}` };
  return { curto: data, longo: data };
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
      .select("id, titulo, data, hora, local, descricao, arte_path, autor_nome, created_at")
      .gte("data", desde)
      .order("data"),
    supabase.from("comunicados").select("id, texto, imagem_path, fixado, editado_em, autor_nome, created_at").or(`created_at.gte.${desde},fixado.eq.true`).order("created_at", { ascending: false }),
    supabase.from("cobrancas").select("*").eq("ativa", true),
    supabase.from("pagamentos").select("*").eq("membro_id", perfil.id),
    supabase.from("fichas").select("atualizado_em").eq("membro_id", perfil.id).maybeSingle(),
    supabase.from("campanhas_ficha").select("criada_em").order("criada_em", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const idsEventos = (eventos ?? []).map((e) => e.id);
  const idsComunicados = (comunicados ?? []).map((c) => c.id);
  const semIds = ["00000000-0000-0000-0000-000000000000"];
  const [{ data: curtidas }, { data: comentarios }, { data: presencas }, { data: stories }, { data: meusVistos }] = await Promise.all([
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
    supabase
      .from("stories")
      .select("id, autor_id, autor_nome, imagem_path, texto, fundo, created_at")
      .gt("expira_em", new Date(agora).toISOString())
      .order("created_at"),
    // Diretoria lê as visualizações de todos (RLS); membro, só as próprias.
    supabase.from("story_visualizacoes").select("story_id, membro_id").order("visto_em", { ascending: false }),
  ]);

  const interacoes = (chave: "evento_id" | "comunicado_id", id: string) => {
    const minhas = (curtidas ?? []).filter((c) => c[chave] === id);
    return {
      curtidas: minhas.length,
      curti: minhas.some((c) => c.membro_id === perfil.id),
      comentarios: (comentarios ?? [])
        .filter((c) => c[chave] === id)
        .map((c) => ({ id: c.id, autor: c.autor_nome, texto: c.texto, meu: c.membro_id === perfil.id })),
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
      autor: e.autor_nome || "UMP Jóquei",
      autorIniciais: e.autor_nome ? iniciaisDe(e.autor_nome) : "UJ",
      publicadoCurto: publicadoHa(e.created_at, agora).curto,
      publicadoLongo: publicadoHa(e.created_at, agora).longo,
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
    autor: c.autor_nome || "UMP Jóquei",
    autorIniciais: c.autor_nome ? iniciaisDe(c.autor_nome) : "UJ",
    publicadoCurto: publicadoHa(c.created_at, agora).curto,
    publicadoLongo: publicadoHa(c.created_at, agora).longo,
    texto: c.texto,
    imagem: c.imagem_path ? urlArte(c.imagem_path) : null,
    fixado: c.fixado,
    editado: Boolean(c.editado_em),
    ...interacoes("comunicado_id", c.id),
  });

  // Ordem: fixados → comunicados recentes → próximos eventos (do mais perto ao mais longe) → o que já passou (mais novo primeiro).
  const limiteNovo = agora - COMUNICADO_NOVO_DIAS * DIA;
  const fixados = (comunicados ?? []).filter((c) => c.fixado);
  const soltos = (comunicados ?? []).filter((c) => !c.fixado);
  const comunicadosNovos = soltos.filter((c) => Date.parse(c.created_at) >= limiteNovo);
  const proximos = (eventos ?? []).filter((e) => e.data >= hoje);
  const anteriores = [
    ...(eventos ?? []).filter((e) => e.data < hoje).map((e) => ({ quando: e.data, p: postagemEvento(e) })),
    ...soltos
      .filter((c) => Date.parse(c.created_at) < limiteNovo)
      .map((c) => ({ quando: c.created_at.slice(0, 10), p: postagemComunicado(c) })),
  ]
    .sort((a, b) => b.quando.localeCompare(a.quando))
    .map((x) => x.p);
  const feed = [...fixados.map(postagemComunicado), ...comunicadosNovos.map(postagemComunicado), ...proximos.map(postagemEvento), ...anteriores];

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
  // Stories dos admins nas últimas 24 h, agrupados por autor (um círculo por admin).
  const vistos = new Set((meusVistos ?? []).filter((v) => v.membro_id === perfil.id).map((v) => v.story_id));
  const nomesPerfis = admin ? new Map(((await supabase.from("profiles").select("id, nome")).data ?? []).map((x) => [x.id, x.nome])) : null;
  const vistoPor = (id: string) =>
    nomesPerfis ? (meusVistos ?? []).filter((v) => v.story_id === id).map((v) => nomesPerfis.get(v.membro_id) ?? "Membro removido") : [];
  const grupos: GrupoStory[] = [];
  for (const st of stories ?? []) {
    let g = grupos.find((x) => x.autorId === st.autor_id);
    if (!g) {
      g = { autorId: st.autor_id, nome: st.autor_nome || "Diretoria", iniciais: iniciaisDe(st.autor_nome || "Diretoria"), meu: st.autor_id === perfil.id, itens: [] };
      grupos.push(g);
    }
    g.itens.push({
      id: st.id,
      imagem: st.imagem_path ? urlArte(st.imagem_path) : null,
      texto: st.texto,
      fundo: st.fundo as Fundo,
      publicado: publicadoHa(st.created_at, agora).curto,
      visto: vistos.has(st.id) || st.autor_id === perfil.id,
      vistoPor: vistoPor(st.id),
    });
  }
  // Autor com story mais recente primeiro.
  const ultimo = new Map<string, string>();
  for (const st of stories ?? []) ultimo.set(st.autor_id, st.created_at);
  grupos.sort((a, b) => (ultimo.get(b.autorId) ?? "").localeCompare(ultimo.get(a.autorId) ?? ""));

  // Próximos eventos da lateral (computador).
  const agenda = proximos.slice(0, 5).map((e) => {
    const data = new Date(`${e.data}T00:00:00Z`);
    return {
      id: e.id,
      rotulo: e.titulo,
      imagem: e.arte_path ? urlArte(e.arte_path) : null,
      dia: String(data.getUTCDate()),
      mes: mesCurto.format(data).replace(".", ""),
      hoje: e.data === hoje,
    };
  });
  const iniciais = perfil.nome
    .trim()
    .split(/\s+/)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  const cartaoMensalidades = (
    <Link
      href="/mensalidades"
      className={cx(
        "group flex items-center gap-3 rounded-lg border px-4 py-3 transition",
        totalAberto > 0
          ? "border-laranja-200 bg-laranja-50 hover:border-laranja-300 dark:border-laranja-900/70 dark:bg-laranja-950/30"
          : "border-emerald-200 bg-emerald-50 hover:border-emerald-300 dark:border-emerald-900/60 dark:bg-emerald-950/30",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-suave">Mensalidades</span>
        {totalAberto > 0 ? (
          <>
            <span className="block text-lg font-extrabold tracking-tight tabular-nums">{moeda(totalAberto)} em aberto</span>
            <span className={cx("block text-[13px]", prazoUrgente?.vencida ? "text-red-700 dark:text-red-400" : "text-suave")}>
              {aPagar.length} {aPagar.length === 1 ? "cobrança" : "cobranças"}
              {prazoUrgente && ` · ${prazoUrgente.texto.charAt(0).toLowerCase() + prazoUrgente.texto.slice(1)}`}
            </span>
          </>
        ) : (
          <span className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight text-emerald-800 dark:text-emerald-300">
            <PartyPopper className="size-5" aria-hidden /> Em dia
          </span>
        )}
      </span>
      <ChevronRight className="size-5 shrink-0 text-suave transition group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );

  const cartaoFicha = fichaPendenteAgora && (
    <Link
      href="/ficha"
      className="group flex items-center gap-3 rounded-lg border border-azul-200 bg-azul-50 px-4 py-3 transition hover:border-azul-300 hover:bg-azul-100/60 dark:border-azul-700/60 dark:bg-azul-900/30 dark:hover:border-azul-600 dark:hover:bg-azul-900/45"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-azul-600 text-white">
        <ClipboardList className="size-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{ficha ? "Revise sua ficha cadastral" : "Preencha sua ficha cadastral"}</span>
        <span className="block text-[13px] text-suave">{ficha ? "A diretoria pediu para conferir seus dados." : "Leva menos de um minuto."}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-azul-600 dark:text-azul-300" aria-hidden />
    </Link>
  );

  /*
   * Layout do Instagram: coluna do feed estreita e centralizada (stories no topo, postagens uma embaixo da outra) e,
   * no computador, a lateral com o perfil, pendências e os próximos eventos no lugar das "sugestões".
   * No celular as postagens ocupam a largura toda, sem cartão.
   */
  return (
    <div className="mx-auto flex max-w-[60rem] justify-center gap-16 md:pt-2">
      <div className="w-full max-w-[29.5rem] min-w-0">
        {(senha === "alterada" || fichaSalva === "salva") && (
          <div className="mb-4">
            <AvisoAuto tipo="sucesso">{fichaSalva === "salva" ? "Ficha salva. Obrigado por manter seus dados em dia!" : "Senha alterada com sucesso."}</AvisoAuto>
          </div>
        )}

        <Stories grupos={grupos} admin={admin} meuId={perfil.id} minhasIniciais={iniciais} />

        {/* Ficha pendente no celular (no computador fica na lateral). Mensalidades ficam na barra de baixo. */}
        {cartaoFicha && <div className="mt-3 lg:hidden">{cartaoFicha}</div>}

        {admin && (
          <div className="mt-3 max-sm:-mx-4 max-sm:border-b max-sm:border-borda/70 max-sm:bg-superficie max-sm:px-4 max-sm:py-3 sm:mt-5">
            <NovoComunicado nome={perfil.nome}>
              <span className="flex w-full items-center gap-3 text-left sm:rounded-lg sm:border sm:border-borda sm:bg-superficie sm:px-4 sm:py-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-azul-600 text-sm font-bold text-white dark:bg-azul-500">{iniciais}</span>
                <span className="h-10 flex-1 truncate rounded-full bg-fundo px-4 text-[15px] leading-10 text-suave">Publicar um comunicado…</span>
                <Megaphone className="size-5 shrink-0 text-suave" aria-hidden />
                <ImagePlus className="size-5 shrink-0 text-suave max-sm:hidden" aria-hidden />
              </span>
            </NovoComunicado>
          </div>
        )}

        <section aria-label="Feed da UMP" className="mt-3 sm:mt-5 sm:space-y-5">
          {feed.length === 0 ? (
            <div className="rounded-lg border border-borda bg-superficie p-6">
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

        <div className="mt-4 empty:hidden lg:hidden">
          <InstalarApp />
        </div>
      </div>

      {/* Lateral (computador) */}
      <aside className="sticky top-8 hidden w-80 shrink-0 self-start lg:block">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-azul-600 text-sm font-bold text-white dark:bg-azul-500">{iniciais}</span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-semibold">{perfil.nome}</span>
            <span className="block text-sm text-suave">{admin ? "Diretoria" : "Membro"} · UMP Jóquei</span>
          </span>
          <Link href="/perfil" className="text-xs font-semibold text-azul-600 hover:text-azul-800 dark:text-azul-300">
            Perfil
          </Link>
        </div>

        <div className="mt-5 space-y-2.5">
          {cartaoMensalidades}
          {cartaoFicha}
        </div>

        {proximos.length > 0 && (
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-suave">Próximos eventos</h2>
              <Link href="/calendario" className="text-xs font-semibold hover:text-suave">
                Ver tudo
              </Link>
            </div>
            <ul className="space-y-3">
              {agenda.map((s) => (
                <li key={s.id}>
                  <a href={`#p-evento-${s.id}`} className="flex items-center gap-3">
                    {s.imagem ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.imagem} alt="" className="size-11 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span className="painel-marca grid size-11 shrink-0 place-items-center rounded-full text-center leading-none">
                        <span>
                          <span className="block text-sm font-black">{s.dia}</span>
                          <span className="block text-[9px] font-semibold text-[#c9ccff] uppercase">{s.mes}</span>
                        </span>
                      </span>
                    )}
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-sm font-semibold">{s.rotulo}</span>
                      <span className="block text-xs text-suave">{s.hoje ? "Hoje" : `${s.dia} de ${s.mes}`}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 empty:hidden">
          <InstalarApp />
        </div>

        <p className="mt-8 text-[11px] tracking-wide text-suave/80 uppercase">© {new Date(agora).getFullYear()} UMP Jóquei · União de Mocidade Presbiteriana</p>
      </aside>
    </div>
  );
}
