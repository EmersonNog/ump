"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartLine, ClipboardList, FileCheck, ReceiptText, UserCheck, Users } from "lucide-react";
import { TOM_MENU } from "@/components/navegacao";
import { cx, segmentos } from "@/components/ui";

/** Mesmos ícones do menu lateral; a aba aberta leva a cor do menu (azul no claro, laranja no escuro). */
const ABAS = [
  { href: "/admin", rotulo: "Comprovantes", Icone: FileCheck },
  { href: "/admin/cobrancas", rotulo: "Cobranças", Icone: ReceiptText },
  { href: "/admin/aprovacoes", rotulo: "Aprovações", Icone: UserCheck },
  { href: "/admin/membros", rotulo: "Membros", Icone: Users },
  { href: "/admin/fichas", rotulo: "Fichas", Icone: ClipboardList },
  { href: "/admin/painel", rotulo: "Painel financeiro", Icone: ChartLine },
] as const;

export function AbasAdmin() {
  const pathname = usePathname();
  return (
    <nav aria-label="Administração" className="mb-6 md:hidden">
      <ul className={cx(segmentos.grupo, "w-full")}>
        {ABAS.map(({ href, rotulo, Icone }) => {
          const ativa = href === "/admin" ? pathname === "/admin" || pathname.startsWith("/admin/pagamentos") : pathname.startsWith(href);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={ativa ? "page" : undefined}
                className={cx(segmentos.item, "inline-flex items-center gap-1.5", ativa && segmentos.ativo, ativa && "dark:!text-laranja-400")}
              >
                <Icone className={cx("size-4", ativa ? TOM_MENU.texto : "text-suave")} strokeWidth={ativa ? 2.3 : 2} aria-hidden />
                {rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
