"use server";

import { revalidatePath } from "next/cache";
import { exigirSessao } from "@/lib/auth";
import { DEFICIENCIAS, ESCOLARIDADES, ESTADOS_CIVIS, FAIXAS_ETARIAS, FILHOS, GENEROS } from "@/lib/ficha";

export type Resultado = { erro?: string; sucesso?: string };

const escolha = (form: FormData, campo: string, opcoes: { valor: string }[]) => {
  const valor = String(form.get(campo) ?? "");
  return opcoes.some((o) => o.valor === valor) ? valor : null;
};

/** Cria ou atualiza a ficha cadastral do próprio membro (todas as perguntas são obrigatórias, como no formulário). */
export async function salvarFicha(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, perfil } = await exigirSessao();

  const nome = String(form.get("nome_completo") ?? "").trim().replace(/\s+/g, " ");
  const faixa = escolha(form, "faixa_etaria", FAIXAS_ETARIAS);
  const genero = escolha(form, "genero", GENEROS);
  const estadoCivil = escolha(form, "estado_civil", ESTADOS_CIVIS);
  const filhos = escolha(form, "tem_filhos", FILHOS);
  const escolaridade = escolha(form, "escolaridade", ESCOLARIDADES);
  const deficiencia = escolha(form, "deficiencia", DEFICIENCIAS);
  const outras = String(form.get("outras_necessidades") ?? "").trim();
  const temOutras = String(form.get("tem_outras") ?? "") === "sim";

  if (nome.length < 3) return { erro: "Informe seu nome completo." };
  if (!faixa || !genero || !estadoCivil || !filhos || !escolaridade || !deficiencia) {
    return { erro: "Responda todas as perguntas de escolha." };
  }
  if (temOutras && !outras) return { erro: "Descreva as outras deficiências ou necessidades." };

  const { error } = await supabase.from("fichas").upsert({
    membro_id: perfil.id,
    nome_completo: nome.slice(0, 120),
    faixa_etaria: faixa,
    genero,
    estado_civil: estadoCivil,
    tem_filhos: filhos === "sim",
    escolaridade,
    deficiencia,
    outras_necessidades: outras.slice(0, 500),
    atualizado_em: new Date().toISOString(),
  });
  if (error) return { erro: "Não foi possível salvar sua ficha. Tente novamente." };

  revalidatePath("/", "layout");
  return { sucesso: "Ficha salva. Obrigado por manter seus dados em dia!" };
}
