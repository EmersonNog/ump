"use server";

import { revalidatePath } from "next/cache";
import { BUCKET_ARTES, ehCaminhoArte } from "@/lib/arte";
import { exigirAdmin, exigirSessao } from "@/lib/auth";

export type Resultado = { erro?: string; sucesso?: string };

const FUNDOS = ["azul", "laranja", "marinho", "gradiente"] as const;
const ehUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

/** Story de admin: foto/arte (com legenda opcional) ou só texto sobre fundo colorido. Dura 24 h (o banco define). */
export async function publicarStory(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, perfil } = await exigirAdmin();
  const imagem = String(form.get("imagem") ?? "");
  const texto = String(form.get("texto") ?? "").trim();
  const fundoForm = String(form.get("fundo") ?? "azul");
  const fundo = (FUNDOS as readonly string[]).includes(fundoForm) ? (fundoForm as (typeof FUNDOS)[number]) : "azul";
  const descartar = () => (imagem && ehCaminhoArte(imagem) ? supabase.storage.from(BUCKET_ARTES).remove([imagem]) : null);

  if (imagem && !ehCaminhoArte(imagem)) return { erro: "Imagem inválida. Escolha de novo." };
  if (!imagem && !texto) return { erro: "Escolha uma foto ou escreva um texto." };
  if (texto.length > 300) return (await descartar(), { erro: "Texto muito longo (máx. 300 caracteres)." });

  const { error } = await supabase.from("stories").insert({ autor_id: perfil.id, imagem_path: imagem || null, texto: texto || null, fundo });
  if (error) return (await descartar(), { erro: "Não foi possível publicar o story." });
  revalidatePath("/");
  return { sucesso: "Story publicado." };
}

export async function excluirStory(id: string): Promise<Resultado> {
  if (!ehUuid(id)) return { erro: "Story inválido." };
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.from("stories").delete().eq("id", id).select("imagem_path").maybeSingle();
  if (error || !data) return { erro: "Não foi possível excluir." };
  if (data.imagem_path) await supabase.storage.from(BUCKET_ARTES).remove([data.imagem_path]);
  revalidatePath("/");
  return { sucesso: "Story excluído." };
}

/** Registra que o membro viu o story (uma vez só). Não recarrega a página: o anel muda no próprio navegador. */
export async function marcarVisto(id: string): Promise<void> {
  if (!ehUuid(id)) return;
  const { supabase, perfil } = await exigirSessao();
  await supabase.from("story_visualizacoes").upsert({ story_id: id, membro_id: perfil.id }, { onConflict: "story_id,membro_id", ignoreDuplicates: true });
}

/** Só diretoria: quem viu o story, do mais recente para o mais antigo. */
export async function quemViu(id: string): Promise<{ nomes: string[]; erro?: string }> {
  if (!ehUuid(id)) return { nomes: [], erro: "Story inválido." };
  const { supabase } = await exigirAdmin();
  const [{ data: vistos }, { data: perfis }] = await Promise.all([
    supabase.from("story_visualizacoes").select("membro_id, visto_em").eq("story_id", id).order("visto_em", { ascending: false }),
    supabase.from("profiles").select("id, nome"),
  ]);
  const nome = new Map((perfis ?? []).map((p) => [p.id, p.nome]));
  return { nomes: (vistos ?? []).map((v) => nome.get(v.membro_id) ?? "Membro removido") };
}
