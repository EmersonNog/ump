import { clsx, type ClassValue } from "clsx";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, type LucideIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

/** Junta classes; em conflito (ex.: `h-11` do botão e `h-9` passado por fora) vale a última. */
export function cx(...classes: ClassValue[]) {
  return twMerge(clsx(classes));
}

/*
 * Sistema visual no padrão do Patrial com as cores da UMP: fonte do sistema, fundo azulado,
 * cartões brancos com borda fina (14px), controles com cantos de 8px; laranja só para a ação
 * principal, seleção e alertas; azul royal para informação e gráficos.
 */

const botaoBase =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4.5 text-[15px] font-semibold whitespace-nowrap transition select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

const botaoVariantes = {
  // Laranja dos cartazes com texto azul-marinho: 7,3:1 (branco sobre #FF6600 dá só 2,9:1).
  primario: "bg-laranja-500 text-azul-950 hover:bg-laranja-400",
  secundario: "border border-borda bg-superficie text-texto hover:bg-apagado",
  contorno: "border border-laranja-300 text-laranja-700 hover:bg-laranja-50 dark:border-laranja-800 dark:text-laranja-300 dark:hover:bg-laranja-950/50",
  perigo: "bg-red-600 text-white hover:bg-red-700",
  fantasma: "text-suave hover:bg-apagado hover:text-texto",
} as const;

type Variante = keyof typeof botaoVariantes;

export function Botao({
  variante = "primario",
  className,
  ...props
}: ComponentProps<"button"> & { variante?: Variante }) {
  return <button className={cx(botaoBase, botaoVariantes[variante], className)} {...props} />;
}

