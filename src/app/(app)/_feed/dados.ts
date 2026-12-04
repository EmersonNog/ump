import { urlArte } from "@/lib/arte";
import type { exigirSessao } from "@/lib/auth";
import type { DadosPostagem } from "./postagem";

type Supabase = Awaited<ReturnType<typeof exigirSessao>>["supabase"];
type Chave = { tipo: "evento" | "comunicado"; id: string };

const FUSO = "America/Sao_Paulo";
const diaEvento = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const mesCurto = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const diaMes = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: FUSO });

const DIA = 86_400_000;
/** Postagens por bloco: a primeira vem com a página; as outras, ao rolar até o fim. */
export const POR_PAGINA = 8;
/** Comunicados publicados nos últimos dias ficam no topo, acima dos próximos eventos. */
const COMUNICADO_NOVO_DIAS = 7;
/** Teto de segurança da lista de ordem (só ids e datas). */
const MAX_ITENS = 2000;
const SEM_IDS = ["00000000-0000-0000-0000-000000000000"];

export { mesCurto };

/** Iniciais do primeiro e do último nome ("Ana Diretora" → "AD"). */
export const iniciaisDe = (nome: string) =>
  nome
    .trim()
    .split(/\s+/)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((n) => n[0] ?? "")
    .join("")
    .toUpperCase() || "UJ";

