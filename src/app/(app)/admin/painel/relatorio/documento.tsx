import {
  Circle,
  Document,
  G,
  Image,
  Line,
  Page,
  Path,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import type { Grupo, Livro } from "@/lib/livro";

// ───────── Identidade ─────────
export const COR = {
  marinho: "#0B1033",
  azul: "#0027CA",
  azulSuave: "#8FA2FF",
  azulClaro: "#E8ECFF",
  laranja: "#FF6600",
  verde: "#0F7A4A",
  vermelho: "#B42318",
  texto: "#1B1F2E",
  suave: "#5B6070",
  linha: "#E3E5EC",
  fundo: "#F5F6FA",
};
/** Paleta das fatias (categorias), em ordem de importância. */
const SERIE = [
  "#0027CA",
  "#FF6600",
  "#0F7A4A",
  "#6F8BFF",
  "#F2A33A",
  "#8B5CF6",
  "#9AA0AE",
];

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const moeda = (v: number) => brl.format(v).replace(/\u00a0/g, " ");
/** Valores de eixo: "R$ 1,2 mil". */
const compacto = (v: number) =>
  Math.abs(v) >= 1000
    ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`
    : `R$ ${Math.round(v)}`;
const pct = (v: number, total: number) =>
  total
    ? `${((v / total) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`
    : "0%";

const W = 595.28;
const MARGEM = 48;
const UTIL = W - 2 * MARGEM;

/** Arcos concêntricos da capa, reaproveitados como grafismo nas páginas internas. */
function Arcos({ largura, altura, cx, cy, raios, cor, opacidade, destaque }: { largura: number; altura: number; cx: number; cy: number; raios: number[]; cor: string; opacidade: number; destaque?: number }) {
  return (
    <Svg width={largura} height={altura}>
      {raios.map((r, i) => (
        <Circle key={r} cx={cx} cy={cy} r={r} stroke={cor} strokeWidth={i === destaque ? 1.2 : 0.6} strokeOpacity={i === destaque ? Math.min(1, opacidade * 2) : opacidade} fill="none" />
      ))}
    </Svg>
  );
}

const s = StyleSheet.create({
  pagina: {
    fontFamily: "Inter",
    fontSize: 9.5,
    color: COR.texto,
    paddingTop: 190,
    paddingBottom: 64,
    paddingHorizontal: MARGEM,
    backgroundColor: "#FFFFFF",
  },
  cabecalho: {
    position: "absolute",
    top: 30,
    left: MARGEM,
    right: MARGEM,
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 12,
    borderBottomWidth: 0.75,
    borderBottomColor: "#2A3163",
  },
  rodape: {
    position: "absolute",
    bottom: 28,
    left: MARGEM,
    right: MARGEM,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: COR.suave,
  },
  secao: { marginBottom: 18 },
  num: {
    fontFamily: "InterDisplay",
    fontWeight: 600,
    fontSize: 9,
    color: COR.laranja,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  titulo: {
    fontFamily: "InterDisplay",
    fontWeight: 700,
    fontSize: 24,
    color: "#FFFFFF",
    letterSpacing: -0.4,
  },
  sub: { fontSize: 9.5, color: "#C9CEE8", marginTop: 4, lineHeight: 1.45 },
  bloco: { marginBottom: 22 },
  rotuloBloco: {
    fontFamily: "Inter",
    fontWeight: 600,
    fontSize: 10.5,
    color: COR.marinho,
    marginBottom: 2,
  },
  detalheBloco: { fontSize: 8, color: COR.suave, marginBottom: 10 },
});

// ───────── Estrutura das páginas ─────────
/** Cabeçalho sobre a faixa marinho: emblema claro, nome e período. */
function Cabecalho({ periodo, emblema }: { periodo: string; emblema: Buffer }) {
  return (
    <View style={s.cabecalho} fixed>
      {/* eslint-disable-next-line jsx-a11y/alt-text -- Image do react-pdf, não é <img> */}
      <Image src={emblema} style={{ width: 9, height: 16, marginRight: 8 }} />
      <Text style={{ fontWeight: 600, fontSize: 8.5, color: "#FFFFFF" }}>UMP Jóquei</Text>
      <Text style={{ fontSize: 8.5, color: COR.azulSuave, marginHorizontal: 5 }}>·</Text>
      <Text style={{ fontSize: 8.5, color: COR.azulSuave }}>Relatório financeiro</Text>
      <Text style={{ marginLeft: "auto", fontSize: 8.5, color: COR.azulSuave }}>{periodo}</Text>
    </View>
  );
}

function Rodape({ gerado }: { gerado: string }) {
  return (
    <View style={s.rodape} fixed>
      <Text>Documento interno da tesouraria · gerado em {gerado}</Text>
      <Text
        render={({ pageNumber, totalPages }) =>
          `${pageNumber - 1} de ${totalPages - 1}`
        }
      />
    </View>
  );
}

/** Faixa marinho no topo da página (como a capa): número em laranja, título, subtítulo e os arcos no canto. */
function TituloSecao({ numero, titulo, sub }: { numero: string; titulo: string; sub: string }) {
  return (
    // `fixed`: se a seção continuar em outra página, a faixa (e o cabeçalho branco sobre ela) se repete.
    <View fixed style={{ position: "absolute", top: 0, left: 0, width: W, height: 158, backgroundColor: COR.marinho }}>
      <View style={{ position: "absolute", top: 0, left: 0 }}>
        <Arcos largura={W} altura={158} cx={W + 30} cy={20} raios={[60, 110, 160, 210]} cor={COR.azul} opacidade={0.55} destaque={2} />
      </View>
      <View style={{ position: "absolute", left: MARGEM, right: 150, top: 76 }}>
        <Text style={s.num}>{numero}</Text>
        <Text style={s.titulo}>{titulo}</Text>
        <Text style={s.sub}>{sub}</Text>
      </View>
      <View style={{ position: "absolute", left: 0, bottom: 0, width: W, height: 3, backgroundColor: COR.laranja }} />
    </View>
  );
}

function Bloco({
  titulo,
  detalhe,
  children,
  wrap = false,
  ultimo = false,
}: {
  titulo: string;
  detalhe?: string;
  children: React.ReactNode;
  wrap?: boolean;
  /** Último bloco da página: sem margem inferior (a margem sozinha abriria uma página em branco). */
  ultimo?: boolean;
}) {
  return (
    <View style={ultimo ? [s.bloco, { marginBottom: 0 }] : s.bloco} wrap={wrap}>
      <Text style={s.rotuloBloco}>{titulo}</Text>
      {detalhe ? (
        <Text style={s.detalheBloco}>{detalhe}</Text>
      ) : (
        <View style={{ height: 8 }} />
      )}
      {children}
    </View>
  );
}

// ───────── Capa ─────────
function Capa({
  livro,
  gerado,
  emblema,
}: {
  livro: Livro;
  gerado: string;
  emblema: Buffer;
}) {
  const H = 841.89;
  const kpis = [
    { rotulo: "Entradas", valor: livro.entradas },
    { rotulo: "Saídas", valor: livro.saidas },
    { rotulo: "Saldo final", valor: livro.saldoFinal },
  ];
  return (
    <Page
      size="A4"
      style={{
        backgroundColor: COR.marinho,
        fontFamily: "Inter",
        color: "#FFFFFF",
      }}
    >
      {/* Grafismo: arcos concêntricos finos, discretos. O Svg fica numa View absoluta (sozinho ele ocupa o fluxo e empurra a capa para a página seguinte). */}
      <View
        style={{ position: "absolute", top: 0, left: 0, width: W, height: H }}
      >
        <Svg width={W} height={H}>
          {[120, 190, 260, 330, 400].map((r, i) => (
            <Circle
              key={r}
              cx={W + 40}
              cy={250}
              r={r}
              stroke={COR.azul}
              strokeWidth={i === 2 ? 1.4 : 0.6}
              strokeOpacity={i === 2 ? 0.9 : 0.45}
              fill="none"
            />
          ))}
          <Circle cx={W + 40 - 260} cy={250} r={4} fill={COR.laranja} />
          <Rect x={0} y={H - 6} width={W} height={6} fill={COR.laranja} />
        </Svg>
      </View>

      <View
        style={{
          position: "absolute",
          top: 56,
          left: 56,
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        {/* eslint-disable-next-line jsx-a11y/alt-text -- Image do react-pdf, não é <img> */}
        <Image
          src={emblema}
          style={{ width: 20, height: 36, marginRight: 12 }}
        />
        <View>
          <Text
            style={{
              fontFamily: "InterDisplay",
              fontWeight: 700,
              fontSize: 13,
              letterSpacing: 0.4,
            }}
          >
            UMP Jóquei
          </Text>
          <Text style={{ fontSize: 8.5, color: COR.azulSuave, marginTop: 2 }}>
            União de Mocidade Presbiteriana
          </Text>
        </View>
      </View>

      <View style={{ position: "absolute", top: 330, left: 56, right: 120 }}>
        <Text
          style={{
            fontWeight: 600,
            fontSize: 9,
            letterSpacing: 2.4,
            color: COR.laranja,
          }}
        >
          RELATÓRIO FINANCEIRO
        </Text>
        <Text
          style={{
            fontFamily: "InterDisplay",
            fontWeight: 700,
            fontSize: 46,
            letterSpacing: -1.2,
            lineHeight: 1.05,
            marginTop: 14,
          }}
        >
          Prestação{"\n"}de contas
        </Text>
        <Text
          style={{
            fontFamily: "InterDisplay",
            fontWeight: 600,
            fontSize: 22,
            color: COR.azulSuave,
            marginTop: 16,
          }}
        >
          {livro.ano ? `Ano de ${livro.ano}` : livro.periodo}
        </Text>
        <Text
          style={{
            fontSize: 10,
            color: "#C9CEE8",
            marginTop: 18,
            lineHeight: 1.5,
            maxWidth: 330,
          }}
        >
          Movimento do livro da tesouraria: entradas, saídas, evolução do saldo
          e composição por categoria, forma de pagamento e sócio.
        </Text>
      </View>

      <View
        style={{
          position: "absolute",
          left: 56,
          right: 56,
          bottom: 120,
          flexDirection: "row",
          borderTopWidth: 0.75,
          borderTopColor: "#2A3163",
          paddingTop: 20,
        }}
      >
        {kpis.map((k, i) => (
          <View
            key={k.rotulo}
            style={{
              flex: 1,
              paddingLeft: i ? 18 : 0,
              borderLeftWidth: i ? 0.75 : 0,
              borderLeftColor: "#2A3163",
            }}
          >
            <Text
              style={{
                fontSize: 8,
                color: COR.azulSuave,
                letterSpacing: 1,
                marginBottom: 6,
              }}
            >
              {k.rotulo.toUpperCase()}
            </Text>
            <Text
              style={{
                fontFamily: "InterDisplay",
                fontWeight: 600,
                fontSize: 17,
                color: i === 2 ? COR.laranja : "#FFFFFF",
              }}
            >
              {moeda(k.valor)}
            </Text>
          </View>
        ))}
      </View>

      <View
        style={{
          position: "absolute",
          left: 56,
          right: 56,
          bottom: 48,
          fontSize: 8,
          color: "#8E95BA",
        }}
      >
        <Text>
          {livro.lancamentos.length} lançamentos · gerado em {gerado}
        </Text>
      </View>
    </Page>
  );
}

// ───────── Componentes de dados ─────────
function Kpis({ livro }: { livro: Livro }) {
  const itens = [
    ...(livro.ano
      ? [
          {
            rotulo: "Saldo anterior",
            valor: livro.saldoAnterior,
            cor: COR.texto,
          },
        ]
      : []),
    { rotulo: "Entradas", valor: livro.entradas, cor: COR.verde },
    { rotulo: "Saídas", valor: livro.saidas, cor: COR.vermelho },
    {
      rotulo: "Resultado",
      valor: livro.resultado,
      cor: livro.resultado < 0 ? COR.vermelho : COR.texto,
    },
  ];
  return (
    <View style={{ marginBottom: 24 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {itens.map((k) => (
          <View
            key={k.rotulo}
            style={{
              flex: 1,
              backgroundColor: COR.fundo,
              borderRadius: 6,
              padding: 12,
            }}
          >
            <Text
              style={{ fontSize: 7.5, color: COR.suave, letterSpacing: 0.8 }}
            >
              {k.rotulo.toUpperCase()}
            </Text>
            <Text
              style={{
                fontFamily: "InterDisplay",
                fontWeight: 600,
                fontSize: 14,
                color: k.cor,
                marginTop: 6,
              }}
            >
              {moeda(k.valor)}
            </Text>
          </View>
        ))}
      </View>
      <View
        style={{
          marginTop: 8,
          backgroundColor: COR.marinho,
          borderRadius: 6,
          paddingVertical: 14,
          paddingHorizontal: 16,
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <View>
          <Text
            style={{ fontSize: 7.5, color: COR.azulSuave, letterSpacing: 0.8 }}
          >
            SALDO FINAL
          </Text>
          <Text style={{ fontSize: 8.5, color: "#C9CEE8", marginTop: 3 }}>
            {livro.ano
              ? "Saldo anterior + entradas − saídas"
              : "Entradas − saídas de todo o livro"}
          </Text>
        </View>
        <Text
          style={{
            marginLeft: "auto",
            fontFamily: "InterDisplay",
            fontWeight: 700,
            fontSize: 22,
            color: "#FFFFFF",
          }}
        >
          {moeda(livro.saldoFinal)}
        </Text>
      </View>
    </View>
  );
}

function Destaques({ livro }: { livro: Livro }) {
  const m = livro.meses;
  if (!m.length) return null;
  const maiorEntrada = [...m].sort((a, b) => b.entradas - a.entradas)[0];
  const maiorSaida = [...m].sort((a, b) => b.saidas - a.saidas)[0];
  const negativos = m.filter((x) => x.resultado < 0).length;
  const catSaida = [...livro.categorias].sort((a, b) => b.saidas - a.saidas)[0];
  const catEntrada = [...livro.categorias].sort(
    (a, b) => b.entradas - a.entradas,
  )[0];
  const itens = [
    [
      "Maior entrada mensal",
      `${maiorEntrada.rotulo} · ${moeda(maiorEntrada.entradas)}`,
    ],
    [
      "Maior saída mensal",
      `${maiorSaida.rotulo} · ${moeda(maiorSaida.saidas)}`,
    ],
    ["Meses com resultado negativo", `${negativos} de ${m.length}`],
    [
      "Principal origem das entradas",
      `${catEntrada.chave} · ${pct(catEntrada.entradas, livro.entradas)}`,
    ],
    [
      "Principal destino das saídas",
      `${catSaida.chave} · ${pct(catSaida.saidas, livro.saidas)}`,
    ],
  ];
  return (
    <Bloco titulo="Destaques do período" ultimo>
      {itens.map(([r, v], i) => (
        <View
          key={r}
          style={{
            flexDirection: "row",
            paddingVertical: 6,
            borderTopWidth: i ? 0.5 : 0,
            borderTopColor: COR.linha,
          }}
        >
          <Text style={{ color: COR.suave }}>{r}</Text>
          <Text style={{ marginLeft: "auto", fontWeight: 600 }}>{v}</Text>
        </View>
      ))}
    </Bloco>
  );
}

/** Escala "bonita" para o eixo Y (passos de 1, 2 ou 5 × 10ⁿ). */
function escala(max: number, passos = 4) {
  if (max <= 0) return { topo: 1, passo: 1 };
  const bruto = max / passos;
  const p10 = 10 ** Math.floor(Math.log10(bruto));
  const passo =
    [1, 2, 2.5, 5, 10].map((m) => m * p10).find((x) => x >= bruto) ?? 10 * p10;
  return { topo: passo * Math.ceil(max / passo), passo };
}

function Legenda({ itens }: { itens: [string, string][] }) {
  return (
    <View style={{ flexDirection: "row", gap: 14, marginBottom: 8 }}>
      {itens.map(([cor, rotulo]) => (
        <View
          key={rotulo}
          style={{ flexDirection: "row", alignItems: "center" }}
        >
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 2,
              backgroundColor: cor,
              marginRight: 5,
            }}
          />
          <Text style={{ fontSize: 8, color: COR.suave }}>{rotulo}</Text>
        </View>
      ))}
    </View>
  );
}

/** Barras agrupadas: entradas × saídas por mês. */
function BarrasMensais({ livro }: { livro: Livro }) {
  const m = livro.meses;
  const Hg = 190;
  const esq = 54;
  const base = Hg - 22;
  const larg = UTIL - esq;
  const { topo, passo } = escala(
    Math.max(1, ...m.map((x) => Math.max(x.entradas, x.saidas))),
  );
  const y = (v: number) => base - (v / topo) * (base - 8);
  const slot = larg / Math.max(1, m.length);
  const barra = Math.min(12, slot * 0.32);
  const cada = Math.ceil(m.length / 12); // no máximo ~12 rótulos no eixo X
  const linhas = Array.from(
    { length: Math.round(topo / passo) + 1 },
    (_, i) => i * passo,
  );
  return (
    <View>
      <Legenda
        itens={[
          [COR.azul, "Entradas"],
          [COR.laranja, "Saídas"],
        ]}
      />
      <Svg width={UTIL} height={Hg}>
        {linhas.map((v) => (
          <G key={v}>
            <Line
              x1={esq}
              x2={UTIL}
              y1={y(v)}
              y2={y(v)}
              stroke={v === 0 ? "#B8BCC8" : COR.linha}
              strokeWidth={v === 0 ? 0.8 : 0.5}
            />
            <Text
              x={esq - 6}
              y={y(v) + 2.5}
              style={{ fontSize: 6.5, fontFamily: "Inter" }}
              fill={COR.suave}
              textAnchor="end"
            >
              {compacto(v)}
            </Text>
          </G>
        ))}
        {m.map((x, i) => {
          const cx = esq + slot * i + slot / 2;
          return (
            <G key={x.mes}>
              <Rect
                x={cx - barra - 1}
                y={y(x.entradas)}
                width={barra}
                height={base - y(x.entradas)}
                fill={COR.azul}
                rx={1.5}
              />
              <Rect
                x={cx + 1}
                y={y(x.saidas)}
                width={barra}
                height={base - y(x.saidas)}
                fill={COR.laranja}
                rx={1.5}
              />
              {i % cada === 0 && (
                <Text
                  x={cx}
                  y={base + 13}
                  style={{ fontSize: 6.5, fontFamily: "Inter" }}
                  fill={COR.suave}
                  textAnchor="middle"
                >
                  {x.curto}
                </Text>
              )}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

/** Linha com área: saldo acumulado mês a mês. */
function LinhaSaldo({ livro }: { livro: Livro }) {
  const m = livro.meses;
  const Hg = 300;
  const esq = 54;
  const base = Hg - 22;
  const larg = UTIL - esq - 24;
  const valores = [livro.saldoAnterior, ...m.map((x) => x.acumulado)];
  const min = Math.min(0, ...valores);
  const { topo, passo } = escala(Math.max(1, ...valores) - min);
  const piso = min < 0 ? -escala(-min).topo : 0;
  const alto = Math.max(topo, passo) + (piso < 0 ? -piso : 0);
  const y = (v: number) => base - ((v - piso) / alto) * (base - 10);
  const x = (i: number) =>
    esq + 6 + (m.length > 1 ? (i / (m.length - 1)) * larg : larg / 2);
  const pontos = m.map((p, i) => [x(i), y(p.acumulado)] as const);
  const linha = pontos
    .map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`)
    .join(" ");
  const area = pontos.length
    ? `${linha} L${pontos[pontos.length - 1][0].toFixed(1)},${y(Math.max(piso, 0)).toFixed(1)} L${pontos[0][0].toFixed(1)},${y(Math.max(piso, 0)).toFixed(1)} Z`
    : "";
  const marcas = Array.from(
    { length: Math.round(alto / passo) + 1 },
    (_, i) => piso + i * passo,
  ).filter((v) => v <= piso + alto + 0.01);
  const cada = Math.ceil(m.length / 12);
  const maior = m.reduce((a, b) => (b.acumulado > a.acumulado ? b : a), m[0]);
  return (
    <Svg width={UTIL} height={Hg}>
      {marcas.map((v) => (
        <G key={v}>
          <Line
            x1={esq}
            x2={UTIL}
            y1={y(v)}
            y2={y(v)}
            stroke={v === 0 ? "#B8BCC8" : COR.linha}
            strokeWidth={v === 0 ? 0.8 : 0.5}
          />
          <Text
            x={esq - 6}
            y={y(v) + 2.5}
            style={{ fontSize: 6.5, fontFamily: "Inter" }}
            fill={COR.suave}
            textAnchor="end"
          >
            {compacto(v)}
          </Text>
        </G>
      ))}
      {area && <Path d={area} fill={COR.azul} fillOpacity={0.1} />}
      {linha && (
        <Path
          d={linha}
          stroke={COR.azul}
          strokeWidth={1.8}
          fill="none"
          strokeLinejoin="round"
        />
      )}
      {pontos.map(([a, b], i) => (
        <Circle
          key={m[i].mes}
          cx={a}
          cy={b}
          r={m[i] === maior || i === pontos.length - 1 ? 3 : 1.6}
          fill={i === pontos.length - 1 ? COR.laranja : COR.azul}
        />
      ))}
      {m.map((p, i) =>
        // O último mês sempre aparece; o rótulo regular colado nele é pulado para não encavalar.
        (i % cada === 0 && m.length - 1 - i >= cada) || i === m.length - 1 ? (
          <Text
            key={p.mes}
            x={x(i)}
            y={base + 13}
            style={{ fontSize: 6.5, fontFamily: "Inter" }}
            fill={COR.suave}
            textAnchor="middle"
          >
            {p.curto}
          </Text>
        ) : null,
      )}
      {maior && (
        <Text
          x={x(m.indexOf(maior))}
          y={y(maior.acumulado) - 7}
          style={{ fontSize: 7, fontFamily: "Inter" }}
          fill={COR.azul}
          textAnchor="middle"
        >
          {moeda(maior.acumulado)}
        </Text>
      )}
    </Svg>
  );
}

/** Leitura do gráfico de saldo: ponto mais alto, mais baixo e onde o período terminou. */
function MarcosSaldo({ livro }: { livro: Livro }) {
  const m = livro.meses;
  if (!m.length) return null;
  const maior = m.reduce((a, b) => (b.acumulado > a.acumulado ? b : a));
  const menor = m.reduce((a, b) => (b.acumulado < a.acumulado ? b : a));
  const ultimo = m[m.length - 1];
  const itens = [
    { rotulo: "Maior saldo", valor: maior.acumulado, mes: maior.rotulo, cor: COR.azul },
    { rotulo: "Menor saldo", valor: menor.acumulado, mes: menor.rotulo, cor: menor.acumulado < 0 ? COR.vermelho : COR.texto },
    { rotulo: "Saldo final", valor: ultimo.acumulado, mes: ultimo.rotulo, cor: COR.laranja },
  ];
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {itens.map((k) => (
        <View key={k.rotulo} style={{ flex: 1, backgroundColor: COR.fundo, borderRadius: 6, padding: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: k.cor, marginRight: 6 }} />
            <Text style={{ fontSize: 7.5, color: COR.suave, letterSpacing: 0.8 }}>{k.rotulo.toUpperCase()}</Text>
          </View>
          <Text style={{ fontFamily: "InterDisplay", fontWeight: 600, fontSize: 16, color: COR.marinho, marginTop: 8 }}>{moeda(k.valor)}</Text>
          <Text style={{ fontSize: 8.5, color: COR.suave, marginTop: 3 }}>{k.mes}</Text>
        </View>
      ))}
    </View>
  );
}

