"use server";

import { revalidatePath } from "next/cache";
import { BUCKET_ARTES, ehCaminhoArte } from "@/lib/arte";
import { exigirAdmin, exigirSessao } from "@/lib/auth";
import { hojeISO } from "@/lib/format";
import { notificar } from "@/lib/push";
import { blocoDoFeed, POR_PAGINA } from "./_feed/dados";

export type Resultado = { erro?: string; sucesso?: string };

/** Uma postagem do feed: evento da agenda ou comunicado da diretoria. */
export type Alvo = { tipo: "evento" | "comunicado"; id: string };

const ehUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
const coluna = (alvo: Alvo) => (alvo.tipo === "evento" ? "evento_id" : "comunicado_id");
/** Coluna da postagem já tipada para insert ({ evento_id } ou { comunicado_id }). */
const postagem = (alvo: Alvo) => (alvo.tipo === "evento" ? { evento_id: alvo.id } : { comunicado_id: alvo.id });
const alvoValido = (alvo: Alvo) => (alvo?.tipo === "evento" || alvo?.tipo === "comunicado") && ehUuid(alvo.id);

/** Rolagem infinita: próximo bloco do feed a partir da posição `inicio` (no máximo 5 blocos por vez). */
export async function carregarPostagens(inicio: number, quantidade: number = POR_PAGINA) {
  if (!Number.isInteger(inicio) || inicio < 0 || !Number.isInteger(quantidade) || quantidade < 1) return { postagens: [], temMais: false };
  const { supabase, perfil } = await exigirSessao();
  return blocoDoFeed(supabase, perfil.id, hojeISO(), inicio, Math.min(quantidade, POR_PAGINA * 5));
}

export async function curtir(alvo: Alvo, curtido: boolean): Promise<Resultado> {
  if (!alvoValido(alvo)) return { erro: "Postagem inválida." };
  const { supabase, perfil } = await exigirSessao();
  const { error } = curtido
    ? await supabase.from("curtidas").insert({ ...postagem(alvo), membro_id: perfil.id })
    : await supabase.from("curtidas").delete().eq(coluna(alvo), alvo.id).eq("membro_id", perfil.id);
  // Curtida repetida (duplo clique) não é erro para quem usa.
  if (error && error.code !== "23505") return { erro: "Não foi possível curtir agora." };
  revalidatePath("/");
  return {};
}

export async function comentar(alvo: Alvo, texto: string): Promise<Resultado> {
  if (!alvoValido(alvo)) return { erro: "Postagem inválida." };
  const limpo = String(texto ?? "").trim().replace(/\s+\n/g, "\n");
  if (!limpo) return { erro: "Escreva o comentário." };
  if (limpo.length > 500) return { erro: "Comentário muito longo (máx. 500 caracteres)." };
  const { supabase, perfil } = await exigirSessao();
  const { error } = await supabase.from("comentarios").insert({ ...postagem(alvo), membro_id: perfil.id, texto: limpo });
  if (error) return { erro: "Não foi possível comentar agora." };
  revalidatePath("/");
  return {};
}

/** O autor apaga o próprio comentário; a diretoria apaga qualquer um (moderação). A regra fica no banco. */
export async function apagarComentario(id: string): Promise<Resultado> {
  if (!ehUuid(id)) return { erro: "Comentário inválido." };
  const { supabase } = await exigirSessao();
  const { data, error } = await supabase.from("comentarios").delete().eq("id", id).select("id");
  if (error || !data?.length) return { erro: "Não foi possível apagar o comentário." };
  revalidatePath("/");
  return {};
}

/** Comunicado da diretoria. A imagem já chega enviada ao Storage pelo navegador (`imagem` = caminho). */
export async function publicarComunicado(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const texto = String(form.get("texto") ?? "").trim();
  const imagem = String(form.get("imagem") ?? "");
  const avisar = form.get("avisar") === "on";
  const descartar = () => (imagem && ehCaminhoArte(imagem) ? supabase.storage.from(BUCKET_ARTES).remove([imagem]) : null);

  if (imagem && !ehCaminhoArte(imagem)) return { erro: "Imagem inválida. Escolha de novo." };
  if (!texto) return (await descartar(), { erro: "Escreva o comunicado." });
  if (texto.length > 2000) return (await descartar(), { erro: "Comunicado muito longo (máx. 2.000 caracteres)." });

  const { error } = await supabase.from("comunicados").insert({ texto, imagem_path: imagem || null });
  if (error) return (await descartar(), { erro: "Não foi possível publicar." });

  if (avisar) {
    const resumo = texto.split("\n")[0].slice(0, 120);
    notificar({ papel: "todos" }, { title: "Comunicado da UMP", body: resumo, url: "/", tag: "comunicado" });
  }
  revalidatePath("/");
  return { sucesso: "Comunicado publicado." };
}

