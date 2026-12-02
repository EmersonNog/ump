"use client";

import { Check, Clock, ImagePlus, MapPin, Pencil, RefreshCcw, Trash2, X } from "lucide-react";
import { useActionState, useEffect, useOptimistic, useState, useTransition } from "react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { AreaTexto, Aviso, Botao, Campo, Entrada, cx } from "@/components/ui";
import { BUCKET_ARTES } from "@/lib/arte";
import { otimizarImagem } from "@/lib/imagem";
import { createClient } from "@/lib/supabase/client";
import { excluirEventoAgenda, responderPresenca, salvarEventoAgenda, type Resultado } from "./actions";

export type EventoAgenda = {
  id: string;
  titulo: string;
  /** "YYYY-MM-DD" */
  data: string;
  /** "HH:MM" */
  hora: string | null;
  local: string | null;
  descricao: string | null;
  /** URL pública da arte de divulgação. */
  arte: string | null;
  minhaResposta: boolean | null;
  vao: number;
  naoVao: number;
  /** Só para a diretoria. */
  nomesVao?: string[];
  nomesNaoVao?: string[];
};

const diaSemana = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const CORES_AVATAR = ["bg-laranja-500 text-azul-950", "bg-azul-600 text-white", "bg-emerald-700 text-white", "bg-violet-600 text-white"];

/** Cartão de uma programação: detalhes, quem vai e (para o membro) os botões "Vou" / "Não vou". */
export function CartaoEvento({ evento, hoje, admin, aoEditar }: { evento: EventoAgenda; hoje: string; admin: boolean; aoEditar: () => void }) {
  // Resposta otimista: muda na hora do toque e volta sozinha se o servidor recusar.
  const [resposta, setRespostaOtimista] = useOptimistic(evento.minhaResposta);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const passou = evento.data < hoje;

  function responder(vai: boolean) {
    const nova = resposta === vai ? null : vai;
    setErro(null);
    iniciar(async () => {
      setRespostaOtimista(nova);
      const r = await responderPresenca(evento.id, nova);
      if (r.erro) setErro(r.erro);
    });
  }

  // Contagem já considerando a resposta otimista do próprio membro.
  const ajuste = (valor: boolean) => (resposta === valor ? 1 : 0) - (evento.minhaResposta === valor ? 1 : 0);
  const vao = evento.vao + ajuste(true);
  const naoVao = evento.naoVao + ajuste(false);
  const dia = new Date(`${evento.data}T00:00:00Z`);

  return (
    <article className={cx("rounded-[14px] border border-borda bg-superficie p-4 sm:p-[18px]", passou && "opacity-75")}>
      <div className="flex items-center gap-3.5">
        <div className="grid w-14 shrink-0 rounded-xl bg-laranja-50 py-2 text-center leading-tight text-laranja-800 dark:bg-laranja-950/60 dark:text-laranja-200">
          <span className="text-[22px] font-bold tabular-nums">{Number(evento.data.slice(8))}</span>
          <span className="text-xs font-semibold">{diaSemana.format(dia).replace(".", "")}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] font-semibold leading-snug break-words">{evento.titulo}</h3>
          <p className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-[13px] text-suave">
            {evento.hora && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-[15px]" aria-hidden /> {evento.hora.replace(":", "h")}
              </span>
            )}
            {evento.local && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="size-[15px] shrink-0" aria-hidden /> <span className="truncate">{evento.local}</span>
              </span>
            )}
          </p>
        </div>
        {admin && (
          <div className="-mr-1 flex shrink-0 self-start">
            <button
              type="button"
              onClick={aoEditar}
              aria-label={`Editar ${evento.titulo}`}
              className="grid size-9 place-items-center rounded-lg text-suave transition hover:bg-apagado hover:text-texto"
            >
              <Pencil className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setConfirmarExclusao(true)}
              aria-label={`Excluir ${evento.titulo}`}
              className="grid size-9 place-items-center rounded-lg text-suave transition hover:bg-apagado hover:text-red-700 dark:hover:text-red-400"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {evento.arte && (
        <a
          href={evento.arte}
          target="_blank"
          rel="noreferrer"
          title="Abrir a arte em tamanho real"
          className="mt-3.5 block overflow-hidden rounded-xl border border-borda bg-apagado/60"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={evento.arte}
            alt={`Arte de divulgação: ${evento.titulo}`}
            loading="lazy"
            className="mx-auto max-h-[28rem] w-auto object-contain"
          />
        </a>
      )}

      {evento.descricao && <p className="mt-3 text-sm whitespace-pre-line text-texto/85">{evento.descricao}</p>}

      {confirmarExclusao && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[10px] bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200">
          <span className="flex-1">Excluir este evento e as respostas?</span>
          <Botao
            variante="perigo"
            className="h-9 px-3"
            disabled={pendente}
            onClick={() =>
              iniciar(async () => {
                const r = await excluirEventoAgenda(evento.id);
                if (r.erro) setErro(r.erro);
              })
            }
          >
            Excluir
          </Botao>
          <Botao variante="fantasma" className="h-9 px-3" onClick={() => setConfirmarExclusao(false)}>
            Cancelar
          </Botao>
        </div>
      )}

      {erro && (
        <div className="mt-3">
          <Aviso>{erro}</Aviso>
        </div>
      )}

      {/* Presença */}
      <div className="mt-4">
        {passou ? (
          <p className="text-sm text-suave">
            Já aconteceu
            {resposta !== null && ` · você ${resposta ? "foi confirmado" : "disse que não iria"}`}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5" role="group" aria-label={`Você vai em ${evento.titulo}?`}>
            <button
              type="button"
              aria-pressed={resposta === true}
              onClick={() => responder(true)}
              className={cx(
                "flex h-11 items-center justify-center gap-2 rounded-[10px] border text-sm font-semibold transition",
                resposta === true
                  ? "border-emerald-700 bg-emerald-700 text-white"
                  : "border-borda bg-superficie text-texto hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-300",
              )}
            >
              <Check className="size-4" aria-hidden /> Vou
            </button>
            <button
              type="button"
              aria-pressed={resposta === false}
              onClick={() => responder(false)}
              className={cx(
                "flex h-11 items-center justify-center gap-2 rounded-[10px] border text-sm font-semibold transition",
                resposta === false
                  ? "border-red-700 bg-red-700 text-white"
                  : "border-borda bg-superficie text-texto hover:border-red-400 hover:text-red-700 dark:hover:text-red-300",
              )}
            >
              <X className="size-4" aria-hidden /> Não vou
            </button>
          </div>
        )}
        <div className="mt-3 flex items-center gap-2.5 text-[13px] text-suave tabular-nums">
          {(evento.nomesVao?.length ?? 0) > 0 && (
            <div className="flex" aria-hidden>
              {evento.nomesVao!.slice(0, 4).map((n, i) => (
                <span
                  key={n + i}
                  className={cx(
                    "grid size-7 place-items-center rounded-full border-2 border-superficie text-[10px] font-bold",
                    i > 0 && "-ml-2",
                    CORES_AVATAR[i % CORES_AVATAR.length],
                  )}
                >
                  {n
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0].toUpperCase())
                    .join("")}
                </span>
              ))}
            </div>
          )}
          <span>
            {plural(vao, "vai", "vão")} · {plural(naoVao, "não vai", "não vão")}
          </span>
        </div>
        {admin && vao + naoVao > 0 && (
          <details className="group mt-2 text-sm">
            <summary className="cursor-pointer rounded font-medium text-azul-700 select-none hover:underline dark:text-azul-300">Ver quem respondeu</summary>
            <div className="mt-2 grid gap-3 rounded-[10px] bg-apagado/60 p-3 sm:grid-cols-2">
              <ListaNomes titulo="Vão" nomes={evento.nomesVao ?? []} cor="bg-emerald-500" />
              <ListaNomes titulo="Não vão" nomes={evento.nomesNaoVao ?? []} cor="bg-red-500" />
            </div>
          </details>
        )}
      </div>
    </article>
  );
}