function TabelaMensal({ livro }: { livro: Livro }) {
  const cols = [
    { t: "Mês", w: 1.3, a: "left" as const },
    { t: "Entradas", w: 1, a: "right" as const },
    { t: "Saídas", w: 1, a: "right" as const },
    { t: "Resultado", w: 1, a: "right" as const },
    { t: "Saldo", w: 1.1, a: "right" as const },
  ];
  const celula = (txt: string, i: number, st: object = {}) => (
    <Text key={i} style={{ flex: cols[i].w, textAlign: cols[i].a, ...st }}>
      {txt}
    </Text>
  );
  return (
    <View style={{ fontSize: 8.5 }}>
      <View
        style={{
          flexDirection: "row",
          backgroundColor: COR.marinho,
          color: "#FFFFFF",
          paddingVertical: 6,
          paddingHorizontal: 8,
          borderRadius: 3,
          fontWeight: 600,
        }}
      >
        {cols.map((c, i) => celula(c.t, i))}
      </View>
      {livro.meses.map((m, k) => (
        <View
          key={m.mes}
          wrap={false}
          style={{
            flexDirection: "row",
            paddingVertical: 5,
            paddingHorizontal: 8,
            backgroundColor: k % 2 ? COR.fundo : "#FFFFFF",
          }}
        >
          {celula(m.rotulo, 0)}
          {celula(moeda(m.entradas), 1)}
          {celula(moeda(m.saidas), 2)}
          {celula(
            moeda(m.resultado),
            3,
            m.resultado < 0 ? { color: COR.vermelho } : {},
          )}
          {celula(moeda(m.acumulado), 4, { fontWeight: 600 })}
        </View>
      ))}
      <View
        wrap={false}
        style={{
          flexDirection: "row",
          paddingVertical: 7,
          paddingHorizontal: 8,
          backgroundColor: COR.azulClaro,
          borderTopWidth: 1.2,
          borderTopColor: COR.azul,
          fontWeight: 600,
          color: COR.marinho,
        }}
      >
        {celula("Total", 0)}
        {celula(moeda(livro.entradas), 1)}
        {celula(moeda(livro.saidas), 2)}
        {celula(moeda(livro.resultado), 3)}
        {celula(moeda(livro.saldoFinal), 4)}
      </View>
    </View>
  );
}

