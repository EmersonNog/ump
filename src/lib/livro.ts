import type { exigirAdmin } from "@/lib/auth";

type Supabase = Awaited<ReturnType<typeof exigirAdmin>>["supabase"];

export type LancamentoLivro = { data: string; detalhes: string; valor: number; categoria: string; forma: string; origem: string; socio_id: string | null };
export type Grupo = { chave: string; entradas: number; saidas: number };
export type Mes = { mes: string; rotulo: string; curto: string; entradas: number; saidas: number; resultado: number; acumulado: number };

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** Lê em blocos para não esbarrar no limite de linhas por consulta do Supabase. */
const BLOCO = 1000;

/** Arredonda para centavos (somas em ponto flutuante deixam resíduos como 33300.2099…). */
export const centavos = (v: number) => Math.round(v * 100) / 100;
/** `?ano=AAAA` válido ou "" (livro completo). */
export const anoValido = (v: string | null) => (v && /^\d{4}$/.test(v) ? v : "");

function agrupar(lista: LancamentoLivro[], chave: (l: LancamentoLivro) => string | null): Grupo[] {
  const grupos = new Map<string, Grupo>();
  for (const l of lista) {
    const k = chave(l);
    if (!k) continue;
    const g = grupos.get(k) ?? { chave: k, entradas: 0, saidas: 0 };
    if (l.valor > 0) g.entradas += l.valor;
    else g.saidas -= l.valor;
    grupos.set(k, g);
  }
  return [...grupos.values()].map((g) => ({ ...g, entradas: centavos(g.entradas), saidas: centavos(g.saidas) }));
}

/**
 * Livro financeiro de um ano (ou completo, com `ano` vazio) já consolidado: totais, saldo anterior,
 * movimento por mês, categorias, formas, sócios e conferência. Usado pela planilha e pelo relatório em PDF.
 * Só diretoria lê `lancamentos` e `socios` (RLS); chame depois de `exigirAdmin()`.
 */
export async function carregarLivro(supabase: Supabase, ano: string) {
  const lancamentos: LancamentoLivro[] = [];
  for (let de = 0; ; de += BLOCO) {
    let q = supabase
      .from("lancamentos")
      .select("data, detalhes, valor, categoria, forma, origem, socio_id")
      .order("data")
      .order("created_at")
      .range(de, de + BLOCO - 1);
    if (ano) q = q.gte("data", `${ano}-01-01`).lte("data", `${ano}-12-31`);
    const { data, error } = await q;
    if (error) throw new Error("Não foi possível ler o livro financeiro.");
    lancamentos.push(...data.map((l) => ({ ...l, valor: Number(l.valor) })));
    if (data.length < BLOCO) break;
  }

  // Com ano escolhido, o saldo parte do que sobrou dos anos anteriores.
  let saldoAnterior = 0;
  for (let de = 0; ano; de += BLOCO) {
    const { data, error } = await supabase.from("lancamentos").select("valor").lt("data", `${ano}-01-01`).order("id").range(de, de + BLOCO - 1);
    if (error) throw new Error("Não foi possível ler o livro financeiro.");
    saldoAnterior += data.reduce((s, l) => s + Number(l.valor), 0);
    if (data.length < BLOCO) break;
  }
  saldoAnterior = centavos(saldoAnterior);

  const { data: socios } = await supabase.from("socios").select("id, nome");
  const nomeSocio = new Map((socios ?? []).map((s) => [s.id, s.nome]));

  const entradas = centavos(lancamentos.filter((l) => l.valor > 0).reduce((s, l) => s + l.valor, 0));
  const saidas = centavos(-lancamentos.filter((l) => l.valor < 0).reduce((s, l) => s + l.valor, 0));
  const resultado = centavos(entradas - saidas);

  let acumulado = saldoAnterior;
  const meses: Mes[] = agrupar(lancamentos, (l) => l.data.slice(0, 7))
    .sort((a, b) => a.chave.localeCompare(b.chave))
    .map((g) => {
      acumulado += g.entradas - g.saidas;
      const n = Number(g.chave.slice(5, 7)) - 1;
      return {
        mes: g.chave,
        rotulo: `${MESES[n]}/${g.chave.slice(0, 4)}`,
        curto: `${MESES_CURTOS[n]}/${g.chave.slice(2, 4)}`,
        entradas: g.entradas,
        saidas: g.saidas,
        resultado: centavos(g.entradas - g.saidas),
        acumulado: centavos(acumulado),
      };
    });

  const dataBR = (d: string) => d.split("-").reverse().join("/");
  const periodo = ano
    ? `Ano de ${ano}`
    : lancamentos.length
      ? `${dataBR(lancamentos[0].data)} a ${dataBR(lancamentos[lancamentos.length - 1].data)}`
      : "Sem lançamentos";
  const semCategoria = lancamentos.filter((l) => l.categoria === "Sem categoria");
  const semForma = lancamentos.filter((l) => l.forma === "Não informado");

  return {
    ano,
    periodo,
    lancamentos,
    nomeSocio,
    saldoAnterior,
    entradas,
    saidas,
    resultado,
    saldoFinal: centavos(saldoAnterior + resultado),
    meses,
    categorias: agrupar(lancamentos, (l) => l.categoria),
    formas: agrupar(lancamentos, (l) => l.forma),
    socios: agrupar(lancamentos, (l) => l.socio_id),
    conferencia: {
      semCategoria: { quantidade: semCategoria.length, valor: centavos(semCategoria.reduce((s, l) => s + Math.abs(l.valor), 0)) },
      semForma: { quantidade: semForma.length, valor: centavos(semForma.reduce((s, l) => s + Math.abs(l.valor), 0)) },
    },
  };
}

export type Livro = Awaited<ReturnType<typeof carregarLivro>>;
