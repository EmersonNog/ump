"use client";

import Link from "next/link";
import { CalendarDays, Check, Clock, Heart, Loader2, MapPin, MessageCircle, Pencil, Send, Trash2, X } from "lucide-react";
import { useOptimistic, useRef, useState, useTransition } from "react";
import { responderPresenca } from "@/app/(app)/calendario/actions";
import { apagarComentario, comentar, curtir, excluirComunicado, type Alvo } from "@/app/(app)/feed-acoes";
import { useConfirmar } from "@/components/confirmar";
import { LogoUmp } from "@/components/logo-ump";
import { Aviso, cx } from "@/components/ui";

export type Comentario = { id: string; autor: string; texto: string; quando: string; meu: boolean };

export type DadosPostagem = {
  tipo: "evento" | "comunicado";
  id: string;
  /** Rótulo curto de quando foi publicado ("há 2 h"). */
  publicado: string;
  titulo?: string;
  texto?: string | null;
  imagem?: string | null;
  /** Só eventos. */
  evento?: {
    data: string;
    dia: string;
    mes: string;
    quando: string;
    hora?: string | null;
    local?: string | null;
    selo: string;
    passado: boolean;
    vao: number;
    minhaResposta: boolean | null;
  };
  curtidas: number;
  curti: boolean;
  comentarios: Comentario[];
};

const VISIVEIS = 2;

export function Postagem({ p, admin }: { p: DadosPostagem; admin: boolean }) {
  const alvo: Alvo = { tipo: p.tipo, id: p.id };
  const [confirmar, janela] = useConfirmar();
  const [erro, setErro] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);

  // Curtir: muda na hora e confirma no servidor.
  const [curtida, mudarCurtida] = useOptimistic({ curti: p.curti, total: p.curtidas }, (_, curti: boolean) => ({
    curti,
    total: p.curtidas + (curti === p.curti ? 0 : curti ? 1 : -1),
  }));
  const [, iniciar] = useTransition();
  const alternarCurtida = () =>
    iniciar(async () => {
      mudarCurtida(!curtida.curti);
      const r = await curtir(alvo, !curtida.curti);
      if (r.erro) setErro(r.erro);
    });

  async function excluir() {
    if (!(await confirmar({ titulo: "Excluir este comunicado?", mensagem: "Some do feed para todos, junto com as curtidas e os comentários.", confirmar: "Excluir", perigo: true }))) return;
    const r = await excluirComunicado(p.id);
    if (r.erro) setErro(r.erro);
  }

  return (
    <article className="overflow-hidden rounded-[14px] border border-borda bg-superficie">
      {janela}

      {/* Cabeçalho */}
      <header className="flex items-center gap-3 px-4 py-3 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-azul-50 ring-2 ring-laranja-400/70 dark:bg-azul-950/60">
          <LogoUmp className="h-7" />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[15px] font-semibold">UMP Jóquei</p>
          <p className="text-xs text-suave">
            {p.tipo === "evento" ? "Evento" : "Comunicado"} · {p.publicado}
          </p>
        </div>
        {admin && p.tipo === "evento" && p.evento && (
          <Link
            href={`/calendario?data=${p.evento.data}`}
            className="grid size-9 place-items-center rounded-lg text-suave transition hover:bg-apagado hover:text-texto"
            title="Editar no calendário"
          >
            <Pencil className="size-4" aria-hidden />
            <span className="sr-only">Editar no calendário</span>
          </Link>
        )}
        {admin && p.tipo === "comunicado" && (
          <button
            type="button"
            onClick={excluir}
            className="grid size-9 place-items-center rounded-lg text-suave transition hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-400"
            title="Excluir comunicado"
          >
            <Trash2 className="size-4" aria-hidden />
            <span className="sr-only">Excluir comunicado</span>
          </button>
        )}
      </header>

      {/* Imagem (ou capa do evento sem arte) */}
      {p.imagem ? (
        <div className="relative border-y border-borda/60 bg-apagado/60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.imagem} alt={p.titulo ? `Arte: ${p.titulo}` : "Imagem do comunicado"} loading="lazy" className="mx-auto max-h-[38rem] w-full object-contain" />
          {p.evento && <SeloEvento e={p.evento} />}
        </div>
      ) : p.evento ? (
        <div className={cx("painel-marca relative flex min-h-56 flex-col justify-end p-6", p.evento.passado && "grayscale-[60%]")}>
          <span aria-hidden className="marca-anel absolute -top-16 -right-16 -z-10 size-64 text-white/[0.08]" />
          <p className="text-sm font-semibold tracking-wide text-[#c9ccff] uppercase">{p.evento.mes}</p>
          <p className="text-6xl leading-none font-black tracking-tight">{p.evento.dia}</p>
          <p className="mt-3 text-2xl leading-tight font-bold text-balance">{p.titulo}</p>
          <SeloEvento e={p.evento} />
        </div>
      ) : null}

      {/* Ações */}
      <div className="flex items-center gap-1 px-2.5 pt-2 sm:px-3.5">
        <button
          type="button"
          onClick={alternarCurtida}
          aria-pressed={curtida.curti}
          className="group grid size-10 place-items-center rounded-full transition hover:bg-apagado active:scale-90"
          title={curtida.curti ? "Descurtir" : "Curtir"}
        >
          <Heart className={cx("size-6 transition", curtida.curti ? "fill-red-500 text-red-500" : "text-texto")} aria-hidden />
          <span className="sr-only">{curtida.curti ? "Descurtir" : "Curtir"}</span>
        </button>
        <button
          type="button"
          onClick={() => campo.current?.focus()}
          className="grid size-10 place-items-center rounded-full transition hover:bg-apagado"
          title="Comentar"
        >
          <MessageCircle className="size-6" aria-hidden />
          <span className="sr-only">Comentar</span>
        </button>
      </div>
      <p className="px-4 text-sm font-semibold tabular-nums sm:px-5">
        {curtida.total === 0 ? "Seja o primeiro a curtir" : `${curtida.total} ${curtida.total === 1 ? "curtida" : "curtidas"}`}
      </p>

      {/* Conteúdo */}
      <div className="px-4 pt-2 sm:px-5">
        {p.evento && (
          <>
            {p.imagem && <h2 className="text-[17px] leading-snug font-semibold text-balance">{p.titulo}</h2>}
            <p className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-[13px] text-suave">
              <span className="inline-flex items-center gap-1.5 first-letter:uppercase">
                <CalendarDays className="size-3.5" aria-hidden /> {p.evento.quando}
              </span>
              {p.evento.hora && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" aria-hidden /> {p.evento.hora}
                </span>
              )}
              {p.evento.local && (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{p.evento.local}</span>
                </span>
              )}
            </p>
          </>
        )}
        {p.texto && <TextoLongo texto={p.texto} />}
      </div>

      {p.evento && !p.evento.passado && <Presenca eventoId={p.id} vao={p.evento.vao} minha={p.evento.minhaResposta} />}

      {erro && (
        <div className="px-4 pt-3 sm:px-5">
          <Aviso>{erro}</Aviso>
        </div>
      )}

      <Comentarios alvo={alvo} lista={p.comentarios} admin={admin} campo={campo} confirmar={confirmar} />
    </article>
  );
}

