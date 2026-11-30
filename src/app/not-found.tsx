import { BotaoLink, Logo } from "@/components/ui";

export default function NaoEncontrado() {
  return (
    <main className="grid min-h-dvh place-items-center bg-fundo px-4 py-10">
      <div className="w-full max-w-md rounded-[14px] border border-borda bg-superficie px-6 py-10 text-center sm:px-10">
        <span className="mx-auto grid size-24 place-items-center rounded-full bg-azul-50 dark:bg-azul-950/60">
          <Logo girando className="size-20 text-azul-600 dark:text-azul-300" />
        </span>
        <p className="mt-6 text-[13px] font-semibold tracking-wide text-laranja-700 uppercase dark:text-laranja-400">
          Erro 404
        </p>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold tracking-tight text-balance">Página não encontrada</h1>
        <p className="mt-2 text-[15px] text-pretty text-suave">O endereço pode ter mudado ou a cobrança foi encerrada.</p>
        <BotaoLink href="/" className="mt-7 max-sm:w-full">
          Ir para o início
        </BotaoLink>
      </div>
    </main>
  );
}
