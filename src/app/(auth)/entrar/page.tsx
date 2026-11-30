import type { Metadata } from "next";
import { FormEntrar } from "../formularios";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaEntrar({ searchParams }: PageProps<"/entrar">) {
  const { voltar, erro } = await searchParams;
  return (
    <>
      <h1 className="mb-1.5 text-3xl font-bold tracking-tight sm:text-4xl">Entrar</h1>
      <p className="mb-7 text-[15px] text-suave">Use seu e-mail e senha de acesso.</p>
      <FormEntrar
        voltar={typeof voltar === "string" ? voltar : "/"}
        aviso={erro === "link" ? "O link expirou ou já foi usado. Solicite um novo." : undefined}
      />
    </>
  );
}