function SeloEvento({ e }: { e: NonNullable<DadosPostagem["evento"]> }) {
  return (
    <span
      className={cx(
        "absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold shadow-sm",
        e.passado ? "bg-black/60 text-white" : "bg-laranja-500 text-azul-950",
      )}
    >
      {e.selo}
    </span>
  );
}

/** Texto com "mais" quando passa de 4 linhas, como nas redes. */
function TextoLongo({ texto }: { texto: string }) {
  const [aberto, setAberto] = useState(false);
  const longo = texto.length > 280 || texto.split("\n").length > 4;
  return (
    <div className="mt-1.5">
      <p className={cx("text-[15px] leading-relaxed break-words whitespace-pre-line", longo && !aberto && "line-clamp-4")}>{texto}</p>
      {longo && (
        <button type="button" onClick={() => setAberto(!aberto)} className="mt-0.5 text-sm font-medium text-suave hover:text-texto">
          {aberto ? "menos" : "mais"}
        </button>
      )}
    </div>
  );
}

function Presenca({ eventoId, vao, minha }: { eventoId: string; vao: number; minha: boolean | null }) {
  const [otimista, mudar] = useOptimistic(minha, (_, nova: boolean | null) => nova);
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const ajuste = (otimista === true ? 1 : 0) - (minha === true ? 1 : 0);

  const responder = (vai: boolean) =>
    iniciar(async () => {
      const nova = otimista === vai ? null : vai; // tocar de novo desfaz
      mudar(nova);
      const r = await responderPresenca(eventoId, nova);
      setErro(r.erro ?? null);
    });

  const botao = (vai: boolean) => (
    <button
      type="button"
      disabled={pendente}
      onClick={() => responder(vai)}
      aria-pressed={otimista === vai}
      className={cx(
        "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold transition sm:flex-none sm:px-4",
        otimista === vai
          ? vai
            ? "border-emerald-600 bg-emerald-600 text-white"
            : "border-borda bg-apagado text-texto"
          : "border-borda bg-superficie text-texto hover:bg-apagado",
      )}
    >
      {vai ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />} {vai ? "Vou" : "Não vou"}
    </button>
  );

  return (
    <div className="mx-4 mt-3.5 rounded-xl bg-fundo p-3 sm:mx-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <p className="mr-auto text-sm">
          <span className="font-semibold">Você vai?</span>{" "}
          <span className="text-suave tabular-nums">
            · {vao + ajuste} {vao + ajuste === 1 ? "confirmado" : "confirmados"}
          </span>
        </p>
        <div className="flex w-full gap-2 sm:w-auto">
          {botao(true)}
          {botao(false)}
        </div>
      </div>
      {erro && <p className="mt-2 text-sm text-red-700 dark:text-red-400">{erro}</p>}
    </div>
  );
}

