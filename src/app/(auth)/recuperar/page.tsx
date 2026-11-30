import type { Metadata } from "next";
import { FormRecuperar } from "../formularios";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function PaginaRecuperar() {
  return (
    <>
      <h1 className="mb-1.5 text-3xl font-bold tracking-tight sm:text-4xl">Recuperar senha</h1>
      <p className="mb-7 text-[15px] text-suave">Enviaremos um link para você criar uma nova senha.</p>
      <FormRecuperar />
    </>
  );
}
