import type { Metadata } from "next";
import { Aviso, Titulo } from "@/components/ui";
import { exigirSessao } from "@/lib/auth";
import { fichaPendente } from "@/lib/ficha";
import { FormFicha } from "./form-ficha";

export const metadata: Metadata = { title: "Ficha cadastral" };

const quando = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

export default async function PaginaFicha() {
  const { supabase, perfil } = await exigirSessao();
  const [{ data: ficha }, { data: campanha }] = await Promise.all([
    supabase.from("fichas").select("*").eq("membro_id", perfil.id).maybeSingle(),
    supabase.from("campanhas_ficha").select("criada_em").order("criada_em", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const pendente = fichaPendente(ficha, campanha?.criada_em ?? null);

  return (
    <div className="mx-auto max-w-3xl">
      <Titulo
        migalha="Perfil › Ficha cadastral"
        subtitulo={
          ficha
            ? `Atualizada em ${quando.format(new Date(ficha.atualizado_em))}. Mudou algo? É só ajustar e salvar.`
            : "Preencha uma vez; depois você volta aqui quando algo mudar."
        }
      >
        Ficha cadastral
      </Titulo>

      {ficha && pendente && (
        <div className="mb-5">
          <Aviso tipo="info">A diretoria pediu para revisar os dados. Confira as respostas e salve, mesmo que nada tenha mudado.</Aviso>
        </div>
      )}

      <FormFicha ficha={ficha} nomeSugerido={perfil.nome} />
    </div>
  );
}