function Comentarios({
  alvo,
  lista,
  admin,
  campo,
  confirmar,
}: {
  alvo: Alvo;
  lista: Comentario[];
  admin: boolean;
  campo: React.RefObject<HTMLInputElement | null>;
  confirmar: ReturnType<typeof useConfirmar>[0];
}) {
  const [todos, setTodos] = useState(false);
  const [texto, setTexto] = useState("");
  const [enviando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const mostrados = todos ? lista : lista.slice(-VISIVEIS);

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    iniciar(async () => {
      const r = await comentar(alvo, texto);
      if (r.erro) setErro(r.erro);
      else {
        setErro(null);
        setTexto("");
        setTodos(true);
      }
    });
  }

  async function apagar(c: Comentario) {
    const sim = await confirmar({
      titulo: c.meu ? "Apagar seu comentário?" : `Apagar o comentário de ${c.autor.split(" ")[0]}?`,
      confirmar: "Apagar",
      perigo: true,
    });
    if (!sim) return;
    const r = await apagarComentario(c.id);
    if (r.erro) setErro(r.erro);
  }

  return (
    <div className="px-4 pt-3 pb-4 sm:px-5">
      {lista.length > VISIVEIS && !todos && (
        <button type="button" onClick={() => setTodos(true)} className="mb-1.5 text-sm text-suave hover:text-texto">
          Ver todos os {lista.length} comentários
        </button>
      )}
      {mostrados.length > 0 && (
        <ul className="mb-3 space-y-1.5">
          {mostrados.map((c) => (
            <li key={c.id} className="group flex items-start gap-2 text-sm">
              <p className="min-w-0 flex-1 break-words">
                <span className="font-semibold">{c.autor}</span> <span className="whitespace-pre-line">{c.texto}</span>
                <span className="ml-1.5 text-xs text-suave">{c.quando}</span>
              </p>
              {(c.meu || admin) && (
                <button
                  type="button"
                  onClick={() => apagar(c)}
                  className="grid size-6 shrink-0 place-items-center rounded text-suave opacity-60 transition hover:text-red-700 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 dark:hover:text-red-400"
                  title="Apagar comentário"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  <span className="sr-only">Apagar comentário</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={enviar} className="flex items-center gap-2 border-t border-borda/60 pt-3">
        <input
          ref={campo}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={500}
          placeholder="Adicione um comentário…"
          aria-label="Adicione um comentário"
          className="h-10 min-w-0 flex-1 rounded-full border border-borda bg-fundo px-4 text-sm outline-none transition placeholder:text-suave focus:border-laranja-500 focus:ring-3 focus:ring-laranja-500/25"
        />
        <button
          type="submit"
          disabled={enviando || !texto.trim()}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-laranja-500 text-azul-950 transition hover:bg-laranja-400 disabled:opacity-40"
          title="Publicar comentário"
        >
          {enviando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
          <span className="sr-only">Publicar comentário</span>
        </button>
      </form>
      {erro && <p className="mt-2 text-sm text-red-700 dark:text-red-400">{erro}</p>}
    </div>
  );
}
