"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { notificar } from "@/lib/push";

export type Resultado = { erro?: string; sucesso?: string };

/**
 * Abre uma campanha de atualização da ficha: a partir de agora, quem não salvar a ficha de novo fica pendente,
 * e todos os membros ativos recebem a notificação.
 */
export async function pedirAtualizacaoFichas(): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("campanhas_ficha").insert({});
  if (error) return { erro: "Não foi possível abrir a campanha." };

  await notificar(
    { papel: "todos" },
    {
      title: "Atualize sua ficha cadastral",
      body: "A diretoria da UMP pediu para revisar seus dados. Leva menos de um minuto.",
      url: "/ficha",
      tag: "ficha-cadastral",
    },
  );

  revalidatePath("/", "layout");
  return { sucesso: "Campanha aberta e notificação enviada aos membros." };
}
