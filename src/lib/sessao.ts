/** A sessão veio de um link de recuperação/e-mail (não de login com senha)? Lê o `amr` do JWT. */
export function sessaoPorLink(amr: unknown) {
  return (
    Array.isArray(amr) &&
    amr.some((m) => ["recovery", "otp", "magiclink"].includes(typeof m === "string" ? m : (m as { method?: string })?.method ?? ""))
  );
}