/** Rosca + legenda com valor e participação (até 6 fatias + "Outras"). */
function Rosca({
  grupos,
  campo,
  titulo,
}: {
  grupos: Grupo[];
  campo: "entradas" | "saidas";
  titulo: string;
}) {
  const ordenado = grupos
    .filter((g) => g[campo] > 0)
    .sort((a, b) => b[campo] - a[campo]);
  const total = ordenado.reduce((t, g) => t + g[campo], 0);
  const resto = ordenado.slice(6).reduce((t, g) => t + g[campo], 0);
  const fatias = [
    ...ordenado.slice(0, 6).map((g) => ({ k: g.chave, v: g[campo] })),
    ...(resto > 0 ? [{ k: "Outras", v: resto }] : []),
  ];
  const R = 46;
  const r = 30;
  const c = 52;
  let ang = -Math.PI / 2;
  const arcos = fatias.map((f, i) => {
    const a0 = ang;
    const a1 =
      ang +
      (f.v / (total || 1)) * Math.PI * 2 -
      (fatias.length > 1 ? 0.012 : 0);
    ang += (f.v / (total || 1)) * Math.PI * 2;
    const grande = a1 - a0 > Math.PI ? 1 : 0;
    const p = (rad: number, raio: number) =>
      `${(c + raio * Math.cos(rad)).toFixed(2)},${(c + raio * Math.sin(rad)).toFixed(2)}`;
    const d =
      fatias.length === 1
        ? `M${c},${c - R} A${R},${R} 0 1 1 ${c - 0.01},${c - R} L${c - 0.01},${c - r} A${r},${r} 0 1 0 ${c},${c - r} Z`
        : `M${p(a0, R)} A${R},${R} 0 ${grande} 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 ${grande} 0 ${p(a0, r)} Z`;
    return <Path key={f.k} d={d} fill={SERIE[i % SERIE.length]} />;
  });
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.rotuloBloco}>{titulo}</Text>
      <Text style={s.detalheBloco}>Total de {moeda(total)}</Text>
      <View style={{ alignItems: "center", marginBottom: 12 }}>
        <View style={{ width: 104, height: 104 }}>
          <Svg width={104} height={104}>
            {arcos}
          </Svg>
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 104,
              height: 104,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                fontFamily: "InterDisplay",
                fontWeight: 700,
                fontSize: 15,
                color: COR.marinho,
              }}
            >
              {pct(fatias[0]?.v ?? 0, total)}
            </Text>
            <Text
              style={{
                fontSize: 6.5,
                color: COR.suave,
                marginTop: 1,
                maxWidth: 52,
                textAlign: "center",
              }}
            >
              {fatias[0]?.k ?? ""}
            </Text>
          </View>
        </View>
      </View>
      {fatias.map((f, i) => (
        <View
          key={f.k}
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 3,
            borderTopWidth: i ? 0.5 : 0,
            borderTopColor: COR.linha,
            fontSize: 8.5,
          }}
        >
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 2,
              backgroundColor: SERIE[i % SERIE.length],
              marginRight: 6,
            }}
          />
          <Text style={{ flex: 1 }}>{f.k}</Text>
          <Text style={{ width: 70, textAlign: "right" }}>{moeda(f.v)}</Text>
          <Text style={{ width: 38, textAlign: "right", color: COR.suave }}>
            {pct(f.v, total)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** As 15 maiores saídas individuais do período, com a participação de cada uma no total de saídas. */
function MaioresDespesas({ livro }: { livro: Livro }) {
  const saidas = livro.lancamentos.filter((l) => l.valor < 0).sort((a, b) => a.valor - b.valor);
  const top = saidas.slice(0, 15);
  if (!top.length) return <Text style={{ color: COR.suave }}>Nenhuma saída no período.</Text>;
  const soma = top.reduce((t, l) => t - l.valor, 0);
  const dataBR = (d: string) => d.split("-").reverse().join("/");
  const cols = [
    { t: "Data", w: 0.75, a: "left" as const },
    { t: "Descrição", w: 2.4, a: "left" as const },
    { t: "Categoria", w: 1.1, a: "left" as const },
    { t: "Forma", w: 0.7, a: "left" as const },
    { t: "Valor", w: 1, a: "right" as const },
    { t: "% saídas", w: 0.7, a: "right" as const },
  ];
  const cel = (txt: string, i: number, st: object = {}) => (
    <Text key={i} style={{ flex: cols[i].w, textAlign: cols[i].a, paddingRight: i < cols.length - 1 ? 6 : 0, ...st }}>
      {txt}
    </Text>
  );
  return (
    <View>
      <View style={{ backgroundColor: COR.fundo, borderRadius: 6, padding: 14, marginBottom: 16, flexDirection: "row", alignItems: "center" }}>
        <Text style={{ flex: 1, fontSize: 9.5, color: COR.texto, lineHeight: 1.4 }}>
          {`As ${top.length} maiores despesas somam ${moeda(soma)}, ${pct(soma, livro.saidas)} de todas as saídas do período (${saidas.length} lançamentos de saída).`}
        </Text>
        <Text style={{ fontFamily: "InterDisplay", fontWeight: 700, fontSize: 20, color: COR.laranja, marginLeft: 16 }}>{pct(soma, livro.saidas)}</Text>
      </View>
      <View style={{ fontSize: 8.5 }}>
        <View style={{ flexDirection: "row", backgroundColor: COR.marinho, color: "#FFFFFF", paddingVertical: 6, paddingHorizontal: 8, borderRadius: 3, fontWeight: 600 }}>
          {cols.map((c, i) => cel(c.t, i))}
        </View>
        {top.map((l, k) => (
          <View key={`${l.data}-${k}`} wrap={false} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6, paddingHorizontal: 8, backgroundColor: k % 2 ? COR.fundo : "#FFFFFF" }}>
            {cel(dataBR(l.data), 0, { color: COR.suave })}
            {cel(l.detalhes, 1)}
            {cel(l.categoria, 2)}
            {cel(l.forma, 3, { color: COR.suave })}
            {cel(moeda(-l.valor), 4, { fontWeight: 600 })}
            {cel(pct(-l.valor, livro.saidas), 5, { color: COR.suave })}
          </View>
        ))}
        <View wrap={false} style={{ flexDirection: "row", paddingVertical: 7, paddingHorizontal: 8, backgroundColor: COR.azulClaro, borderTopWidth: 1.2, borderTopColor: COR.azul, fontWeight: 600, color: COR.marinho }}>
          {cel(`Total das ${top.length}`, 0, { flex: cols[0].w + cols[1].w + cols[2].w + cols[3].w })}
          {cel(moeda(soma), 4)}
          {cel(pct(soma, livro.saidas), 5)}
        </View>
      </View>
    </View>
  );
}

