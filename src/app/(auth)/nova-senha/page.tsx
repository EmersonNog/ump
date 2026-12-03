import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { sessaoPorLink } from "@/lib/sessao";
import { createClient } from "@/lib/supabase/server";
import { FormNovaSenha } from "../formularios";

export const metadata: Metadata = { title: "Nova senha" };

export default async function PaginaNovaSenha() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  // Pelo link de recuperação não há senha atual; fora dele, ela é exigida.
  const pedirAtual = !sessaoPorLink(data.claims.amr);

  return (
    <>
      {pedirAtual && (
        <Link href="/perfil" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-suave transition hover:text-texto">
          <ArrowLeft className="size-4" aria-hidden /> Voltar ao perfil
        </Link>
      )}
      <h1 className="mb-7 text-3xl font-bold tracking-tight sm:text-4xl">{pedirAtual ? "Alterar senha" : "Crie uma nova senha"}</h1>
      <FormNovaSenha pedirAtual={pedirAtual} />
    </>
  );
}