export function BotaoLink({
  variante = "primario",
  className,
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={cx(botaoBase, botaoVariantes[variante], className)} {...props} />;
}

/** Cartão branco com borda fina (padrão Patrial). */
export function Cartao({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("rounded-[14px] border border-borda bg-superficie p-5 sm:p-6", className)} {...props} />;
}

/** Cartão com título no topo (e ação/detalhe à direita), como os blocos do Patrial. */
export function Bloco({
  titulo,
  detalhe,
  acao,
  className,
  corpo,
  children,
}: {
  titulo: ReactNode;
  detalhe?: ReactNode;
  acao?: ReactNode;
  className?: string;
  /** Classes do corpo (padrão com espaçamento interno). */
  corpo?: string;
  children: ReactNode;
}) {
  return (
    <section className={cx("min-w-0 rounded-[14px] border border-borda bg-superficie", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-4.5 sm:px-6">
        <h2 className="text-base font-semibold">
          {titulo}
          {detalhe !== undefined && <span className="ml-1.5 text-sm font-normal text-suave">· {detalhe}</span>}
        </h2>
        {acao}
      </div>
      <div className={corpo ?? "px-5 pt-4 pb-5 sm:px-6 sm:pb-6"}>{children}</div>
    </section>
  );
}

/** Cartão indicador (KPI): rótulo + ícone num quadrado colorido, valor grande e linha de detalhe. */
export function Indicador({
  rotulo,
  valor,
  detalhe,
  Icone,
  cor,
  classeValor,
  className,
}: {
  rotulo: ReactNode;
  valor: ReactNode;
  detalhe?: ReactNode;
  Icone: LucideIcon;
  /** Fundo e cor do quadrado do ícone, ex.: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400". */
  cor: string;
  /** Cor do valor (opcional). */
  classeValor?: string;
  className?: string;
}) {
  return (
    <div className={cx("min-w-0 rounded-[14px] border border-borda bg-superficie px-4 py-4.5 sm:px-5.5 sm:py-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm font-medium text-suave">{rotulo}</p>
        <span aria-hidden className={cx("grid size-9 shrink-0 place-items-center rounded-[10px]", cor)}>
          <Icone className="size-[18px]" />
        </span>
      </div>
      <p className={cx("mt-2.5 truncate text-2xl leading-tight font-bold tracking-tight tabular-nums sm:text-[1.75rem]", classeValor)}>{valor}</p>
      {detalhe !== undefined && <p className="mt-1 truncate text-[13px] text-suave">{detalhe}</p>}
    </div>
  );
}

/** Controle segmentado (abas/filtros curtos): fundo apagado e o item ativo em branco. */
export const segmentos = {
  grupo: "inline-flex max-w-full gap-0.5 overflow-x-auto rounded-[10px] bg-apagado p-1 [scrollbar-width:none]",
  item: "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium whitespace-nowrap text-suave transition hover:text-texto",
  ativo: "bg-superficie !text-texto shadow-sm ring-1 ring-borda/60",
} as const;

/** Cabeçalho da página: trilha opcional, título grande, subtítulo e ações à direita. */
export function Titulo({
  children,
  subtitulo,
  acao,
  migalha,
}: {
  children: ReactNode;
  subtitulo?: ReactNode;
  acao?: ReactNode;
  /** Trilha acima do título, ex.: "Diretoria › Cobranças". */
  migalha?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:[@media(max-height:760px)]:mb-5">
      <div className="min-w-0">
        {migalha && <p className="mb-1.5 text-[13px] text-suave">{migalha}</p>}
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-balance sm:text-3xl md:[@media(max-height:760px)]:text-[1.75rem]">{children}</h1>
        {subtitulo && <p className="mt-1.5 text-[15px] text-suave">{subtitulo}</p>}
      </div>
      {acao && <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">{acao}</div>}
    </div>
  );
}

/** Cabeçalho de seção: título à esquerda, detalhe opcional à direita, linha fina embaixo. */
export function CabecalhoSecao({ titulo, detalhe, className }: { titulo: ReactNode; detalhe?: ReactNode; className?: string }) {
  return (
    <h2 className={cx("flex items-baseline justify-between gap-3 border-b border-borda pb-3 text-sm", className)}>
      <span className="font-semibold">{titulo}</span>
      {detalhe !== undefined && <span className="text-suave tabular-nums">{detalhe}</span>}
    </h2>
  );
}

export function Campo({ rotulo, dica, erro, children }: { rotulo: string; dica?: string; erro?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium">{rotulo}</span>
      {children}
      {erro ? (
        <span className="block text-xs text-red-700 dark:text-red-400">{erro}</span>
      ) : (
        dica && <span className="block text-xs text-suave">{dica}</span>
      )}
    </label>
  );
}

const entradaBase =
  "w-full rounded-lg border border-borda bg-superficie px-3.5 text-[15px] outline-none transition placeholder:text-suave/80 hover:border-suave/40 focus:border-laranja-500 focus:ring-3 focus:ring-laranja-500/25 focus-visible:outline-none disabled:opacity-60";

export function Entrada({ className, ...props }: ComponentProps<"input">) {
  return <input className={cx(entradaBase, "h-11", className)} {...props} />;
}

export function AreaTexto({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cx(entradaBase, "min-h-24 py-2.5", className)} {...props} />;
}

export function Selecao({ className, ...props }: ComponentProps<"select">) {
  return <select className={cx(entradaBase, "h-11 pr-8", className)} {...props} />;
}

const avisos = {
  erro: { classe: "bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-200", Icone: CircleAlert },
  sucesso: { classe: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200", Icone: CircleCheck },
  info: { classe: "bg-azul-50 text-azul-800 dark:bg-azul-950/60 dark:text-azul-200", Icone: Info },
} as const;

export function Aviso({ tipo = "erro", children }: { tipo?: keyof typeof avisos; children: ReactNode }) {
  const { classe, Icone } = avisos[tipo];
  return (
    <div role={tipo === "erro" ? "alert" : "status"} className={cx("flex gap-2.5 rounded-lg px-3.5 py-3 text-sm", classe)}>
      <Icone className="mt-px size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export type Situacao = "pendente" | "em_analise" | "pago" | "nao_pago";

const situacoes: Record<Situacao, { rotulo: string; classe: string; ponto: string }> = {
  pendente: { rotulo: "Em aberto", classe: "bg-laranja-50 text-laranja-800 dark:bg-laranja-950/60 dark:text-laranja-200", ponto: "bg-laranja-500" },
  em_analise: { rotulo: "Em análise", classe: "bg-azul-50 text-azul-800 dark:bg-azul-950/70 dark:text-azul-200", ponto: "bg-azul-500" },
  pago: { rotulo: "Pago", classe: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200", ponto: "bg-emerald-500" },
  nao_pago: { rotulo: "Não pago", classe: "bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200", ponto: "bg-red-500" },
};

export function Selo({ situacao, className }: { situacao: Situacao; className?: string }) {
  const { rotulo, classe, ponto } = situacoes[situacao];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", classe, className)}>
      <span className={cx("size-1.5 rounded-full", ponto)} aria-hidden />
      {rotulo}
    </span>
  );
}

/** Estado vazio: diz o que aconteceu e, se houver, o próximo passo. */
export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="py-10 text-center">
      <p className="font-medium">{titulo}</p>
      {children && <div className="mx-auto mt-1 max-w-sm text-sm text-suave">{children}</div>}
    </div>
  );
}

/** Marca "ump·jóquei" em anel. A cor vem de `text-*` (padrão: herda do texto). Gira devagar; para se o sistema pedir menos movimento. */
export function Logo({ className, girando = false }: { className?: string; girando?: boolean }) {
  return (
    <span
      aria-hidden
      className={cx("marca-anel size-10 shrink-0", girando && "animate-girar motion-reduce:animate-none", className)}
    />
  );
}
