import ExcelJS from "exceljs";
import { NextResponse, type NextRequest } from "next/server";
import { exigirAdmin } from "@/lib/auth";

const MOEDA = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
/** Lê em blocos para não esbarrar no limite de linhas por consulta do Supabase. */
const BLOCO = 1000;

// Cores da UMP (ARGB).
const MARINHO = "FF0B1033";
const AZUL = "FF0027CA";
const AZUL_CLARO = "FFE8ECFF";
const ZEBRA = "FFF5F6FA";
const LINHA = "FFE3E5EC";
const CINZA = "FF6B7080";
const VERDE = "FF0F7A4A";
const VERMELHO = "FFB42318";

/** Arredonda para centavos (somas em ponto flutuante deixam resíduos como 33300.2099…). */
const centavos = (v: number) => Math.round(v * 100) / 100;
const preencher = (cor: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb: cor } });
const fina = (cor = LINHA): Partial<ExcelJS.Border> => ({ style: "thin", color: { argb: cor } });

type Lancamento = { data: string; detalhes: string; valor: number; categoria: string; forma: string; origem: string; socio_id: string | null };

/** Linha de cabeçalho de tabela: fundo marinho, texto branco em negrito; colunas de valor alinhadas à direita. */
function cabecalho(ws: ExcelJS.Worksheet, linha: number, textos: string[], primeiraCol: number, numericasDe: number) {
  const r = ws.getRow(linha);
  textos.forEach((t, i) => {
    const c = r.getCell(primeiraCol + i);
    c.value = t;
    c.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    c.fill = preencher(MARINHO);
    c.alignment = { vertical: "middle", horizontal: i >= numericasDe ? "right" : "left", indent: 1 };
  });
  r.height = 22;
}

/** Linhas de dados com zebra, borda inferior fina e formato de moeda nas colunas numéricas. */
function corpo(ws: ExcelJS.Worksheet, inicio: number, dados: (string | number | Date | null)[][], primeiraCol: number, formatos: (string | undefined)[]) {
  dados.forEach((valores, k) => {
    const r = ws.getRow(inicio + k);
    valores.forEach((v, i) => {
      const c = r.getCell(primeiraCol + i);
      c.value = v;
      c.font = { size: 10 };
      if (formatos[i]) c.numFmt = formatos[i]!;
      c.alignment = { vertical: "middle", horizontal: typeof v === "number" ? "right" : "left", indent: 1 };
      c.border = { bottom: fina() };
      if (k % 2 === 1) c.fill = preencher(ZEBRA);
    });
    r.height = 18;
  });
}

/** Linha de total: negrito, fundo azul-claro e borda superior em azul. */
function total(ws: ExcelJS.Worksheet, linha: number, valores: (string | number | null)[], primeiraCol: number) {
  const r = ws.getRow(linha);
  valores.forEach((v, i) => {
    const c = r.getCell(primeiraCol + i);
    c.value = v;
    c.font = { bold: true, size: 10, color: { argb: MARINHO } };
    if (typeof v === "number") c.numFmt = MOEDA;
    c.fill = preencher(AZUL_CLARO);
    c.alignment = { vertical: "middle", horizontal: typeof v === "number" ? "right" : "left", indent: 1 };
    c.border = { top: { style: "medium", color: { argb: AZUL } } };
  });
  r.height = 22;
}

/** Título de seção: texto pequeno em azul, maiúsculo, com linha azul embaixo na largura da tabela. */
function secao(ws: ExcelJS.Worksheet, linha: number, texto: string, deCol: number, ateCol: number) {
  for (let col = deCol; col <= ateCol; col++) {
    const c = ws.getRow(linha).getCell(col);
    if (col === deCol) {
      c.value = texto.toUpperCase();
      c.font = { bold: true, size: 9, color: { argb: AZUL } };
    }
    c.border = { bottom: { style: "medium", color: { argb: AZUL } } };
  }
  ws.getRow(linha).height = 20;
}

