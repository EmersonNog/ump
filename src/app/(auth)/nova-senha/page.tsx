import type { Metadata } from "next";
import { FormNovaSenha } from "../formularios";

export const metadata: Metadata = { title: "Nova senha" };

export default function PaginaNovaSenha() {
  return (
    <>
      <h1 className="mb-7 text-3xl font-bold tracking-tight sm:text-4xl">Crie uma nova senha</h1>
      <FormNovaSenha />
    </>
  );
}
