import { NextResponse, type NextRequest } from "next/server";
import * as XLSX from "xlsx";
import { exigirAdmin } from "@/lib/auth";

const MOEDA = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
const DATA = "dd/mm/yyyy";
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
/** Lê em blocos para não esbarrar no limite de linhas por consulta do Supabase. */
const BLOCO = 1000;

type Celula = string | number | Date | null;
/** Arredonda para centavos (somas em ponto flutuante deixam resíduos como 33300.2099…). */
const centavos = (v: number) => Math.round(v * 100) / 100;

/** Planilha a partir de linhas (a primeira é o cabeçalho), com largura e formato por coluna. */
function planilha(linhas: Celula[][], colunas: { largura: number; formato?: string }[]) {
  const ws = XLSX.utils.aoa_to_sheet(linhas, { cellDates: true });
  ws["!cols"] = colunas.map((c) => ({ wch: c.largura }));
  const fim = XLSX.utils.decode_range(ws["!ref"] ?? "A1");
  colunas.forEach((c, col) => {
    if (!c.formato) return;
    for (let lin = 1; lin <= fim.e.r; lin++) {
      const cel = ws[XLSX.utils.encode_cell({ r: lin, c: col })];
      if (cel && (cel.t === "n" || cel.t === "d")) cel.z = c.formato;
    }
  });
  return ws;
}

/**
 * GET /admin/painel/exportar[?ano=AAAA] — livro financeiro em .xlsx (somente diretoria).
 * Abas: Resumo (totais e por mês), Por categoria e Lançamentos (com saldo acumulado).
 */