function ListaNomes({ titulo, nomes, cor }: { titulo: string; nomes: string[]; cor: string }) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-suave">
        <span className={cx("size-1.5 rounded-full", cor)} aria-hidden /> {titulo} ({nomes.length})
      </p>
      {nomes.length ? (
        <ul className="mt-1 space-y-0.5">
          {nomes.map((n) => (
            <li key={n} className="truncate">
              {n}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-suave">Ninguém</p>
      )}
    </div>
  );
}

/** Formulário da diretoria para adicionar (ou editar) uma programação, com a arte de divulgação opcional. */
export function FormEvento({ data, evento, aoFechar }: { data: string; evento?: EventoAgenda; aoFechar: () => void }) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(evento?.arte ?? null);
  const [removerArte, setRemoverArte] = useState(false);

  // A arte sobe direto do navegador para o Storage; a ação do servidor só recebe o caminho.
  const [estado, acao] = useActionState(async (anterior: Resultado, form: FormData): Promise<Resultado> => {
    if (arquivo) {
      const extensao = arquivo.type === "image/png" ? "png" : arquivo.type === "image/webp" ? "webp" : "jpg";
      const caminho = `${crypto.randomUUID()}.${extensao}`;
      const { error } = await createClient()
        .storage.from(BUCKET_ARTES)
        .upload(caminho, arquivo, { contentType: arquivo.type, cacheControl: "31536000", upsert: false });
      if (error) return { erro: "Falha ao enviar a arte. Verifique sua conexão e tente de novo." };
      form.set("arte", caminho);
    } else if (removerArte) {
      form.set("remover_arte", "on");
    }
    return salvarEventoAgenda(anterior, form);
  }, {});

  useEffect(() => {
    if (estado.sucesso) aoFechar();
  }, [estado, aoFechar]);

  useEffect(() => () => {
    if (previa?.startsWith("blob:")) URL.revokeObjectURL(previa);
  }, [previa]);

  const [erroArte, setErroArte] = useState<string | null>(null);
  async function escolherArte(e: React.ChangeEvent<HTMLInputElement>) {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original) return;
    setErroArte(null);
    const otimizado = await otimizarImagem(original, 1600);
    if (!["image/jpeg", "image/png", "image/webp"].includes(otimizado.type)) {
      setErroArte("Use uma imagem JPG, PNG ou WebP.");
      return;
    }
    if (otimizado.size > 5 * 1024 * 1024) {
      setErroArte("Imagem muito grande (máx. 5 MB).");
      return;
    }
    setArquivo(otimizado);
    setPrevia(URL.createObjectURL(otimizado));
    setRemoverArte(false);
  }
  function tirarArte() {
    setArquivo(null);
    setPrevia(null);
    setRemoverArte(Boolean(evento?.arte));
  }

  return (
    <form
      action={acao}
      className="space-y-4 rounded-[14px] border border-laranja-200 bg-laranja-50/40 p-4 sm:p-5 dark:border-laranja-900 dark:bg-laranja-950/20"
    >
      <p className="text-base font-semibold">{evento ? "Editar evento" : "Novo evento"}</p>
      {estado.erro && <Aviso>{estado.erro}</Aviso>}
      {evento && <input type="hidden" name="id" value={evento.id} />}
      <Campo rotulo="Nome">
        <Entrada name="titulo" defaultValue={evento?.titulo} placeholder="Ex.: Culto jovem, Ensaio do coral" required maxLength={120} />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Data">
          <Entrada name="data" type="date" defaultValue={evento?.data ?? data} required />
        </Campo>
        <Campo rotulo="Horário" dica="Opcional">
          <Entrada name="hora" type="time" defaultValue={evento?.hora ?? ""} />
        </Campo>
      </div>
      <Campo rotulo="Local" dica="Opcional">
        <Entrada name="local" defaultValue={evento?.local ?? ""} placeholder="Ex.: Templo da IP Jóquei" maxLength={120} />
      </Campo>
      <Campo rotulo="Descrição" dica="Opcional">
        <AreaTexto name="descricao" defaultValue={evento?.descricao ?? ""} maxLength={1000} placeholder="O que levar, tema, preletor…" />
      </Campo>
      <div className="space-y-1.5">
        <span className="block text-sm font-medium">Arte de divulgação</span>
        <div className="space-y-2">
          <label
            className={cx(
              "relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition focus-within:border-laranja-500 focus-within:ring-3 focus-within:ring-laranja-500/25",
              previa ? "border-borda bg-superficie" : "min-h-28 border-borda bg-superficie/60 hover:border-azul-300 hover:bg-azul-50/40 dark:hover:border-azul-700 dark:hover:bg-azul-950/30",
            )}
          >
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={escolherArte} aria-label="Arte de divulgação" />
            {previa ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previa} alt="Prévia da arte" className="max-h-72 w-full object-contain" />
                <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg border border-borda bg-superficie px-2.5 py-1 text-xs font-medium text-texto">
                  <RefreshCcw className="size-3" aria-hidden /> Trocar
                </span>
              </>
            ) : (
              <span className="flex flex-col items-center gap-1.5 p-5 text-center">
                <span className="grid size-9 place-items-center rounded-[10px] bg-azul-50 text-azul-700 dark:bg-azul-950/60 dark:text-azul-300">
                  <ImagePlus className="size-[18px]" aria-hidden />
                </span>
                <span className="text-sm font-semibold">Adicionar arte</span>
                <span className="text-xs text-suave">JPG, PNG ou WebP, até 5 MB</span>
              </span>
            )}
          </label>
          {previa && (
            <button type="button" onClick={tirarArte} className="text-sm font-medium text-red-700 hover:underline dark:text-red-400">
              Remover arte
            </button>
          )}
          {erroArte ? <Aviso>{erroArte}</Aviso> : <span className="block text-xs text-suave">Opcional · a mesma imagem que vai para as redes</span>}
        </div>
      </div>
      {!evento && (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-texto/80 select-none">
          <input type="checkbox" name="avisar" defaultChecked className="size-4 shrink-0 accent-laranja-600" />
          Notificar os membros
        </label>
      )}
      <div className="flex gap-2">
        <BotaoEnviar className="flex-1">{evento ? "Salvar" : "Adicionar ao calendário"}</BotaoEnviar>
        <Botao type="button" variante="secundario" onClick={aoFechar}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}