/** Tempo desde a publicação, como no Instagram: curto ("2 h", "3 d", "12 nov") e longo ("há 2 horas"). */
export function publicadoHa(iso: string, agora: number) {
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

/**
 * Ordem do feed, só com ids (consulta leve): fixados → comunicados recentes → próximos eventos (do mais perto ao mais
 * longe) → o que já passou (mais novo primeiro).
 */
async function ordemDoFeed(supabase: Supabase, hoje: string, agora: number): Promise<Chave[]> {
  const [{ data: eventos }, { data: comunicados }] = await Promise.all([
    supabase.from("agenda_eventos").select("id, data").order("data", { ascending: false }).limit(MAX_ITENS),
    supabase.from("comunicados").select("id, created_at, fixado").order("created_at", { ascending: false }).limit(MAX_ITENS),
  ]);
  const limiteNovo = agora - COMUNICADO_NOVO_DIAS * DIA;
  const evento = (id: string): Chave => ({ tipo: "evento", id });
  const comunicado = (id: string): Chave => ({ tipo: "comunicado", id });
  const soltos = (comunicados ?? []).filter((c) => !c.fixado);

  const fixados = (comunicados ?? []).filter((c) => c.fixado).map((c) => comunicado(c.id));
  const novos = soltos.filter((c) => Date.parse(c.created_at) >= limiteNovo).map((c) => comunicado(c.id));
  const proximos = (eventos ?? [])
    .filter((e) => e.data >= hoje)
    .reverse()
    .map((e) => evento(e.id));
  const anteriores = [
    ...(eventos ?? []).filter((e) => e.data < hoje).map((e) => ({ quando: e.data, c: evento(e.id) })),
    ...soltos.filter((c) => Date.parse(c.created_at) < limiteNovo).map((c) => ({ quando: c.created_at.slice(0, 10), c: comunicado(c.id) })),
  ]
    .sort((a, b) => b.quando.localeCompare(a.quando))
    .map((x) => x.c);
  return [...fixados, ...novos, ...proximos, ...anteriores];
}

/** Detalhes (curtidas, comentários, presenças) só das postagens pedidas, na ordem recebida. */
async function montar(supabase: Supabase, membroId: string, chaves: Chave[], hoje: string, agora: number): Promise<DadosPostagem[]> {
  const idsEventos = chaves.filter((c) => c.tipo === "evento").map((c) => c.id);
  const idsComunicados = chaves.filter((c) => c.tipo === "comunicado").map((c) => c.id);
  const ev = idsEventos.length ? idsEventos : SEM_IDS;
  const co = idsComunicados.length ? idsComunicados : SEM_IDS;
  const dosAlvos = `evento_id.in.(${ev.join(",")}),comunicado_id.in.(${co.join(",")})`;

  const [{ data: eventos }, { data: comunicados }, { data: curtidas }, { data: comentarios }, { data: presencas }] = await Promise.all([
    supabase.from("agenda_eventos").select("id, titulo, data, hora, local, descricao, arte_path, autor_nome, created_at").in("id", ev),
    supabase.from("comunicados").select("id, texto, imagem_path, fixado, editado_em, autor_nome, created_at").in("id", co),
    supabase.from("curtidas").select("evento_id, comunicado_id, membro_id").or(dosAlvos),
    supabase.from("comentarios").select("id, evento_id, comunicado_id, membro_id, autor_nome, texto, created_at").or(dosAlvos).order("created_at"),
    supabase.from("agenda_presencas").select("evento_id, membro_id, vai").in("evento_id", ev),
  ]);

  const interacoes = (chave: "evento_id" | "comunicado_id", id: string) => {
    const doAlvo = (curtidas ?? []).filter((c) => c[chave] === id);
    return {
      curtidas: doAlvo.length,
      curti: doAlvo.some((c) => c.membro_id === membroId),
      comentarios: (comentarios ?? [])
        .filter((c) => c[chave] === id)
        .map((c) => ({ id: c.id, autor: c.autor_nome, texto: c.texto, meu: c.membro_id === membroId })),
    };
  };

  const postagemEvento = (e: NonNullable<typeof eventos>[number]): DadosPostagem => {
    const data = new Date(`${e.data}T00:00:00Z`);
    const dias = Math.round((data.getTime() - Date.parse(`${hoje}T00:00:00Z`)) / DIA);
    const passado = dias < 0;
    const respostas = (presencas ?? []).filter((p) => p.evento_id === e.id);
    const publicado = publicadoHa(e.created_at, agora);
    return {
      tipo: "evento",
      id: e.id,
      autor: e.autor_nome || "UMP Jóquei",
      autorIniciais: e.autor_nome ? iniciaisDe(e.autor_nome) : "UJ",
      publicadoCurto: publicado.curto,
      publicadoLongo: publicado.longo,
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
        minhaResposta: respostas.find((p) => p.membro_id === membroId)?.vai ?? null,
      },
      ...interacoes("evento_id", e.id),
    };
  };

  const postagemComunicado = (c: NonNullable<typeof comunicados>[number]): DadosPostagem => {
    const publicado = publicadoHa(c.created_at, agora);
    return {
      tipo: "comunicado",
      id: c.id,
      autor: c.autor_nome || "UMP Jóquei",
      autorIniciais: c.autor_nome ? iniciaisDe(c.autor_nome) : "UJ",
      publicadoCurto: publicado.curto,
      publicadoLongo: publicado.longo,
      texto: c.texto,
      imagem: c.imagem_path ? urlArte(c.imagem_path) : null,
      fixado: c.fixado,
      editado: Boolean(c.editado_em),
      ...interacoes("comunicado_id", c.id),
    };
  };

  const porEvento = new Map((eventos ?? []).map((e) => [e.id, e]));
  const porComunicado = new Map((comunicados ?? []).map((c) => [c.id, c]));
  return chaves.flatMap((k) => {
    if (k.tipo === "evento") {
      const e = porEvento.get(k.id);
      return e ? [postagemEvento(e)] : [];
    }
    const c = porComunicado.get(k.id);
    return c ? [postagemComunicado(c)] : [];
  });
}

/** Um bloco do feed a partir da posição `inicio`, e se ainda há mais depois dele. */
export async function blocoDoFeed(supabase: Supabase, membroId: string, hoje: string, inicio: number, quantidade = POR_PAGINA) {
  const agora = Date.now();
  const ordem = await ordemDoFeed(supabase, hoje, agora);
  const fatia = ordem.slice(inicio, inicio + quantidade);
  return { postagens: await montar(supabase, membroId, fatia, hoje, agora), temMais: inicio + quantidade < ordem.length };
}
