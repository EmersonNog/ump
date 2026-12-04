import Link from "next/link";
import { ArrowRight, ChevronRight, ClipboardList, PartyPopper } from "lucide-react";
import { AvisoAuto } from "@/components/aviso-auto";
import { InstalarApp } from "@/components/instalar-app";
import { BotaoLink, Vazio, cx } from "@/components/ui";
import { urlArte } from "@/lib/arte";
import { exigirSessao } from "@/lib/auth";
import { itensDoMembro, prazo, type Cobranca, type ItemCobranca } from "@/lib/cobrancas";
import { fichaPendente } from "@/lib/ficha";
import { hojeISO, moeda, primeiroDiaDoMes } from "@/lib/format";
import { blocoDoFeed, iniciaisDe, mesCurto, publicadoHa } from "./_feed/dados";
import { FeedInfinito } from "./_feed/feed-infinito";
import { NovoComunicado } from "./_feed/novo-comunicado";
import { Stories, type Fundo, type GrupoStory } from "./_feed/stories";

export default async function PaginaInicio({ searchParams }: PageProps<"/">) {
  const { senha, ficha: fichaSalva } = await searchParams;
  const { supabase, perfil } = await exigirSessao();
  const admin = perfil.papel === "admin";
  const hoje = hojeISO();
  const agora = new Date().getTime();

  const [
    primeiroBloco,
    { data: proximos },
    { data: cobrancas },
    { data: pagamentos },
    { data: ficha },
    { data: campanha },
    { data: stories },
    { data: meusVistos },
  ] = await Promise.all([
    blocoDoFeed(supabase, perfil.id, hoje, 0),
    supabase.from("agenda_eventos").select("id, titulo, data, arte_path").gte("data", hoje).order("data").limit(5),
    supabase.from("cobrancas").select("*").eq("ativa", true),
    supabase.from("pagamentos").select("*").eq("membro_id", perfil.id),
    supabase.from("fichas").select("atualizado_em").eq("membro_id", perfil.id).maybeSingle(),
    supabase.from("campanhas_ficha").select("criada_em").order("criada_em", { ascending: false }).limit(1).maybeSingle(),
    supabase
      .from("stories")
      .select("id, autor_id, autor_nome, imagem_path, texto, fundo, created_at")
      .gt("expira_em", new Date(agora).toISOString())
      .order("created_at"),
    // Diretoria lê as visualizações de todos (RLS); membro, só as próprias.
    supabase.from("story_visualizacoes").select("story_id, membro_id").order("visto_em", { ascending: false }),
  ]);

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
  const agenda = (proximos ?? []).map((e) => {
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
            <NovoComunicado autor={{ nome: perfil.nome, iniciais }} />
          </div>
        )}

        <section aria-label="Feed da UMP" className="mt-3 sm:mt-5 sm:space-y-5">
          {primeiroBloco.postagens.length === 0 ? (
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
            <FeedInfinito iniciais={primeiroBloco.postagens} temMaisInicial={primeiroBloco.temMais} admin={admin} />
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

        {agenda.length > 0 && (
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
