"use client";

import Link from "next/link";
import { CalendarPlus, ImagePlus, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { editarComunicado, publicarComunicado, type Resultado } from "@/app/(app)/feed-acoes";
import { BotaoEnviar } from "@/components/botao-enviar";
import { AreaTexto, Aviso, Botao } from "@/components/ui";
import { BUCKET_ARTES } from "@/lib/arte";
import { otimizarImagem } from "@/lib/imagem";
import { createClient } from "@/lib/supabase/client";

/** Comunicado em edição: id, texto e a URL da imagem atual (se houver). */
export type ComunicadoEditavel = { id: string; texto: string; imagem: string | null };

/** Só diretoria: o conteúdo (`children`) vira o botão que abre a janela de publicação (texto + imagem opcional). */
export function NovoComunicado({ nome, children }: { nome: string; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="group w-full" title={`Novo comunicado, ${nome.split(" ")[0]}`}>
        {children}
      </button>
      {aberto && <JanelaComunicado aoFechar={() => setAberto(false)} />}
    </>
  );
}

/** Janela de publicar (sem `comunicado`) ou editar (com `comunicado`) um comunicado. */
export function JanelaComunicado({ comunicado, aoFechar }: { comunicado?: ComunicadoEditavel; aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(comunicado?.imagem ?? null);
  const [removerAtual, setRemoverAtual] = useState(false);
  const [erroImagem, setErroImagem] = useState<string | null>(null);
  const editando = Boolean(comunicado);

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
    } else if (removerAtual) {
      form.set("remover_imagem", "on");
    }
    return comunicado ? editarComunicado(anterior, form) : publicarComunicado(anterior, form);
  }, {});

  useEffect(() => {
    ref.current?.showModal();
  }, []);
  useEffect(() => {
    if (estado.sucesso) aoFechar();
  }, [estado, aoFechar]);
  useEffect(() => () => {
    if (previa?.startsWith("blob:")) URL.revokeObjectURL(previa);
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
    setRemoverAtual(false);
  }

  function tirarImagem() {
    setArquivo(null);
    setPrevia(null);
    setRemoverAtual(Boolean(comunicado?.imagem));
  }

  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      aria-labelledby="janela-comunicado"
      className="animate-entrar m-auto w-[min(34rem,calc(100%-2rem))] rounded-[14px] border border-borda bg-superficie p-0 text-texto shadow-2xl backdrop:bg-azul-950/50 backdrop:backdrop-blur-[2px]"
    >
      <form action={acao} className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 id="janela-comunicado" className="text-lg font-semibold">
            {editando ? "Editar comunicado" : "Novo comunicado"}
          </h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Fechar" className="grid size-9 place-items-center rounded-full text-suave hover:bg-apagado">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {estado.erro && <Aviso>{estado.erro}</Aviso>}
        {comunicado && <input type="hidden" name="id" value={comunicado.id} />}

        <AreaTexto
          name="texto"
          required
          maxLength={2000}
          autoFocus
          rows={5}
          defaultValue={comunicado?.texto}
          placeholder="Ex.: O ensaio de sábado foi transferido para as 16h. Tragam 1 kg de alimento para a campanha."
          aria-label="Texto do comunicado"
        />

        {previa ? (
          <div className="relative overflow-hidden rounded-xl border border-borda bg-apagado/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previa} alt="Prévia da imagem" className="max-h-72 w-full object-contain" />
            <div className="absolute top-2 right-2 flex gap-1.5">
              <label className="grid h-8 cursor-pointer place-items-center rounded-full bg-black/60 px-3 text-xs font-semibold text-white hover:bg-black/75">
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={escolher} aria-label="Trocar imagem" />
                Trocar
              </label>
              <button type="button" onClick={tirarImagem} className="grid size-8 place-items-center rounded-full bg-black/60 text-white hover:bg-black/75" aria-label="Remover imagem">
                <X className="size-4" aria-hidden />
              </button>
            </div>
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

        {!editando && (
          <>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-texto/80 select-none">
              <input type="checkbox" name="avisar" defaultChecked className="size-4 shrink-0 accent-laranja-600" />
              Notificar os membros
            </label>
            <p className="flex items-center gap-2 text-[13px] text-suave">
              <CalendarPlus className="size-4 shrink-0" aria-hidden />
              <span>
                É um evento com data?{" "}
                <Link href="/calendario" className="font-semibold text-azul-700 hover:underline dark:text-azul-300">
                  Cadastre no calendário
                </Link>{" "}
                e ele aparece no feed com &ldquo;Vou / Não vou&rdquo;.
              </span>
            </p>
          </>
        )}

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Botao type="button" variante="secundario" onClick={() => ref.current?.close()}>
            Cancelar
          </Botao>
          <BotaoEnviar>{editando ? "Salvar" : "Publicar"}</BotaoEnviar>
        </div>
      </form>
    </dialog>
  );
}