function TabelaCategorias({ livro }: { livro: Livro }) {
  const linhas = [...livro.categorias].sort(
    (a, b) => b.entradas + b.saidas - (a.entradas + a.saidas),
  );
  const cols = [
    { t: "Categoria", w: 1.6, a: "left" as const },
    { t: "Entradas", w: 1, a: "right" as const },
    { t: "Saídas", w: 1, a: "right" as const },
    { t: "Saldo", w: 1, a: "right" as const },
  ];
  // Muitas categorias: linhas mais baixas para a tabela caber na página junto com as roscas.
  const pv = linhas.length > 12 ? 2 : linhas.length > 9 ? 3 : 5;
  const cel = (txt: string, i: number, st: object = {}) => (
    <Text key={i} style={{ flex: cols[i].w, textAlign: cols[i].a, ...st }}>
      {txt}
    </Text>
  );
  return (
    <View style={{ fontSize: 8.5 }}>
      <View
        style={{
          flexDirection: "row",
          backgroundColor: COR.marinho,
          color: "#FFFFFF",
          paddingVertical: 6,
          paddingHorizontal: 8,
          borderRadius: 3,
          fontWeight: 600,
        }}
      >
        {cols.map((c, i) => cel(c.t, i))}
      </View>
      {linhas.map((g, k) => {
        const saldo = g.entradas - g.saidas;
        return (
          <View
            key={g.chave}
            wrap={false}
            style={{
              flexDirection: "row",
              paddingVertical: pv,
              paddingHorizontal: 8,
              backgroundColor: k % 2 ? COR.fundo : "#FFFFFF",
            }}
          >
            {cel(g.chave, 0)}
            {cel(moeda(g.entradas), 1)}
            {cel(moeda(g.saidas), 2)}
            {cel(moeda(saldo), 3, saldo < 0 ? { color: COR.vermelho } : {})}
          </View>
        );
      })}
      <View
        wrap={false}
        style={{
          flexDirection: "row",
          paddingVertical: 7,
          paddingHorizontal: 8,
          backgroundColor: COR.azulClaro,
          borderTopWidth: 1.2,
          borderTopColor: COR.azul,
          fontWeight: 600,
          color: COR.marinho,
        }}
      >
        {cel("Total", 0)}
        {cel(moeda(livro.entradas), 1)}
        {cel(moeda(livro.saidas), 2)}
        {cel(moeda(livro.resultado), 3)}
      </View>
    </View>
  );
}

