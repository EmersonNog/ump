"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx, segmentos } from "@/components/ui";

const ABAS = [
  { href: "/admin", rotulo: "Comprovantes" },
  { href: "/admin/cobrancas", rotulo: "Cobranças" },
  { href: "/admin/membros", rotulo: "Membros" },
  { href: "/admin/painel", rotulo: "Painel financeiro" },
];

export function AbasAdmin() {
  const pathname = usePathname();
  return (
    <nav aria-label="Administração" className="mb-6 md:hidden">
      <ul className={cx(segmentos.grupo, "w-full")}>
        {ABAS.map(({ href, rotulo }) => {
          const ativa = href === "/admin" ? pathname === "/admin" || pathname.startsWith("/admin/pagamentos") : pathname.startsWith(href);
          return (
            <li key={href} className="shrink-0">
              <Link href={href} aria-current={ativa ? "page" : undefined} className={cx(segmentos.item, ativa && segmentos.ativo)}>
                {rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
