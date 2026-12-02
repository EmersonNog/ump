"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  ChartLine,
  FileCheck,
  History,
  Home,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Search,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sair } from "@/app/(auth)/actions";
import { CHAVE_MENU } from "@/lib/tema";
import { LogoUmp } from "./logo-ump";
import { ItemTema } from "./tema";
import { cx } from "./ui";

type Tom = keyof typeof TONS;
type Item = { href: string; rotulo: string; Icone: typeof Home; tom: Tom; contador?: number; busca?: string };

/**
 * Cor de cada tela: o ícone fica num quadradinho tingido e, na tela aberta, o quadradinho ganha a cor cheia
 * e a linha um fundo do mesmo tom (classes literais para o Tailwind gerar).
 */
export const TONS = {
  laranja: {
    icone: "bg-laranja-100 text-laranja-700 dark:bg-laranja-950/70 dark:text-laranja-300",
    cheio: "bg-laranja-500 text-white shadow-sm shadow-laranja-500/30",
    linha: "bg-laranja-50 text-laranja-900 dark:bg-laranja-950/40 dark:text-laranja-100",
    texto: "text-laranja-700 dark:text-laranja-300",
  },
  azul: {
    icone: "bg-azul-100 text-azul-700 dark:bg-azul-950/70 dark:text-azul-300",
    cheio: "bg-azul-600 text-white shadow-sm shadow-azul-600/30",
    linha: "bg-azul-50 text-azul-900 dark:bg-azul-950/40 dark:text-azul-100",
    texto: "text-azul-700 dark:text-azul-300",
  },
  violeta: {
    icone: "bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300",
    cheio: "bg-violet-600 text-white shadow-sm shadow-violet-600/30",
    linha: "bg-violet-50 text-violet-900 dark:bg-violet-950/40 dark:text-violet-100",
    texto: "text-violet-700 dark:text-violet-300",
  },
  verde: {
    icone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
    cheio: "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30",
    linha: "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100",
    texto: "text-emerald-700 dark:text-emerald-300",
  },
  ceu: {
    icone: "bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300",
    cheio: "bg-sky-600 text-white shadow-sm shadow-sky-600/30",
    linha: "bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-100",
    texto: "text-sky-700 dark:text-sky-300",
  },
  rosa: {
    icone: "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300",
    cheio: "bg-rose-600 text-white shadow-sm shadow-rose-600/30",
    linha: "bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100",
    texto: "text-rose-700 dark:text-rose-300",
  },
} as const;

/** Telas do app; `busca` acrescenta sinônimos para o "Buscar tela". */
function telas(admin: boolean, pendentes: number) {
  const membro: Item[] = [
    { href: "/", rotulo: "Início", Icone: Home, tom: "laranja", busca: "pagar mensalidade pix" },
    { href: "/calendario", rotulo: "Calendário", Icone: CalendarDays, tom: "azul", busca: "agenda eventos presença" },
    { href: "/historico", rotulo: "Histórico", Icone: History, tom: "violeta", busca: "pagamentos comprovantes enviados" },
    { href: "/perfil", rotulo: "Perfil", Icone: UserRound, tom: "verde", busca: "conta dados telefone tema notificações" },
  ];
  const diretoria: Item[] = admin
    ? [
        { href: "/admin", rotulo: "Comprovantes", Icone: FileCheck, tom: "laranja", contador: pendentes, busca: "conferir pago análise" },
        { href: "/admin/cobrancas", rotulo: "Cobranças", Icone: ReceiptText, tom: "ceu", busca: "mensalidades eventos nova cobrança" },
        { href: "/admin/membros", rotulo: "Membros", Icone: Users, tom: "rosa", busca: "sócios lembrar whatsapp" },
        { href: "/admin/painel", rotulo: "Painel financeiro", Icone: ChartLine, tom: "verde", busca: "livro financeiro lançamentos saldo tesouraria" },
      ]
    : [];
  return { membro, diretoria };
}

function ativo(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/pagar");
  if (href === "/admin") return pathname === "/admin" || pathname.startsWith("/admin/pagamentos");
  return pathname.startsWith(href);
}

const sem = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const itemBase =
  "group flex w-full items-center gap-3 rounded-[10px] px-2 py-1.5 text-[15px] leading-5 transition-colors [@media(max-height:760px)]:py-1 [@media(max-height:760px)]:text-sm recolhido:justify-center recolhido:px-0";
