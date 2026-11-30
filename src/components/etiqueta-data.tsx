import type { Cobranca } from "@/lib/cobrancas";
import { cx } from "./ui";

const mesCurto = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });

/**
 * Bloco de data quadrado à esquerda das linhas de cobrança e eventos.
 * Evento (fundo laranja): dia grande + mês pequeno. Mensalidade (fundo azul): mês grande + ano
 * pequeno, para não confundir "26" (dia) com 2026 (ano).
 */
export function EtiquetaData({ cobranca }: { cobranca: Pick<Cobranca, "tipo" | "competencia" | "vencimento"> }) {
  const referencia = cobranca.tipo === "mensalidade" ? cobranca.competencia : cobranca.vencimento;
  const dataRef = referencia ? new Date(`${referencia}T00:00:00Z`) : null;
  const mesTexto = dataRef ? mesCurto.format(dataRef).replace(".", "") : "";
  const mes = mesTexto.charAt(0).toUpperCase() + mesTexto.slice(1);
  const evento = cobranca.tipo === "evento";

  return (
    <div
      className={cx(
        "grid w-12 shrink-0 rounded-xl py-1.5 text-center leading-tight",
        evento
          ? "bg-laranja-50 text-laranja-800 dark:bg-laranja-950/60 dark:text-laranja-200"
          : "bg-azul-50 text-azul-700 dark:bg-azul-950/60 dark:text-azul-200",
      )}
    >
      <span className="text-lg font-bold tabular-nums">{!dataRef ? "—" : evento ? dataRef.getUTCDate() : mes}</span>
      <span className="text-xs font-semibold tabular-nums">{!dataRef ? "" : evento ? mes : dataRef.getUTCFullYear()}</span>
    </div>
  );
}
