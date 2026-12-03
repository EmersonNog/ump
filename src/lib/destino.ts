/**
 * Só aceita caminhos internos do próprio app (evita redirecionamento aberto).
 * Resolve como o navegador resolveria — descarta tabulação/quebra de linha e trata `\` como `/` —
 * e exige que a origem continue sendo a nossa.
 */
export function destinoSeguro(valor: string | null | undefined): string {
  if (!valor || !valor.startsWith("/")) return "/";
  const base = "http://interno.invalid";
  try {
    const url = new URL(valor, base);
    return url.origin === base ? `${url.pathname}${url.search}${url.hash}` : "/";
  } catch {
    return "/";
  }
}
