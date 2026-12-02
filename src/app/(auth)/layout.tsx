import type { ReactNode } from "react";
import { AnoAtual } from "@/components/ano-atual";
import { BotaoTema } from "@/components/tema";
import { LogoUmp } from "@/components/logo-ump";
import { Painel3D } from "./painel-3d";

export default function LayoutAuth({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      {/* Painel da marca (computador) */}
      <section className="painel-marca painel-login hidden flex-col justify-between p-10 lg:p-12 md:flex">
        {/* Fundo: brilho e faixa diagonal; a cena 3D (emblema e vidros) fica por cima, atrás do logo. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <span className="absolute -inset-x-10 bottom-24 h-44 -skew-y-6 bg-white/[0.04]" />
        </div>
        <div className="absolute inset-0 -z-[5]">
          <Painel3D />
        </div>

        <div className="flex items-center gap-3">
          <LogoUmp className="h-12" sobreEscuro />
          <span className="leading-tight">
            <span className="block text-lg font-bold">UMP Jóquei</span>
            <span className="block text-xs text-[#c9ccff]">União de Mocidade Presbiteriana</span>
          </span>
        </div>
        <div>
          <h1 className="max-w-md text-balance text-4xl font-bold leading-[1.08] tracking-tight text-white lg:text-[2.75rem]">
            Mensalidades e eventos, do Pix à conferência.
          </h1>
          <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-[#c9ccff]">
            Acompanhe suas contribuições, envie o comprovante e fique por dentro da agenda da UMP Jóquei.
          </p>
        </div>
      </section>

      {/* Formulário */}
      <section className="relative flex min-h-dvh flex-col bg-fundo px-6 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:px-10">
        <div className="flex items-center justify-between">
          {/* No celular, a marca fica no topo do formulário. */}
          <span className="flex items-center gap-2.5 md:invisible">
            <LogoUmp className="h-10" />
            <span className="text-base font-bold">UMP Jóquei</span>
          </span>
          <BotaoTema />
        </div>

        <div className="animate-entrar mx-auto my-auto w-full max-w-sm py-10">{children}</div>

        <footer className="mx-auto w-full max-w-sm text-center">
          <figure>
            <blockquote className="text-[13px] leading-relaxed text-balance text-suave italic">
              “Ninguém despreze a tua mocidade; pelo contrário, torna-te padrão dos fiéis.”
            </blockquote>
            <figcaption className="mt-1 text-xs font-semibold text-texto/70">1 Timóteo 4.12</figcaption>
          </figure>
          <p className="mt-4 border-t border-borda pt-3 text-[11px] text-suave">
            © <AnoAtual /> UMP Jóquei
          </p>
        </footer>
      </section>
    </div>
  );
}