export async function excluirComunicado(id: string): Promise<Resultado> {
  if (!ehUuid(id)) return { erro: "Comunicado inválido." };
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.from("comunicados").delete().eq("id", id).select("imagem_path").maybeSingle();
  if (error || !data) return { erro: "Não foi possível excluir." };
  if (data.imagem_path) await supabase.storage.from(BUCKET_ARTES).remove([data.imagem_path]);
  revalidatePath("/");
  return { sucesso: "Comunicado excluído." };
}

/**
 * Edita o texto e, se pedido, troca (`imagem` = caminho novo já enviado) ou remove (`remover_imagem`) a imagem.
 * A imagem antiga sai do Storage quando deixa de ser usada.
 */
export async function editarComunicado(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const id = String(form.get("id") ?? "");
  const texto = String(form.get("texto") ?? "").trim();
  const nova = String(form.get("imagem") ?? "");
  const remover = form.get("remover_imagem") === "on";
  const descartarNova = () => (nova && ehCaminhoArte(nova) ? supabase.storage.from(BUCKET_ARTES).remove([nova]) : null);

  if (!ehUuid(id)) return (await descartarNova(), { erro: "Comunicado inválido." });
  if (nova && !ehCaminhoArte(nova)) return { erro: "Imagem inválida. Escolha de novo." };
  if (!texto) return (await descartarNova(), { erro: "Escreva o comunicado." });
  if (texto.length > 2000) return (await descartarNova(), { erro: "Comunicado muito longo (máx. 2.000 caracteres)." });

  const { data: atual } = await supabase.from("comunicados").select("imagem_path").eq("id", id).maybeSingle();
  if (!atual) return (await descartarNova(), { erro: "Comunicado não encontrado." });

  const imagem_path = nova || (remover ? null : atual.imagem_path);
  const { error } = await supabase.from("comunicados").update({ texto, imagem_path, editado_em: new Date().toISOString() }).eq("id", id);
  if (error) return (await descartarNova(), { erro: "Não foi possível salvar." });
  if (atual.imagem_path && atual.imagem_path !== imagem_path) await supabase.storage.from(BUCKET_ARTES).remove([atual.imagem_path]);

  revalidatePath("/");
  return { sucesso: "Comunicado atualizado." };
}

export async function fixarComunicado(id: string, fixado: boolean): Promise<Resultado> {
  if (!ehUuid(id)) return { erro: "Comunicado inválido." };
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.from("comunicados").update({ fixado }).eq("id", id).select("id");
  if (error || !data?.length) return { erro: "Não foi possível fixar." };
  revalidatePath("/");
  return { sucesso: fixado ? "Fixado no topo do feed." : "Comunicado desafixado." };
}

export type Interacoes = { curtiram: string[]; vao: string[]; naoVao: string[] };

/** Só diretoria: nomes de quem curtiu e, nos eventos, de quem respondeu Vou / Não vou. */
export async function quemInteragiu(alvo: Alvo): Promise<Interacoes & Resultado> {
  const vazio = { curtiram: [], vao: [], naoVao: [] };
  if (!alvoValido(alvo)) return { ...vazio, erro: "Postagem inválida." };
  const { supabase } = await exigirAdmin();
  const [{ data: curtidas }, { data: presencas }, { data: perfis }] = await Promise.all([
    supabase.from("curtidas").select("membro_id, created_at").eq(coluna(alvo), alvo.id).order("created_at", { ascending: false }),
    alvo.tipo === "evento"
      ? supabase.from("agenda_presencas").select("membro_id, vai").eq("evento_id", alvo.id)
      : Promise.resolve({ data: [] as { membro_id: string; vai: boolean }[] }),
    supabase.from("profiles").select("id, nome"),
  ]);
  const nome = new Map((perfis ?? []).map((p) => [p.id, p.nome]));
  const nomes = (ids: string[]) => ids.map((i) => nome.get(i) ?? "Membro removido");
  const ordenar = (lista: string[]) => lista.sort((a, b) => a.localeCompare(b, "pt-BR"));
  return {
    curtiram: nomes((curtidas ?? []).map((c) => c.membro_id)),
    vao: ordenar(nomes((presencas ?? []).filter((p) => p.vai).map((p) => p.membro_id))),
    naoVao: ordenar(nomes((presencas ?? []).filter((p) => !p.vai).map((p) => p.membro_id))),
  };
}
