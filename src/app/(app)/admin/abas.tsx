"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartLine, FileCheck, ReceiptText, Users } from "lucide-react";
import { TONS } from "@/components/navegacao";
import { cx, segmentos } from "@/components/ui";

/** Mesmas cores do menu lateral, para cada aba ser reconhecida pela cor. */
const ABAS = [
  { href: "/admin", rotulo: "Comprovantes", Icone: FileCheck, tom: "laranja" },
  { href: "/admin/cobrancas", rotulo: "Cobranças", Icone: ReceiptText, tom: "ceu" },
  { href: "/admin/membros", rotulo: "Membros", Icone: Users, tom: "rosa" },
  { href: "/admin/painel", rotulo: "Painel financeiro", Icone: ChartLine, tom: "verde" },
] as const;

export function AbasAdmin() {
  const pathname = usePathname();
  return (
    <nav aria-label="Administração" className="mb-6 md:hidden">
      <ul className={cx(segmentos.grupo, "w-full")}>
        {ABAS.map(({ href, rotulo, Icone, tom }) => {
          const ativa = href === "/admin" ? pathname === "/admin" || pathname.startsWith("/admin/pagamentos") : pathname.startsWith(href);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={ativa ? "page" : undefined}
                className={cx(segmentos.item, "inline-flex items-center gap-1.5", ativa && segmentos.ativo)}
              >
                <Icone className={cx("size-4", TONS[tom].texto)} strokeWidth={ativa ? 2.3 : 2} aria-hidden />
                {rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
