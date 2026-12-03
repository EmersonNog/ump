"use client";

import { ImagePlus, Megaphone, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { publicarComunicado, type Resultado } from "@/app/(app)/feed-acoes";
import { BotaoEnviar } from "@/components/botao-enviar";
import { AreaTexto, Aviso, Botao } from "@/components/ui";
import { BUCKET_ARTES } from "@/lib/arte";
import { otimizarImagem } from "@/lib/imagem";
import { createClient } from "@/lib/supabase/client";

/** Só diretoria: caixa "Escreva um comunicado…" que abre a janela de publicação (texto + imagem opcional). */
export function NovoComunicado({ nome }: { nome: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="flex w-full items-center gap-3 rounded-[14px] border border-borda bg-superficie px-4 py-3 text-left transition hover:border-azul-300 dark:hover:border-azul-700"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-laranja-50 text-laranja-700 dark:bg-laranja-950/50 dark:text-laranja-300">
          <Megaphone className="size-5" aria-hidden />
        </span>
        <span className="h-10 flex-1 rounded-full bg-fundo px-4 text-[15px] leading-10 text-suave">
          Escreva um comunicado, {nome.split(" ")[0]}…
        </span>
        <ImagePlus className="size-5 shrink-0 text-suave max-sm:hidden" aria-hidden />
      </button>
      {aberto && <Janela aoFechar={() => setAberto(false)} />}
    </>
  );
}

function Janela({ aoFechar }: { aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [erroImagem, setErroImagem] = useState<string | null>(null);

  // A imagem sobe direto do navegador para o Storage; a ação do servidor só recebe o caminho.
  const [estado, acao] = useActionState(async (anterior: Resultado, form: FormData): Promise<Resultado> => {
    if (arquivo) {
      const extensao = arquivo.type === "image/png" ? "png" : arquivo.type === "image/webp" ? "webp" : "jpg";
      const caminho = `${crypto.randomUUID()}.${extensao}`;
      const { error } = await createClient()
        .storage.from(BUCKET_ARTES)
        .upload(caminho, arquivo, { contentType: arquivo.type, cacheControl: "31536000", upsert: false });
      if (error) return { erro: "Falha ao enviar a imagem. Verifique sua conexão e tente de novo." };
      form.set("imagem", caminho);
    }
    return publicarComunicado(anterior, form);
  }, {});

  useEffect(() => {
    ref.current?.showModal();
  }, []);
  useEffect(() => {
    if (estado.sucesso) aoFechar();
  }, [estado, aoFechar]);
  useEffect(() => () => {
    if (previa) URL.revokeObjectURL(previa);
  }, [previa]);

  async function escolher(e: React.ChangeEvent<HTMLInputElement>) {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original) return;
    setErroImagem(null);
    const otimizado = await otimizarImagem(original, 1600);
    if (!["image/jpeg", "image/png", "image/webp"].includes(otimizado.type)) return setErroImagem("Use uma imagem JPG, PNG ou WebP.");
    if (otimizado.size > 5 * 1024 * 1024) return setErroImagem("Imagem muito grande (máx. 5 MB).");
    setArquivo(otimizado);
    setPrevia(URL.createObjectURL(otimizado));
  }

  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      aria-labelledby="novo-comunicado"
      className="animate-entrar m-auto w-[min(34rem,calc(100%-2rem))] rounded-[14px] border border-borda bg-superficie p-0 text-texto shadow-2xl backdrop:bg-azul-950/50 backdrop:backdrop-blur-[2px]"
    >
      <form action={acao} className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 id="novo-comunicado" className="text-lg font-semibold">
            Novo comunicado
          </h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Fechar" className="grid size-9 place-items-center rounded-full text-suave hover:bg-apagado">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {estado.erro && <Aviso>{estado.erro}</Aviso>}

        <AreaTexto
          name="texto"
          required
          maxLength={2000}
          autoFocus
          rows={5}
          placeholder="Ex.: O ensaio de sábado foi transferido para as 16h. Tragam 1 kg de alimento para a campanha."
          aria-label="Texto do comunicado"
        />

        {previa ? (
          <div className="relative overflow-hidden rounded-xl border border-borda bg-apagado/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previa} alt="Prévia da imagem" className="max-h-72 w-full object-contain" />
            <button
              type="button"
              onClick={() => {
                setArquivo(null);
                setPrevia(null);
              }}
              className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/60 text-white hover:bg-black/75"
              aria-label="Remover imagem"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-borda px-4 py-3 transition focus-within:border-laranja-500 hover:border-azul-300 hover:bg-azul-50/40 dark:hover:border-azul-700 dark:hover:bg-azul-950/30">
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={escolher} aria-label="Imagem do comunicado" />
            <span className="grid size-9 place-items-center rounded-[10px] bg-azul-50 text-azul-700 dark:bg-azul-950/60 dark:text-azul-300">
              <ImagePlus className="size-[18px]" aria-hidden />
            </span>
            <span className="text-sm">
              <span className="block font-semibold">Adicionar imagem</span>
              <span className="text-xs text-suave">Opcional · JPG, PNG ou WebP, até 5 MB</span>
            </span>
          </label>
        )}
        {erroImagem && <Aviso>{erroImagem}</Aviso>}

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-texto/80 select-none">
          <input type="checkbox" name="avisar" defaultChecked className="size-4 shrink-0 accent-laranja-600" />
          Notificar os membros
        </label>

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Botao type="button" variante="secundario" onClick={() => ref.current?.close()}>
            Cancelar
          </Botao>
          <BotaoEnviar>Publicar</BotaoEnviar>
        </div>
      </form>
    </dialog>
  );
}