/** Título da aba (nome grande + linha de contexto em cinza). */
function titulo(ws: ExcelJS.Worksheet, texto: string, contexto: string) {
  ws.getCell("B2").value = texto;
  ws.getCell("B2").font = { bold: true, size: 18, color: { argb: MARINHO } };
  ws.getRow(2).height = 30;
  ws.getCell("B3").value = contexto;
  ws.getCell("B3").font = { size: 10, color: { argb: CINZA } };
}

function configurarPagina(ws: ExcelJS.Worksheet, retrato = true, umaPagina = false) {
  ws.views = [{ showGridLines: false }];
  ws.pageSetup = { orientation: retrato ? "portrait" : "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: umaPagina ? 1 : 0, paperSize: 9, horizontalCentered: true };
  ws.getColumn(1).width = 2; // margem
}

/**
 * GET /admin/painel/exportar[?ano=AAAA] — livro financeiro em .xlsx (somente diretoria).
 * Abas: Resumo (saldo anterior, entradas, saídas, saldo final e movimento por mês), Por categoria e Lançamentos.
 */
export async function GET(req: NextRequest) {
  const { supabase } = await exigirAdmin();
  const anoParam = req.nextUrl.searchParams.get("ano") ?? "";
  const ano = /^\d{4}$/.test(anoParam) ? anoParam : "";

  const lancamentos: Lancamento[] = [];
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
  const resultado = centavos(entradas - saidas);
  const saldoFinal = centavos(saldoAnterior + resultado);
  const dataBR = (d: string) => d.split("-").reverse().join("/");
  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const periodo = ano ? `Ano de ${ano}` : lancamentos.length ? `${dataBR(lancamentos[0].data)} a ${dataBR(lancamentos[lancamentos.length - 1].data)}` : "Sem lançamentos";
  const contexto = `${periodo}   ·   ${lancamentos.length} lançamentos   ·   Gerado em ${hoje}`;

  const livro = new ExcelJS.Workbook();
  livro.creator = "UMP Jóquei";
  livro.created = new Date();

  // ───────── Resumo ─────────
  const resumo = livro.addWorksheet("Resumo");
  configurarPagina(resumo, true, true);
  [18, 16, 16, 16, 18].forEach((w, i) => (resumo.getColumn(i + 2).width = w));
  titulo(resumo, "Livro financeiro", `UMP Jóquei · Tesouraria   ·   ${contexto}`);

  secao(resumo, 5, "Resumo do período", 2, 6);
  const contas: [string, number, string?][] = [
    ...(ano ? [["Saldo anterior", saldoAnterior] as [string, number]] : []),
    ["(+) Entradas", entradas, VERDE],
    ["(−) Saídas", saidas, VERMELHO],
    ["(=) Resultado do período", resultado],
  ];
  let lin = 6;
  for (const [rotulo, valor, cor] of contas) {
    resumo.mergeCells(lin, 2, lin, 5);
    const r = resumo.getRow(lin);
    r.getCell(2).value = rotulo;
    r.getCell(2).font = { size: 11 };
    r.getCell(2).alignment = { vertical: "middle", indent: 1 };
    const v = r.getCell(6);
    v.value = valor;
    v.numFmt = MOEDA;
    v.font = { size: 11, color: cor ? { argb: cor } : undefined };
    v.alignment = { vertical: "middle", horizontal: "right", indent: 1 };
    for (let col = 2; col <= 6; col++) r.getCell(col).border = { bottom: fina() };
    r.height = 20;
    lin++;
  }
  // Saldo final em destaque.
  resumo.mergeCells(lin, 2, lin, 5);
  const sf = resumo.getRow(lin);
  sf.getCell(2).value = "Saldo final";
  sf.getCell(6).value = saldoFinal;
  sf.getCell(6).numFmt = MOEDA;
  for (let col = 2; col <= 6; col++) {
    const c = sf.getCell(col);
    c.fill = preencher(AZUL_CLARO);
    c.font = { bold: true, size: 13, color: { argb: MARINHO } };
    c.alignment = { vertical: "middle", horizontal: col === 6 ? "right" : "left", indent: 1 };
    c.border = { top: { style: "medium", color: { argb: AZUL } } };
  }
  sf.height = 26;
  lin += 2;

  // Movimento por mês.
  const porMes = new Map<string, { e: number; s: number }>();
  for (const l of lancamentos) {
    const m = porMes.get(l.data.slice(0, 7)) ?? { e: 0, s: 0 };
    if (l.valor > 0) m.e += l.valor;
    else m.s -= l.valor;
    porMes.set(l.data.slice(0, 7), m);
  }
  let acumulado = saldoAnterior;
  const meses = [...porMes].map(([m, { e, s }]) => {
    acumulado += e - s;
    return [`${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(0, 4)}`, centavos(e), centavos(s), centavos(e - s), centavos(acumulado)];
  });
  secao(resumo, lin, "Movimento por mês", 2, 6);
  cabecalho(resumo, lin + 1, ["Mês", "Entradas", "Saídas", "Resultado", "Saldo acumulado"], 2, 1);
  corpo(resumo, lin + 2, meses, 2, [undefined, MOEDA, MOEDA, MOEDA, MOEDA]);
  lin = lin + 2 + meses.length;
  total(resumo, lin, ["Total", entradas, saidas, resultado, saldoFinal], 2);
  lin += 2;
  const nota = resumo.getCell(lin, 2);
  nota.value = ano
    ? "Resultado = entradas − saídas do mês. O saldo acumulado começa no saldo anterior (anos anteriores)."
    : "Resultado = entradas − saídas do mês. O saldo acumulado considera todo o livro.";
  nota.font = { italic: true, size: 9, color: { argb: CINZA } };

  // ───────── Por categoria ─────────
  const cat = livro.addWorksheet("Por categoria");
  configurarPagina(cat);
  [30, 16, 16, 16].forEach((w, i) => (cat.getColumn(i + 2).width = w));
  titulo(cat, "Por categoria", contexto);
  const porCategoria = new Map<string, { e: number; s: number }>();
  for (const l of lancamentos) {
    const c = porCategoria.get(l.categoria) ?? { e: 0, s: 0 };
    if (l.valor > 0) c.e += l.valor;
    else c.s -= l.valor;
    porCategoria.set(l.categoria, c);
  }
  const categorias = [...porCategoria]
    .sort((a, b) => b[1].e + b[1].s - (a[1].e + a[1].s))
    .map(([c, { e, s }]) => [c, centavos(e), centavos(s), centavos(e - s)]);
  cabecalho(cat, 5, ["Categoria", "Entradas", "Saídas", "Saldo"], 2, 1);
  corpo(cat, 6, categorias, 2, [undefined, MOEDA, MOEDA, MOEDA]);
  total(cat, 6 + categorias.length, ["Total", entradas, saidas, resultado], 2);
  cat.views = [{ state: "frozen", ySplit: 5, showGridLines: false }];

  // ───────── Lançamentos ─────────
  const lc = livro.addWorksheet("Lançamentos");
  configurarPagina(lc, false);
  [12, 40, 10, 36, 16, 12, 9, 14, 14, 17].forEach((w, i) => (lc.getColumn(i + 2).width = w));
  titulo(lc, "Lançamentos", contexto);
  let saldo = saldoAnterior;
  const linhas = lancamentos.map((l) => {
    saldo += l.valor;
    return [
      new Date(`${l.data}T12:00:00Z`),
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
  });
  cabecalho(lc, 5, ["Data", "Detalhes", "ID sócio", "Sócio", "Categoria", "Forma", "Origem", "Entrada", "Saída", "Saldo acumulado"], 2, 7);
  corpo(lc, 6, linhas, 2, ["dd/mm/yyyy", undefined, undefined, undefined, undefined, undefined, undefined, MOEDA, MOEDA, MOEDA]);
  lc.autoFilter = { from: { row: 5, column: 2 }, to: { row: 5 + linhas.length, column: 11 } };
  lc.views = [{ state: "frozen", ySplit: 5, showGridLines: false }];
  lc.pageSetup.printTitlesRow = "5:5";

  const buffer = await livro.xlsx.writeBuffer();
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="tesouraria-ump-${ano || "completo"}-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
