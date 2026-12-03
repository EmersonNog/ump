import type { Metadata } from "next";
import { FormCadastrar } from "../formularios";

export const metadata: Metadata = { title: "Cadastro" };

export default function PaginaCadastrar() {
  return (
    <>
      <h1 className="mb-1.5 text-3xl font-bold tracking-tight sm:text-4xl">Criar conta</h1>
      <p className="mb-7 text-[15px] text-suave">
        Use seu nome completo para a diretoria identificar seus pagamentos. O acesso é liberado depois que a diretoria aprovar o cadastro.
      </p>
      <FormCadastrar />
    </>
  );
}