export async function GET(req: NextRequest) {
  const { supabase } = await exigirAdmin();
  const anoParam = req.nextUrl.searchParams.get("ano") ?? "";
  const ano = /^\d{4}$/.test(anoParam) ? anoParam : "";

  const lancamentos: { data: string; detalhes: string; valor: number; categoria: string; forma: string; origem: string; socio_id: string | null }[] = [];
  for (let de = 0; ; de += BLOCO) {
    let q = supabase
      .from("lancamentos")
      .select("data, detalhes, valor, categoria, forma, origem, socio_id")
      .order("data")
      .order("created_at")
      .range(de, de + BLOCO - 1);
    if (ano) q = q.gte("data", `${ano}-01-01`).lte("data", `${ano}-12-31`);
    const { data, error } = await q;
    if (error) return new NextResponse("Não foi possível ler o livro financeiro.", { status: 500 });
    lancamentos.push(...data.map((l) => ({ ...l, valor: Number(l.valor) })));
    if (data.length < BLOCO) break;
  }
  // Com ano escolhido, o saldo acumulado parte do que sobrou dos anos anteriores.
  let saldoAnterior = 0;
  for (let de = 0; ano; de += BLOCO) {
    const { data, error } = await supabase.from("lancamentos").select("valor").lt("data", `${ano}-01-01`).order("id").range(de, de + BLOCO - 1);
    if (error) return new NextResponse("Não foi possível ler o livro financeiro.", { status: 500 });
    saldoAnterior += data.reduce((s, l) => s + Number(l.valor), 0);
    if (data.length < BLOCO) break;
  }
  saldoAnterior = centavos(saldoAnterior);
  const { data: socios } = await supabase.from("socios").select("id, nome");
  const nomeSocio = new Map((socios ?? []).map((s) => [s.id, s.nome]));

  const entradas = centavos(lancamentos.filter((l) => l.valor > 0).reduce((s, l) => s + l.valor, 0));
  const saidas = centavos(-lancamentos.filter((l) => l.valor < 0).reduce((s, l) => s + l.valor, 0));
  const datas = lancamentos.map((l) => l.data);
  const dataBR = (d: string) => d.split("-").reverse().join("/");
  const periodo = ano ? `Ano de ${ano}` : datas.length ? `${dataBR(datas[0])} a ${dataBR(datas[datas.length - 1])}` : "Sem lançamentos";
  const comoData = (d: string) => new Date(`${d}T12:00:00`);

  // Resumo: totais + movimento por mês com saldo acumulado.
  const porMes = new Map<string, { e: number; s: number }>();
  for (const l of lancamentos) {
    const m = porMes.get(l.data.slice(0, 7)) ?? { e: 0, s: 0 };
    if (l.valor > 0) m.e += l.valor;
    else m.s -= l.valor;
    porMes.set(l.data.slice(0, 7), m);
  }
  let acumulado = saldoAnterior;
  const linhasMes = [...porMes].map(([m, { e, s }]) => {
    acumulado += e - s;
    return [`${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(0, 4)}`, centavos(e), centavos(s), centavos(e - s), centavos(acumulado)];
  });
  const resumo = planilha(
    [
      ["Livro financeiro — UMP Jóquei", null, null, null, null],
      ["Período", periodo, null, null, null],
      ["Gerado em", comoData(new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })), null, null, null],
      ["Lançamentos", lancamentos.length, null, null, null],
      ["Saldo anterior", saldoAnterior, null, null, null],
      ["Total de entradas", entradas, null, null, null],
      ["Total de saídas", saidas, null, null, null],
      ["Resultado do período", centavos(entradas - saidas), null, null, null],
      ["Saldo final", centavos(saldoAnterior + entradas - saidas), null, null, null],
      [null, null, null, null, null],
      ["Mês", "Entradas", "Saídas", "Saldo do mês", "Saldo acumulado"],
      ...linhasMes,
    ],
    [{ largura: 22 }, { largura: 18, formato: MOEDA }, { largura: 16, formato: MOEDA }, { largura: 16, formato: MOEDA }, { largura: 18, formato: MOEDA }],
  );
  // A linha "Gerado em" é data e a "Lançamentos" é contagem: corrige o formato da coluna B nelas.
  if (resumo.B3) resumo.B3.z = DATA;
  if (resumo.B4) resumo.B4.z = "0";

  // Por categoria: entradas e saídas de cada categoria.
  const porCategoria = new Map<string, { e: number; s: number }>();
  for (const l of lancamentos) {
    const c = porCategoria.get(l.categoria) ?? { e: 0, s: 0 };
    if (l.valor > 0) c.e += l.valor;
    else c.s -= l.valor;
    porCategoria.set(l.categoria, c);
  }
  const categorias = planilha(
    [
      ["Categoria", "Entradas", "Saídas", "Saldo"],
      ...[...porCategoria].sort((a, b) => b[1].e + b[1].s - (a[1].e + a[1].s)).map(([c, { e, s }]) => [c, centavos(e), centavos(s), centavos(e - s)]),
      ["Total", entradas, saidas, centavos(entradas - saidas)],
    ],
    [{ largura: 28 }, { largura: 16, formato: MOEDA }, { largura: 16, formato: MOEDA }, { largura: 16, formato: MOEDA }],
  );

  // Lançamentos, em ordem cronológica, com saldo acumulado.
  let saldo = saldoAnterior;
  const lista = planilha(
    [
      ["Data", "Detalhes", "ID do sócio", "Sócio", "Categoria", "Forma de pagamento", "Origem", "Entrada", "Saída", "Saldo acumulado"],
      ...lancamentos.map((l) => {
        saldo += l.valor;
        return [
          comoData(l.data),
          l.detalhes,
          l.socio_id ?? "",
          l.socio_id ? (nomeSocio.get(l.socio_id) ?? "") : "",
          l.categoria,
          l.forma,
          l.origem,
          l.valor > 0 ? l.valor : null,
          l.valor < 0 ? -l.valor : null,
          centavos(saldo),
        ];
      }),
    ],
    [
      { largura: 12, formato: DATA },
      { largura: 44 },
      { largura: 11 },
      { largura: 30 },
      { largura: 22 },
      { largura: 18 },
      { largura: 9 },
      { largura: 14, formato: MOEDA },
      { largura: 14, formato: MOEDA },
      { largura: 17, formato: MOEDA },
    ],
  );
  lista["!autofilter"] = { ref: lista["!ref"] ?? "A1" };

  const livro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(livro, resumo, "Resumo");
  XLSX.utils.book_append_sheet(livro, categorias, "Por categoria");
  XLSX.utils.book_append_sheet(livro, lista, "Lançamentos");
  const buffer = XLSX.write(livro, { type: "buffer", bookType: "xlsx", cellDates: true });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="tesouraria-ump-${ano || "completo"}-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
