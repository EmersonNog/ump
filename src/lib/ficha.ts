import type { Database } from "@/lib/supabase/types";

/** Ficha cadastral do membro: as perguntas do antigo Google Forms da UMP, com os valores gravados no banco. */
export type Ficha = Database["public"]["Tables"]["fichas"]["Row"];

type Opcao = { valor: string; rotulo: string; detalhe?: string };

export const FAIXAS_ETARIAS: Opcao[] = [
  { valor: "menor_19", rotulo: "Menor de 19 anos" },
  { valor: "19_23", rotulo: "19–23 anos" },
  { valor: "24_29", rotulo: "24–29 anos" },
  { valor: "30_35", rotulo: "30–35 anos" },
];

export const GENEROS: Opcao[] = [
  { valor: "masculino", rotulo: "Masculino" },
  { valor: "feminino", rotulo: "Feminino" },
];

export const ESTADOS_CIVIS: Opcao[] = [
  { valor: "solteiro", rotulo: "Solteiro" },
  { valor: "casado", rotulo: "Casado" },
  { valor: "divorciado", rotulo: "Divorciado" },
  { valor: "viuvo", rotulo: "Viúvo" },
];

export const FILHOS: Opcao[] = [
  { valor: "sim", rotulo: "Sim" },
  { valor: "nao", rotulo: "Não" },
];

export const ESCOLARIDADES: Opcao[] = [
  { valor: "fundamental", rotulo: "Ensino Fundamental" },
  { valor: "medio", rotulo: "Ensino Médio" },
  { valor: "tecnico", rotulo: "Ensino Técnico" },
  { valor: "superior", rotulo: "Ensino Superior", detalhe: "Concluído ou em andamento" },
  {
    valor: "pos",
    rotulo: "Pós-Graduação",
    detalhe: "Concluiu pelo menos uma pós. Se ainda está cursando, marque Ensino Superior",
  },
];

export const DEFICIENCIAS: Opcao[] = [
  { valor: "nenhuma", rotulo: "Não tenho" },
  { valor: "surdez", rotulo: "Surdez", detalhe: "Comunica-se por LIBRAS como primeiro idioma" },
  { valor: "auditiva", rotulo: "Deficiência auditiva", detalhe: "Perda parcial da percepção sonora, faz uso de aparelho auditivo" },
  { valor: "cegueira", rotulo: "Cegueira", detalhe: "Perda severa da visão, usa Sistema Braile e/ou orientação por voz" },
  { valor: "baixa_visao", rotulo: "Baixa visão", detalhe: "Perda visual profunda ou moderada, precisa de leitura ampliada, não usa Braile" },
  { valor: "fisica_inferiores", rotulo: "Física/motora (membros inferiores)" },
  { valor: "fisica_superiores", rotulo: "Física/motora (membros superiores)" },
  { valor: "neurologico", rotulo: "Transtorno neurológico", detalhe: "TEA, Dislexia, TDAH" },
  { valor: "intelectual", rotulo: "Deficiência intelectual", detalhe: "Síndrome de Down, Síndrome de Angelman etc." },
];

/** Perguntas de escolha, na ordem do formulário (a de filhos é gravada como booleano). */
export const PERGUNTAS = [
  { campo: "faixa_etaria", titulo: "Faixa etária", opcoes: FAIXAS_ETARIAS },
  { campo: "genero", titulo: "Gênero", opcoes: GENEROS },
  { campo: "estado_civil", titulo: "Estado civil", opcoes: ESTADOS_CIVIS },
  { campo: "tem_filhos", titulo: "Tem filhos?", opcoes: FILHOS },
  { campo: "escolaridade", titulo: "Escolaridade", opcoes: ESCOLARIDADES },
  { campo: "deficiencia", titulo: "Deficiência", opcoes: DEFICIENCIAS },
] as const;

export type CampoEscolha = (typeof PERGUNTAS)[number]["campo"];

/** Valor de uma pergunta de escolha como texto (o booleano de filhos vira "sim"/"nao"). */
export function valorDe(ficha: Ficha, campo: CampoEscolha): string {
  return campo === "tem_filhos" ? (ficha.tem_filhos ? "sim" : "nao") : ficha[campo];
}

export function rotuloDe(campo: CampoEscolha, valor: string) {
  return PERGUNTAS.find((p) => p.campo === campo)?.opcoes.find((o) => o.valor === valor)?.rotulo ?? valor;
}

/** Pendente: nunca preencheu, ou não salvou depois da última campanha de atualização. */
export function fichaPendente(ficha: Pick<Ficha, "atualizado_em"> | null, ultimaCampanha: string | null) {
  return !ficha || (ultimaCampanha !== null && Date.parse(ficha.atualizado_em) < Date.parse(ultimaCampanha));
}
