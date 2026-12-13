import type { ReactNode } from "react";
import Link from "next/link";
import { AppInstaladoNaConta, ConviteInstalar } from "@/components/instalar-app";
import { BarraInferior, MenuLateral } from "@/components/navegacao";
import { SincronizarAparelho } from "@/components/sincronizar-aparelho";
import { BotaoTema } from "@/components/tema";
import { LogoUmp } from "@/components/logo-ump";
import { exigirSessao } from "@/lib/auth";

export default async function LayoutApp({ children }: { children: ReactNode }) {
  const { supabase, perfil } = await exigirSessao();
  const admin = perfil.papel === "admin";

  let pendentes = 0;
  let aprovacoes = 0;
  if (admin) {
    const [comprovantes, cadastros] = await Promise.all([
      supabase.from("pagamentos").select("id", { count: "exact", head: true }).eq("status", "em_analise"),
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("ativo", false).is("aprovado_em", null),
    ]);
    pendentes = comprovantes.count ?? 0;
    aprovacoes = cadastros.count ?? 0;
  }

  return (
    <div className="flex min-h-dvh">
      <MenuLateral admin={admin} pendentes={pendentes} aprovacoes={aprovacoes} nome={perfil.nome} detalhe={admin ? "Diretoria" : "Membro"} />

      <div className="min-w-0 flex-1">
        {/* Celular: cabeçalho compacto; no computador o menu lateral faz esse papel. */}
        <header className="pt-safe sticky top-0 z-20 border-b border-borda bg-superficie/90 backdrop-blur-xl md:hidden">
          <div className="flex h-14 items-center justify-between gap-4 px-4">
            <Link href="/" className="flex items-center gap-2.5" aria-label="UMP Jóquei, início">
              <LogoUmp className="h-9" />
              <span className="text-base font-bold">UMP Jóquei</span>
            </Link>
            <BotaoTema />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 md:px-9 md:pt-8 md:pb-12 md:[@media(max-height:760px)]:pt-5 md:[@media(max-height:760px)]:pb-8">{children}</main>
      </div>

      <BarraInferior admin={admin} pendentes={pendentes + aprovacoes} />
      <SincronizarAparelho />
      <AppInstaladoNaConta registrado={Boolean(perfil.app_instalado_em)} />
      <ConviteInstalar />
    </div>
  );
}
