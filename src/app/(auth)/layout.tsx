import type { CSSProperties, ReactNode } from "react";
import { BotaoTema } from "@/components/tema";
import { LogoUmp } from "@/components/logo-ump";

/** Algarismo que "rola" do 0 até o valor final, como o número da plaqueta do Patrial. */
function Rolo({ digito, atraso }: { digito: number; atraso: number }) {
  return (
    <span className="inline-block h-[1em] overflow-hidden align-top leading-none">
      <span
        className="flex flex-col"
        style={{ transform: `translateY(-${digito}em)`, transition: "none", animation: `rolar-${digito} 1.6s ${atraso}s cubic-bezier(.2,.8,.2,1) both` } as CSSProperties}
      >
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="h-[1em]">
            {i}
          </span>
        ))}
      </span>
      <style>{`@keyframes rolar-${digito}{from{transform:translateY(0)}to{transform:translateY(-${digito}em)}}`}</style>
    </span>
  );
}

/** Carteirinha de sócio metálica (sem dados de ninguém): o objeto 3D do painel da marca. */
function Carteirinha() {
  const meses = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  return (
    <div className="carteirinha [perspective:1400px]" aria-hidden>
      <div className="animate-[flutuar_6s_ease-in-out_infinite]">
        <div className="relative w-[22rem] overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#ffffff_0%,#e8eaf2_38%,#fbfbfd_52%,#d9dce6_100%)] px-6 py-5 text-[#161a33] shadow-[0_30px_60px_rgba(4,5,18,.45),inset_0_1px_0_#fff,inset_0_-2px_0_rgba(0,0,0,.08)] [transform:rotateX(14deg)_rotateY(-18deg)_rotateZ(-6deg)]">
          <span className="absolute inset-0 animate-[brilho-metal_5s_ease-in-out_infinite] bg-[linear-gradient(110deg,transparent_35%,rgba(255,255,255,.85)_48%,transparent_60%)]" />
          <span className="absolute top-3.5 right-3.5 size-2.5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#fff,#9aa0b5)] shadow-sm" />
          <span className="absolute right-3.5 bottom-3.5 size-2.5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#fff,#9aa0b5)] shadow-sm" />
          <p className="relative flex items-center gap-2 text-xs font-semibold text-[#3a3f5c]">
            <LogoUmp className="h-6" /> Sócio da UMP Jóquei
          </p>
          <p className="relative mt-2.5 flex items-baseline gap-1.5">
            <span className="text-sm text-[#565c7a]">Nº</span>
            <span className="text-[2.75rem] leading-none font-extrabold tracking-tight tabular-nums">
              UMP-
              <Rolo digito={0} atraso={0.2} />
              <Rolo digito={2} atraso={0.35} />
              <Rolo digito={2} atraso={0.5} />
            </span>
          </p>
          <p className="relative mt-1.5 text-[15px] font-semibold">Mocidade Presbiteriana</p>
          <p className="relative text-[13px] text-[#8a90ad]">Igreja Presbiteriana do Jóquei</p>
          <div className="relative mt-4 flex items-end justify-between">
            <div className="flex gap-1">
              {meses.map((m, i) => (
                <span
                  key={i}
                  title={m}
                  className="size-4 rounded-[4px] bg-[#12805c]"
                  style={{ animation: `encher-mes .4s ${0.8 + i * 0.08}s both`, background: i === 10 ? "#ff6600" : i === 11 ? "#d6d9e4" : undefined }}
                />
              ))}
            </div>
            <span className="rounded-full bg-[#e3f6ee] px-2.5 py-0.5 text-[11px] font-semibold text-[#0b5e43]">● Em dia</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LayoutAuth({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      {/* Painel da marca (computador) */}
      <section className="painel-marca hidden flex-col justify-between p-10 lg:p-12 md:flex">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <span className="marca-anel absolute -top-28 -right-28 size-[26rem] text-white/[0.07]" />
          <span className="vidro absolute top-16 left-[46%] h-28 w-40 -rotate-3 rounded-2xl" />
          <span className="vidro absolute top-6 left-[60%] h-28 w-52 rounded-2xl" />
          <span className="vidro absolute bottom-48 left-[52%] h-36 w-36 rotate-6 rounded-2xl" />
          <span className="absolute -inset-x-10 bottom-16 h-40 -skew-y-6 bg-white/5" />
          {[260, 360, 450].map((h, i) => (
            <span
              key={h}
              className="absolute bottom-0 w-20 rounded-t-2xl border border-b-0 border-white/15 bg-gradient-to-b from-white/15 to-white/[0.03]"
              style={{ left: `${54 + i * 13}%`, height: h }}
            />
          ))}
        </div>

        <div className="flex items-center gap-3">
          <LogoUmp className="h-12" sobreEscuro />
          <span className="leading-tight">
            <span className="block text-lg font-bold">UMP Jóquei</span>
            <span className="block text-xs text-[#c9ccff]">União de Mocidade Presbiteriana</span>
          </span>
        </div>

        <div className="py-10 pl-[6%]">
          <Carteirinha />
        </div>

        <div className="max-w-md">
          <h2 className="text-3xl leading-tight font-bold tracking-tight">
            Mensalidades, eventos e a <span className="text-[#ff9a57]">agenda da mocidade</span>.
          </h2>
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