const itemNormal = "text-texto/90 hover:bg-apagado hover:text-texto";
const quadroIcone =
  "grid size-8 shrink-0 place-items-center rounded-lg transition [@media(max-height:760px)]:size-7 group-hover:scale-105 group-active:scale-95";
const textoItem = "min-w-0 flex-1 truncate text-left recolhido:sr-only";
const iconeRodape = "grid size-9 shrink-0 place-items-center rounded-[10px] text-suave transition hover:bg-apagado hover:text-texto";

/** Menu lateral do computador, no padrão do Patrial: busca de telas, grupos, tema, recolher, usuário e sair. */
export function MenuLateral({
  admin,
  pendentes,
  nome,
  detalhe,
}: {
  admin: boolean;
  pendentes: number;
  nome: string;
  detalhe: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const { membro, diretoria } = telas(admin, pendentes);
  const iniciais = nome
    .trim()
    .split(/\s+/)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  const filtro = sem(busca.trim());
  const combina = (i: Item) => !filtro || sem(`${i.rotulo} ${i.busca ?? ""}`).includes(filtro);
  const achados = [...membro, ...diretoria].filter(combina);

  // Ctrl+K (ou ⌘K) leva direto para a busca de telas.
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.documentElement.removeAttribute("data-menu");
        localStorage.removeItem(CHAVE_MENU);
        campo.current?.focus();
      }
    }
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, []);

  function alternarMenu() {
    const recolher = !document.documentElement.hasAttribute("data-menu");
    if (recolher) {
      document.documentElement.setAttribute("data-menu", "recolhido");
      localStorage.setItem(CHAVE_MENU, "1");
    } else {
      document.documentElement.removeAttribute("data-menu");
      localStorage.removeItem(CHAVE_MENU);
    }
  }

  const link = (i: Item) => {
    const selecionado = ativo(pathname, i.href);
    return (
      <li key={i.href}>
        <Link
          href={i.href}
          title={i.rotulo}
          aria-current={selecionado ? "page" : undefined}
          onClick={() => setBusca("")}
          className={cx(itemBase, selecionado ? cx(TONS[i.tom].linha, "font-semibold") : itemNormal, "relative")}
        >
          <span className={cx(quadroIcone, selecionado ? TONS[i.tom].cheio : TONS[i.tom].icone)}>
            <i.Icone className="size-[17px]" strokeWidth={selecionado ? 2.3 : 2} aria-hidden />
          </span>
          <span className={textoItem}>{i.rotulo}</span>
          {!!i.contador && (
            <span className="rounded-full bg-laranja-500 px-2 text-[11px] leading-5 font-bold text-azul-950 tabular-nums recolhido:absolute recolhido:top-0.5 recolhido:right-1 recolhido:px-1.5 recolhido:text-[10px] recolhido:leading-4">
              {i.contador > 99 ? "99+" : i.contador}
            </span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-borda bg-superficie px-3 py-4 transition-[width] md:flex [@media(max-height:760px)]:py-3 recolhido:w-[4.5rem] recolhido:px-2.5">
      <Link href="/" className="mb-3 flex items-center gap-2.5 px-2 [@media(max-height:760px)]:mb-2 recolhido:justify-center recolhido:px-0" aria-label="UMP Jóquei, início">
        <LogoUmp className="h-9 [@media(max-height:760px)]:h-8" />
        <span className="leading-tight recolhido:sr-only">
          <span className="block text-base font-bold">UMP Jóquei</span>
          <span className="block text-xs text-suave">{admin ? "Diretoria" : "Mocidade"}</span>
        </span>
      </Link>

      <form
        role="search"
        className="relative mb-2.5 recolhido:hidden"
        onSubmit={(e) => {
          e.preventDefault();
          if (achados[0]) {
            router.push(achados[0].href);
            setBusca("");
            campo.current?.blur();
          }
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-suave" aria-hidden />
        <input
          ref={campo}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setBusca("")}
          placeholder="Buscar tela"
          aria-label="Buscar tela"
          className="h-9 w-full rounded-[10px] border border-borda bg-superficie pr-14 pl-9 text-sm outline-none placeholder:text-suave focus:border-laranja-500 focus:ring-2 focus:ring-laranja-500/30 focus-visible:outline-none"
        />
        <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md border border-borda px-1.5 font-sans text-[11px] text-suave">
          Ctrl K
        </kbd>
      </form>

      <nav aria-label="Principal" className="-mx-1 flex-1 overflow-y-auto px-1">
        {filtro ? (
          achados.length ? (
            <ul className="space-y-0.5">{achados.map(link)}</ul>
          ) : (
            <p className="px-3 py-2 text-sm text-suave">Nenhuma tela encontrada.</p>
          )
        ) : (
          <>
            <ul className="space-y-0.5">{membro.map(link)}</ul>
            {diretoria.length > 0 && (
              <>
                <p className="px-3 pt-4 pb-1 text-xs font-medium tracking-wide text-suave uppercase [@media(max-height:760px)]:pt-2.5 recolhido:hidden">Diretoria</p>
                <div className="mx-3 my-4 hidden border-t border-borda recolhido:block" />
                <ul className="space-y-0.5">{diretoria.map(link)}</ul>
              </>
            )}
          </>
        )}
      </nav>

      {/* Rodapé compacto: usuário e, ao lado, tema / recolher / sair como ícones (cabe em telas baixas). */}
      <div className="mt-2 flex items-center gap-0.5 border-t border-borda pt-2 recolhido:flex-col">
        <Link
          href="/perfil"
          title={nome}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-1.5 py-1.5 transition hover:bg-apagado recolhido:flex-none recolhido:px-1"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-azul-50 text-[13px] font-bold text-azul-700 dark:bg-azul-950 dark:text-azul-300">
            {iniciais}
          </span>
          <span className="min-w-0 leading-tight recolhido:sr-only">
            <span className="block truncate text-sm font-semibold">{nome}</span>
            <span className="block truncate text-xs text-suave">{detalhe}</span>
          </span>
        </Link>
        <ItemTema className={iconeRodape} classeTexto="sr-only" />
        <button type="button" onClick={alternarMenu} className={iconeRodape} title="Recolher ou expandir o menu">
          <PanelLeftClose className="size-[19px] recolhido:hidden" aria-hidden />
          <PanelLeftOpen className="hidden size-[19px] recolhido:block" aria-hidden />
          <span className="sr-only">Recolher menu</span>
        </button>
        <form action={sair}>
          <button
            type="submit"
            className={cx(iconeRodape, "text-red-700 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/40")}
            title="Sair"
          >
            <LogOut className="size-[19px]" aria-hidden />
            <span className="sr-only">Sair</span>
          </button>
        </form>
      </div>
    </aside>
  );
}

/** Barra fixa no rodapé do celular. Diretoria vira um item só ("Admin"), com as abas dentro. */
export function BarraInferior({ admin, pendentes }: { admin: boolean; pendentes: number }) {
  const pathname = usePathname();
  const itens: Item[] = [
    { href: "/", rotulo: "Início", Icone: Home, tom: "laranja" },
    { href: "/calendario", rotulo: "Calendário", Icone: CalendarDays, tom: "azul" },
    { href: "/historico", rotulo: "Histórico", Icone: History, tom: "violeta" },
    ...(admin ? [{ href: "/admin", rotulo: "Admin", Icone: ShieldCheck, tom: "rosa" as const, contador: pendentes }] : []),
    { href: "/perfil", rotulo: "Perfil", Icone: UserRound, tom: "verde" },
  ];

  return (
    <nav
      aria-label="Principal"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-borda bg-superficie/95 backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {itens.map(({ href, rotulo, Icone, tom, contador }) => {
          const selecionado = href === "/admin" ? pathname.startsWith("/admin") : ativo(pathname, href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={selecionado ? "page" : undefined}
                className={cx(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] transition active:scale-95",
                  selecionado ? cx("font-semibold", TONS[tom].texto) : "font-medium text-suave",
                )}
              >
                {/* Cada aba com a sua cor: tingida em repouso, cheia quando aberta. */}
                <span
                  className={cx(
                    "relative grid h-7 w-12 place-items-center rounded-full transition",
                    selecionado ? TONS[tom].cheio : cx("bg-transparent", TONS[tom].texto, "opacity-80"),
                  )}
                >
                  <Icone className="size-[21px]" strokeWidth={selecionado ? 2.3 : 1.8} aria-hidden />
                  {!!contador && (
                    <span className="absolute -top-1 right-0.5 min-w-5 rounded-full bg-laranja-500 px-1 text-center text-[10px] leading-5 font-bold text-azul-950">
                      {contador > 99 ? "99+" : contador}
                    </span>
                  )}
                </span>
                {rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
