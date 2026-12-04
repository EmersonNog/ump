"use client";

import Link from "next/link";
import { Bell, BellOff, CalendarPlus, Images, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { editarComunicado, publicarComunicado, type Resultado } from "@/app/(app)/feed-acoes";
import { BotaoEnviar } from "@/components/botao-enviar";
import { Aviso, cx } from "@/components/ui";
import { BUCKET_ARTES } from "@/lib/arte";
import { otimizarImagem } from "@/lib/imagem";
import { createClient } from "@/lib/supabase/client";

/** Comunicado em edição: id, texto e a URL da imagem atual (se houver). */
export type ComunicadoEditavel = { id: string; texto: string; imagem: string | null };

type Autor = { nome: string; iniciais: string };
const primeiroNome = (nome: string) => nome.split(" ")[0];

function Avatar({ iniciais }: { iniciais: string }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-azul-600 text-sm font-bold text-white dark:bg-azul-500">
      {iniciais}
    </span>
  );
}

/** Só diretoria: barra "No que você está pensando?" (como no Facebook) que abre a janela de criar comunicado. */
export function NovoComunicado({ autor }: { autor: Autor }) {
  const [aberto, setAberto] = useState<false | "texto" | "foto">(false);
  return (
    <>
      <div className="flex w-full items-center gap-2 sm:rounded-lg sm:border sm:border-borda sm:bg-superficie sm:px-4 sm:py-3">
        <Avatar iniciais={autor.iniciais} />
        <button
          type="button"
          onClick={() => setAberto("texto")}
          className="h-10 min-w-0 flex-1 truncate rounded-full bg-fundo px-4 text-left text-[15px] text-suave transition hover:bg-apagado"
        >
          <span className="sm:hidden">No que você está pensando?</span>
          <span className="max-sm:hidden">No que você está pensando, {primeiroNome(autor.nome)}?</span>
        </button>
        <button type="button" onClick={() => setAberto("foto")} className="grid size-10 shrink-0 place-items-center rounded-full transition hover:bg-apagado" title="Foto ou arte">
          <Images className="size-6 text-emerald-500" aria-hidden />
          <span className="sr-only">Foto ou arte</span>
        </button>
        <Link href="/calendario" className="grid size-10 shrink-0 place-items-center rounded-full transition hover:bg-apagado" title="Evento com data (calendário)">
          <CalendarPlus className="size-6 text-laranja-500" aria-hidden />
          <span className="sr-only">Evento com data</span>
        </Link>
      </div>
      {aberto && <JanelaComunicado autor={autor} abrirFoto={aberto === "foto"} aoFechar={() => setAberto(false)} />}
    </>
  );
}

/** Janela de criar (sem `comunicado`) ou editar (com `comunicado`) um comunicado, no estilo "Criar post" do Facebook. */
export function JanelaComunicado({
  autor,
  comunicado,
  abrirFoto,
  aoFechar,
}: {
  autor: Autor;
  comunicado?: ComunicadoEditavel;
  /** Abre já escolhendo a foto (ícone de foto da barra). */
  abrirFoto?: boolean;
  aoFechar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const seletor = useRef<HTMLInputElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const [texto, setTexto] = useState(comunicado?.texto ?? "");
  const [notificar, setNotificar] = useState(true);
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
    if (abrirFoto) seletor.current?.click();
    else campo.current?.focus();
  }, [abrirFoto]);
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

  // Texto curto e sem imagem fica grande, como no Facebook.
  const grande = !previa && texto.length < 85;

  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      aria-labelledby="janela-comunicado"
      className="animate-entrar m-auto w-[min(32rem,calc(100%-1.5rem))] rounded-[14px] border border-borda bg-superficie p-0 text-texto shadow-2xl backdrop:bg-azul-950/50 backdrop:backdrop-blur-[2px]"
    >
      <form action={acao}>
        <div className="relative border-b border-borda px-14 py-4 text-center">
          <h2 id="janela-comunicado" className="text-xl font-bold">
            {editando ? "Editar comunicado" : "Criar comunicado"}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Fechar"
            className="absolute top-1/2 right-3 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-apagado text-suave hover:text-texto"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="space-y-3 p-4">
          {estado.erro && <Aviso>{estado.erro}</Aviso>}
          {comunicado && <input type="hidden" name="id" value={comunicado.id} />}

          <div className="flex items-center gap-2.5">
            <Avatar iniciais={autor.iniciais} />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold">{autor.nome}</p>
              {!editando && (
                <button
                  type="button"
                  onClick={() => setNotificar(!notificar)}
                  aria-pressed={notificar}
                  className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-apagado px-2 py-0.5 text-xs font-semibold text-texto/80 hover:bg-borda"
                >
                  {notificar ? <Bell className="size-3.5" aria-hidden /> : <BellOff className="size-3.5" aria-hidden />}
                  {notificar ? "Notificar membros" : "Sem notificação"}
                </button>
              )}
              {!editando && notificar && <input type="hidden" name="avisar" value="on" />}
            </div>
          </div>

          <textarea
            name="texto"
            required
            maxLength={2000}
            ref={campo}
            rows={previa ? 2 : grande ? 4 : 5}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={`No que você está pensando, ${primeiroNome(autor.nome)}?`}
            aria-label="Texto do comunicado"
            className={cx(
              "block w-full resize-none bg-transparent outline-none placeholder:text-suave/80",
              grande ? "text-2xl leading-snug" : "text-[15px] leading-relaxed",
            )}
          />

          {previa && (
            <div className="relative overflow-hidden rounded-lg border border-borda bg-apagado/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previa} alt="Prévia da imagem" className="max-h-72 w-full object-contain" />
              <div className="absolute top-2 right-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => seletor.current?.click()}
                  className="h-8 rounded-full bg-black/60 px-3 text-xs font-semibold text-white hover:bg-black/75"
                >
                  Trocar
                </button>
                <button type="button" onClick={tirarImagem} className="grid size-8 place-items-center rounded-full bg-black/60 text-white hover:bg-black/75" aria-label="Remover imagem">
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          )}
          {erroImagem && <Aviso>{erroImagem}</Aviso>}

          <input ref={seletor} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={escolher} aria-label="Imagem do comunicado" tabIndex={-1} />

          <div className="flex items-center justify-between rounded-lg border border-borda px-4 py-2.5">
            <span className="text-[15px] font-semibold">Adicionar ao comunicado</span>
            <span className="flex items-center gap-1">
              <button type="button" onClick={() => seletor.current?.click()} className="grid size-9 place-items-center rounded-full hover:bg-apagado" title="Foto ou arte">
                <Images className="size-6 text-emerald-500" aria-hidden />
                <span className="sr-only">Foto ou arte</span>
              </button>
              {!editando && (
                <Link href="/calendario" className="grid size-9 place-items-center rounded-full hover:bg-apagado" title="Evento com data? Cadastre no calendário (aparece com Vou / Não vou)">
                  <CalendarPlus className="size-6 text-laranja-500" aria-hidden />
                  <span className="sr-only">Evento com data: cadastrar no calendário</span>
                </Link>
              )}
            </span>
          </div>

          <BotaoEnviar className="w-full" disabled={!texto.trim()}>
            {editando ? "Salvar" : "Publicar"}
          </BotaoEnviar>
        </div>
      </form>
    </dialog>
  );
}
