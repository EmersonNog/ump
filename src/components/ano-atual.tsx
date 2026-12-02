"use client";

/**
 * Ano corrente calculado no navegador. Páginas pré-renderizadas no build congelariam o ano do deploy;
 * aqui o HTML estático traz o ano do build e a hidratação corrige (daí o suppressHydrationWarning).
 */
export function AnoAtual() {
  return <span suppressHydrationWarning>{new Date().getFullYear()}</span>;
}
