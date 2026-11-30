import type { ReactNode } from "react";
import { BotaoTema } from "@/components/tema";
import { LogoUmp } from "@/components/logo-ump";
import { Painel3D } from "./painel-3d";

export default function LayoutAuth({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      {/* Painel da marca (computador) */}
      <section className="painel-marca painel-login hidden flex-col justify-between p-10 lg:p-12 md:flex">
        {/* Fundo: brilho e faixa diagonal; a cena 3D (plaqueta, vidros e barras) fica por cima, atrás do texto. */}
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

        <div className="max-w-md">
          <h2 className="text-3xl leading-tight font-bold tracking-tight">Mensalidades e eventos, do Pix à conferência.</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#c9ccff]">
            Pague com Pix, envie o comprovante e confirme presença nas programações, tudo no mesmo lugar.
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

        <p className="mx-auto w-full max-w-sm text-xs text-suave">
          © {new Date().getFullYear()} UMP Jóquei · “Ninguém despreze a tua mocidade; pelo contrário, torna-te padrão dos fiéis.” 1 Tm 4.12
        </p>
      </section>
    </div>
  );
}
