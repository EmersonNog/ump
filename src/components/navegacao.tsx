"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  ChartLine,
  ClipboardList,
  FileCheck,
  History,
  Home,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Search,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sair } from "@/app/(auth)/actions";
import { CHAVE_MENU } from "@/lib/tema";
import { CampoAparelho } from "./campo-aparelho";
import { LogoUmp } from "./logo-ump";
import { ItemTema } from "./tema";
import { cx } from "./ui";

type Item = { href: string; rotulo: string; Icone: typeof Home; contador?: number; busca?: string };

/**
 * Menu num tom só: azul da marca no modo claro e laranja no escuro (o azul royal some no fundo marinho).
 * Ícone num quadradinho de tom claro e, na tela aberta, a cor cheia.
 */
export const TOM_MENU = {
  icone: "bg-azul-50 text-azul-700 dark:bg-laranja-950/60 dark:text-laranja-300",
  cheio: "bg-azul-600 text-white dark:bg-laranja-500",
  linha: "bg-azul-50/80 text-azul-900 dark:bg-laranja-950/40 dark:text-laranja-100",
  texto: "text-azul-700 dark:text-laranja-400",
} as const;

/** Telas do app; `busca` acrescenta sinônimos para o "Buscar tela". */
function telas(admin: boolean, pendentes: number, aprovacoes: number) {
  const membro: Item[] = [
    { href: "/", rotulo: "Início", Icone: Home, busca: "feed eventos comunicados avisos curtir comentar" },
    { href: "/mensalidades", rotulo: "Mensalidades", Icone: Wallet, busca: "pagar mensalidade pix cobranças em aberto" },
    { href: "/calendario", rotulo: "Calendário", Icone: CalendarDays, busca: "agenda eventos presença" },
    { href: "/historico", rotulo: "Histórico", Icone: History, busca: "pagamentos comprovantes enviados" },
    { href: "/perfil", rotulo: "Perfil", Icone: UserRound, busca: "conta dados telefone tema notificações ficha cadastral formulário" },
  ];
  const diretoria: Item[] = admin
    ? [
        { href: "/admin", rotulo: "Comprovantes", Icone: FileCheck, contador: pendentes, busca: "conferir pago análise" },
        { href: "/admin/cobrancas", rotulo: "Cobranças", Icone: ReceiptText, busca: "mensalidades eventos nova cobrança" },
        { href: "/admin/aprovacoes", rotulo: "Aprovações", Icone: UserCheck, contador: aprovacoes, busca: "cadastro novo aprovar recusar liberar acesso" },
        { href: "/admin/membros", rotulo: "Membros", Icone: Users, busca: "sócios lembrar whatsapp" },
        { href: "/admin/fichas", rotulo: "Fichas cadastrais", Icone: ClipboardList, busca: "formulário dados campanha atualização deficiência" },
        { href: "/admin/painel", rotulo: "Painel financeiro", Icone: ChartLine, busca: "livro financeiro lançamentos saldo tesouraria" },
      ]
    : [];
  return { membro, diretoria };
}

function ativo(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/mensalidades") return pathname.startsWith("/mensalidades") || pathname.startsWith("/pagar");
  if (href === "/admin") return pathname === "/admin" || pathname.startsWith("/admin/pagamentos");
  if (href === "/perfil") return pathname.startsWith("/perfil") || pathname.startsWith("/ficha");
  return pathname.startsWith(href);
}

const sem = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const itemBase =
  "group flex w-full items-center gap-3 rounded-[10px] px-2 py-1.5 text-[15px] leading-5 transition-colors [@media(max-height:760px)]:py-1 [@media(max-height:760px)]:text-sm recolhido:justify-center recolhido:px-0";
const itemNormal = "text-texto/90 hover:bg-apagado hover:text-texto";
const quadroIcone =
  "grid size-8 shrink-0 place-items-center rounded-lg transition [@media(max-height:760px)]:size-7 group-active:scale-95";
const textoItem = "min-w-0 flex-1 truncate text-left recolhido:sr-only";
const iconeRodape = "grid size-9 shrink-0 place-items-center rounded-[10px] text-suave transition hover:bg-apagado hover:text-texto";

/** Menu lateral do computador, no padrão do Patrial: busca de telas, grupos, tema, recolher, usuário e sair. */
export function MenuLateral({
  admin,
  pendentes,
  aprovacoes,
  nome,
  detalhe,
}: {
  admin: boolean;
  pendentes: number;
  aprovacoes: number;
  nome: string;
  detalhe: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const { membro, diretoria } = telas(admin, pendentes, aprovacoes);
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
          className={cx(itemBase, selecionado ? cx(TOM_MENU.linha, "font-semibold") : itemNormal, "relative")}
        >
          <span className={cx(quadroIcone, selecionado ? TOM_MENU.cheio : TOM_MENU.icone)}>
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
          <CampoAparelho />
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
    { href: "/", rotulo: "Início", Icone: Home },
    { href: "/mensalidades", rotulo: "Mensalidades", Icone: Wallet },
    { href: "/calendario", rotulo: "Calendário", Icone: CalendarDays },
    // Com o item Admin a barra lotaria: para a diretoria, o Histórico fica dentro de Mensalidades.
    ...(admin ? [] : [{ href: "/historico", rotulo: "Histórico", Icone: History }]),
    ...(admin ? [{ href: "/admin", rotulo: "Admin", Icone: ShieldCheck, contador: pendentes }] : []),
    { href: "/perfil", rotulo: "Perfil", Icone: UserRound },
  ];

  return (
    <nav
      aria-label="Principal"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-borda bg-superficie/95 backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {itens.map(({ href, rotulo, Icone, contador }) => {
          const selecionado = href === "/admin" ? pathname.startsWith("/admin") : ativo(pathname, href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={selecionado ? "page" : undefined}
                className={cx(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] transition active:scale-95",
                  selecionado ? cx("font-semibold", TOM_MENU.texto) : "font-medium text-suave",
                )}
              >
                <span
                  className={cx(
                    "relative grid h-7 w-12 place-items-center rounded-full transition",
                    selecionado && TOM_MENU.cheio,
                  )}
                >
                  <Icone className="size-[21px]" strokeWidth={selecionado ? 2.3 : 1.8} aria-hidden />
                  {!!contador && (
                    // O anel na cor da barra separa o contador da pílula laranja da aba ativa (modo escuro).
                    <span className="absolute -top-1.5 right-0 min-w-5 rounded-full bg-laranja-500 px-1 text-center text-[10px] leading-5 font-bold text-azul-950 ring-2 ring-superficie">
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