/** Barras horizontais com rótulo, barra proporcional e valor. Opcionalmente duas séries (entradas e saídas). */
function BarrasHorizontais({
  itens,
  duas,
}: {
  itens: { rotulo: string; sub?: string; a: number; b?: number }[];
  duas?: boolean;
}) {
  const max = Math.max(1, ...itens.map((i) => Math.max(i.a, i.b ?? 0)));
  const Larg = UTIL - 150 - 80;
  return (
    <View>
      {duas && (
        <Legenda
          itens={[
            [COR.azul, "Entradas"],
            [COR.laranja, "Saídas"],
          ]}
        />
      )}
      {itens.map((i, k) => (
        <View
          key={`${i.rotulo}-${k}`}
          wrap={false}
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 5,
            borderTopWidth: k ? 0.5 : 0,
            borderTopColor: COR.linha,
          }}
        >
          <View style={{ width: 150, paddingRight: 8 }}>
            <Text style={{ fontSize: 8.5, fontWeight: 500 }}>{i.rotulo}</Text>
            {i.sub ? (
              <Text style={{ fontSize: 7, color: COR.suave, marginTop: 1 }}>
                {i.sub}
              </Text>
            ) : null}
          </View>
          <View style={{ width: Larg }}>
            <View
              style={{
                height: duas ? 5 : 8,
                width: Math.max(1.5, (i.a / max) * Larg),
                backgroundColor: COR.azul,
                borderRadius: 2,
              }}
            />
            {duas && (
              <View
                style={{
                  height: 5,
                  marginTop: 2,
                  width: Math.max(1.5, ((i.b ?? 0) / max) * Larg),
                  backgroundColor: COR.laranja,
                  borderRadius: 2,
                }}
              />
            )}
          </View>
          <View style={{ width: 80, alignItems: "flex-end" }}>
            <Text style={{ fontSize: 8.5, fontWeight: 600 }}>{moeda(i.a)}</Text>
            {duas && (
              <Text style={{ fontSize: 8, color: COR.suave, marginTop: 1 }}>
                {moeda(i.b ?? 0)}
              </Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

// ───────── Documento ─────────
export function RelatorioFinanceiro({
  livro,
  gerado,
  emblemaClaro,
}: {
  livro: Livro;
  gerado: string;
  emblemaClaro: Buffer;
}) {
  const periodo = livro.ano ? `Ano de ${livro.ano}` : livro.periodo;
  const interna = (children: React.ReactNode) => (
    <Page size="A4" style={s.pagina}>
      {children}
      {/* O cabeçalho vem depois do conteúdo para ficar por cima da faixa marinho do título. */}
      <Cabecalho periodo={periodo} emblema={emblemaClaro} />
      <View fixed style={{ position: "absolute", left: 0, bottom: 0, width: W, height: 4, backgroundColor: COR.laranja }} />
      <Rodape gerado={gerado} />
    </Page>
  );
  const formas = [...livro.formas].sort(
    (a, b) => b.entradas + b.saidas - (a.entradas + a.saidas),
  );
  const socios = [...livro.socios]
    .filter((g) => g.entradas > 0)
    .sort((a, b) => b.entradas - a.entradas)
    .slice(0, 10);

  return (
    <Document
      title={`Relatório financeiro — UMP Jóquei — ${periodo}`}
      author="Tesouraria UMP Jóquei"
      subject="Prestação de contas"
      language="pt-BR"
    >
      <Capa livro={livro} gerado={gerado} emblema={emblemaClaro} />

      {interna(
        <>
          <TituloSecao
            numero="01"
            titulo="Visão geral"
            sub={`Resumo do movimento do livro financeiro: ${periodo.toLowerCase()}, ${livro.lancamentos.length} lançamentos.`}
          />
          <Kpis livro={livro} />
          <Bloco
            titulo="Entradas e saídas por mês"
            detalhe="Total recebido e pago em cada mês"
          >
            <BarrasMensais livro={livro} />
          </Bloco>
          <Destaques livro={livro} />
        </>,
      )}

      {interna(
        <>
          <TituloSecao
            numero="02"
            titulo="Evolução do saldo"
            sub="Saldo acumulado ao fim de cada mês, com os pontos mais alto e mais baixo do período."
          />
          <Bloco
            titulo="Saldo acumulado"
            detalhe={
              livro.ano
                ? `Parte do saldo anterior de ${moeda(livro.saldoAnterior)}`
                : "Desde o primeiro lançamento do livro"
            }
          >
            <LinhaSaldo livro={livro} />
          </Bloco>
          <MarcosSaldo livro={livro} />
        </>,
      )}

      {interna(
        <>
          <TituloSecao
            numero="03"
            titulo="Composição por categoria"
            sub="De onde veio e para onde foi o dinheiro, com a participação de cada categoria no total."
          />
          <View style={{ flexDirection: "row", gap: 28 }}>
            <Rosca grupos={livro.categorias} campo="entradas" titulo="Entradas por categoria" />
            <Rosca grupos={livro.categorias} campo="saidas" titulo="Saídas por categoria" />
          </View>
          <View style={{ marginTop: 18 }}>
            <Bloco
              titulo="Resultado por categoria"
              detalhe="Categorias com saldo negativo gastaram mais do que arrecadaram no período"
              wrap
              ultimo
            >
              <TabelaCategorias livro={livro} />
            </Bloco>
          </View>
        </>,
      )}

      {interna(
        <>
          <TituloSecao
            numero="04"
            titulo="Formas de pagamento e sócios"
            sub="Como o dinheiro entrou e saiu, e os sócios que mais contribuíram no período."
          />
          <Bloco
            titulo="Forma de pagamento"
            detalhe="Entradas (azul) e saídas (laranja) por forma"
          >
            <BarrasHorizontais
              duas
              itens={formas.map((g) => ({
                rotulo: g.chave,
                a: g.entradas,
                b: g.saidas,
              }))}
            />
          </Bloco>
          <Bloco
            titulo="Sócios com ID"
            detalhe="10 maiores contribuições (entradas)"
            ultimo
          >
            {socios.length ? (
              <BarrasHorizontais
                itens={socios.map((g) => ({
                  rotulo: livro.nomeSocio.get(g.chave) ?? g.chave,
                  sub: g.chave,
                  a: g.entradas,
                }))}
              />
            ) : (
              <Text style={{ color: COR.suave }}>
                Nenhuma entrada identificada por sócio no período.
              </Text>
            )}
          </Bloco>
        </>,
      )}

      {interna(
        <>
          <TituloSecao
            numero="ANEXO A"
            titulo="Movimento mensal"
            sub="Entradas, saídas, resultado e saldo ao fim de cada mês do período."
          />
          <TabelaMensal livro={livro} />
        </>,
      )}

      {interna(
        <>
          <TituloSecao
            numero="ANEXO B"
            titulo="Maiores despesas"
            sub="As saídas individuais de maior valor no período, da maior para a menor."
          />
          <MaioresDespesas livro={livro} />
        </>,
      )}
    </Document>
  );
}
