"use client";

import Link from "next/link";
import { Check, Heart, Loader2, MessageCircle, MoreHorizontal, Pencil, Pin, PinOff, Send, Trash2, Users, X } from "lucide-react";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { responderPresenca } from "@/app/(app)/calendario/actions";
import { apagarComentario, comentar, curtir, excluirComunicado, fixarComunicado, type Alvo } from "@/app/(app)/feed-acoes";
import { useConfirmar } from "@/components/confirmar";
import { cx } from "@/components/ui";
import { anelStory } from "./anel";
import { JanelaComunicado } from "./novo-comunicado";
import { QuemInteragiu } from "./quem-interagiu";

export type Comentario = { id: string; autor: string; texto: string; meu: boolean };

export type DadosPostagem = {
  tipo: "evento" | "comunicado";
  id: string;
  /** Admin que publicou (nome e iniciais para o avatar). */
  autor: string;
  autorIniciais: string;
  /** "2 h", "3 d", "12 nov" (cabeçalho) e "há 2 horas" (rodapé). */
  publicadoCurto: string;
  publicadoLongo: string;
  titulo?: string;
  texto?: string | null;
  imagem?: string | null;
  /** Só comunicados: fixado no topo e se foi editado depois de publicado. */
  fixado?: boolean;
  editado?: boolean;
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
  const ancora = `p-${p.tipo}-${p.id}`;
  const [confirmar, janela] = useConfirmar();
  const [aviso, setAviso] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);

  // Curtir: muda na hora e confirma no servidor.
  const [curtida, mudarCurtida] = useOptimistic({ curti: p.curti, total: p.curtidas }, (_, curti: boolean) => ({
    curti,
    total: p.curtidas + (curti === p.curti ? 0 : curti ? 1 : -1),
  }));
  const [, iniciar] = useTransition();
  const marcarCurtida = (curti: boolean) =>
    iniciar(async () => {
      mudarCurtida(curti);
      const r = await curtir(alvo, curti);
      if (r.erro) setAviso(r.erro);
    });

  // Dois toques na imagem curtem (como no Instagram), com o coração grande aparecendo.
  const [coracao, setCoracao] = useState(false);
  function doisToques() {
    setCoracao(true);
    setTimeout(() => setCoracao(false), 750);
    if (!curtida.curti) marcarCurtida(true);
  }

  async function compartilhar() {
    const url = `${window.location.origin}/#${ancora}`;
    const titulo = p.titulo ?? "Comunicado da UMP Jóquei";
    try {
      if (navigator.share) await navigator.share({ title: titulo, url });
      else {
        await navigator.clipboard.writeText(url);
        setAviso("Link copiado.");
        setTimeout(() => setAviso(null), 2500);
      }
    } catch {
      // compartilhamento cancelado
    }
  }

  const [editando, setEditando] = useState(false);
  const [lista, setLista] = useState<"curtidas" | "vao" | null>(null);

  async function fixar() {
    const r = await fixarComunicado(p.id, !p.fixado);
    setAviso(r.erro ?? r.sucesso ?? null);
    setTimeout(() => setAviso(null), 2500);
  }

  async function excluir() {
    if (!(await confirmar({ titulo: "Excluir este comunicado?", mensagem: "Some do feed para todos, junto com as curtidas e os comentários.", confirmar: "Excluir", perigo: true }))) return;
    const r = await excluirComunicado(p.id);
    if (r.erro) setAviso(r.erro);
  }

  return (
    <article id={ancora} className="scroll-mt-20 border-b border-borda/70 bg-superficie pb-3 max-sm:-mx-4 sm:rounded-lg sm:border sm:pb-1">
      {janela}
      {editando && p.texto && (
        <JanelaComunicado autor={{ nome: p.autor, iniciais: p.autorIniciais }} comunicado={{ id: p.id, texto: p.texto, imagem: p.imagem ?? null }} aoFechar={() => setEditando(false)} />
      )}
      {lista && <QuemInteragiu alvo={alvo} abaInicial={lista} aoFechar={() => setLista(null)} />}

      {/* Cabeçalho: avatar com anel, nome · tempo, local; menu ⋯ */}
      <header className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
        <span className={cx("shrink-0 rounded-full p-[2px]", anelStory)}>
          <span className="grid size-8 place-items-center rounded-full bg-azul-600 text-xs font-bold text-white ring-2 ring-superficie dark:bg-azul-500">{p.autorIniciais}</span>
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm">
            <span className="font-semibold">{p.autor}</span>
            <span className="text-suave"> • {p.publicadoCurto}</span>
            {p.editado && <span className="text-suave"> · editado</span>}
          </p>
          <p className="flex items-center gap-1 truncate text-xs text-suave">
            {p.fixado && (
              <span className="inline-flex items-center gap-0.5 font-semibold text-laranja-700 dark:text-laranja-300">
                <Pin className="size-3 fill-current" aria-hidden /> Fixado ·
              </span>
            )}
            {p.evento ? (p.evento.local ?? "Evento") : "Comunicado"}
          </p>
        </div>
        <Menu
          itens={[
            ...(admin && p.tipo === "comunicado"
              ? [
                  { rotulo: p.fixado ? "Desafixar do topo" : "Fixar no topo", Icone: p.fixado ? PinOff : Pin, acao: fixar },
                  { rotulo: "Editar comunicado", Icone: Pencil, acao: () => setEditando(true) },
                ]
              : []),
            ...(admin && p.evento ? [{ rotulo: "Editar no calendário", Icone: Pencil, href: `/calendario?data=${p.evento.data}` }] : []),
            ...(admin
              ? [{ rotulo: p.evento ? "Ver curtidas e presenças" : "Ver quem curtiu", Icone: Users, acao: () => setLista(p.evento && !p.evento.passado ? "vao" : "curtidas") }]
              : []),
            { rotulo: "Compartilhar", Icone: Send, acao: compartilhar },
            ...(admin && p.tipo === "comunicado" ? [{ rotulo: "Excluir comunicado", Icone: Trash2, perigo: true, acao: excluir }] : []),
          ]}
        />
      </header>

      {/* Mídia: arte/imagem ou capa do evento. Dois toques curtem. */}
      {(p.imagem || p.evento) && (
        <div className="relative select-none" onDoubleClick={doisToques}>
          {p.imagem ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.imagem}
              alt={p.titulo ? `Arte: ${p.titulo}` : "Imagem do comunicado"}
              loading="lazy"
              draggable={false}
              className="max-h-[min(36rem,125vw)] w-full bg-fundo object-contain dark:bg-black"
            />
          ) : p.evento ? (
            <div className={cx("painel-marca flex aspect-[4/5] max-h-[min(36rem,125vw)] w-full flex-col justify-end p-7", p.evento.passado && "grayscale-[60%]")}>
              <span aria-hidden className="marca-anel absolute -top-20 -right-20 -z-10 size-80 text-white/[0.08]" />
              <p className="text-sm font-semibold tracking-wide text-[#c9ccff] uppercase">{p.evento.mes}</p>
              <p className="text-7xl leading-none font-black tracking-tight">{p.evento.dia}</p>
              <p className="mt-4 text-3xl leading-tight font-bold text-balance">{p.titulo}</p>
              {p.evento.hora && <p className="mt-2 text-lg text-[#c9ccff]">{p.evento.hora}</p>}
            </div>
          ) : null}
          {p.evento && (
            <span
              className={cx(
                "absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold shadow-sm",
                p.evento.passado ? "bg-black/60 text-white" : "bg-laranja-500 text-azul-950",
              )}
            >
              {p.evento.selo}
            </span>
          )}
          <Heart
            aria-hidden
            className={cx(
              "pointer-events-none absolute top-1/2 left-1/2 size-24 -translate-x-1/2 -translate-y-1/2 fill-white text-white drop-shadow-lg transition-all duration-300",
              coracao ? "scale-100 opacity-95" : "scale-50 opacity-0",
            )}
          />
        </div>
      )}

      {/* Comunicado só de texto: o texto é o conteúdo da postagem, acima das ações. */}
      {!p.imagem && !p.evento && p.texto && <TextoPrincipal texto={p.texto} />}

      {/* Ações */}
      <div className="flex items-center px-1.5 pt-1 sm:px-2.5">
        <BotaoIcone rotulo={curtida.curti ? "Descurtir" : "Curtir"} pressionado={curtida.curti} onClick={() => marcarCurtida(!curtida.curti)}>
          <Heart className={cx("size-6 transition active:scale-75", curtida.curti ? "fill-red-500 text-red-500" : "")} aria-hidden />
        </BotaoIcone>
        <BotaoIcone rotulo="Comentar" onClick={() => campo.current?.focus()}>
          <MessageCircle className="size-6 -scale-x-100" aria-hidden />
        </BotaoIcone>
        <BotaoIcone rotulo="Compartilhar" onClick={compartilhar}>
          <Send className="size-[1.4rem]" aria-hidden />
        </BotaoIcone>
      </div>

      <div className="space-y-1.5 px-3 sm:px-4">
        {curtida.total > 0 &&
          (admin ? (
            <button type="button" onClick={() => setLista("curtidas")} className="text-sm font-semibold tabular-nums hover:text-suave" title="Ver quem curtiu">
              {curtida.total} {curtida.total === 1 ? "curtida" : "curtidas"}
            </button>
          ) : (
            <p className="text-sm font-semibold tabular-nums">
              {curtida.total} {curtida.total === 1 ? "curtida" : "curtidas"}
            </p>
          ))}

        {/* Legenda: "UMP Jóquei" + título/texto, como no Instagram. */}
        {(p.imagem || p.evento) && <Legenda p={p} />}

        {aviso && <p className="text-sm text-suave">{aviso}</p>}
      </div>

      {p.evento && !p.evento.passado && (
        <Presenca eventoId={p.id} vao={p.evento.vao} minha={p.evento.minhaResposta} verLista={admin ? () => setLista("vao") : undefined} />
      )}

      <Comentarios alvo={alvo} lista={p.comentarios} admin={admin} campo={campo} confirmar={confirmar} publicado={p.publicadoLongo} />
    </article>
  );
}

function BotaoIcone({ rotulo, pressionado, onClick, children }: { rotulo: string; pressionado?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressionado}
      title={rotulo}
      className="grid size-10 place-items-center rounded-full text-texto transition hover:text-suave"
    >
      {children}
      <span className="sr-only">{rotulo}</span>
    </button>
  );
}

type ItemMenu = { rotulo: string; Icone: typeof Pencil; href?: string; acao?: () => void; perigo?: boolean };

/** Menu ⋯ do cabeçalho; fecha ao tocar fora ou com Esc. */
function Menu({ itens }: { itens: ItemMenu[] }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fechar = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("pointerdown", fechar);
    document.addEventListener("keydown", fechar);
    return () => {
      document.removeEventListener("pointerdown", fechar);
      document.removeEventListener("keydown", fechar);
    };
  }, [aberto]);

  const classe = (perigo?: boolean) =>
    cx(
      "flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium transition hover:bg-apagado",
      perigo && "text-red-700 dark:text-red-400",
    );

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        aria-expanded={aberto}
        aria-haspopup="menu"
        className="grid size-9 place-items-center rounded-full text-texto transition hover:bg-apagado"
        title="Mais opções"
      >
        <MoreHorizontal className="size-5" aria-hidden />
        <span className="sr-only">Mais opções</span>
      </button>
      {aberto && (
        <div role="menu" className="animate-entrar absolute top-10 right-0 z-20 w-56 overflow-hidden rounded-xl border border-borda bg-superficie py-1 shadow-xl">
          {itens.map(({ rotulo, Icone, href, acao, perigo }) =>
            href ? (
              <Link key={rotulo} href={href} role="menuitem" className={classe(perigo)}>
                <Icone className="size-4" aria-hidden /> {rotulo}
              </Link>
            ) : (
              <button
                key={rotulo}
                type="button"
                role="menuitem"
                className={classe(perigo)}
                onClick={() => {
                  setAberto(false);
                  acao?.();
                }}
              >
                <Icone className="size-4" aria-hidden /> {rotulo}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

/** Texto de um comunicado sem imagem, em destaque (com "ver mais"/"ver menos" quando é longo). */
function TextoPrincipal({ texto }: { texto: string }) {
  const longo = texto.length > 320 || texto.split("\n").length > 6;
  return (
    <div className="border-y border-borda/60 bg-fundo/60 px-4 py-4 sm:px-5">
      <TextoExpansivel longo={longo} linhas="line-clamp-6" className="text-[16px] leading-relaxed">
        {texto}
      </TextoExpansivel>
    </div>
  );
}

/** Texto cortado com "ver mais" e, depois de aberto, "ver menos". */
function TextoExpansivel({ longo, linhas, className, children }: { longo: boolean; linhas: string; className?: string; children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <p className={cx("break-words whitespace-pre-line", className, longo && !aberto && linhas)}>{children}</p>
      {longo && (
        <button type="button" onClick={() => setAberto(!aberto)} className="mt-0.5 text-sm font-medium text-suave hover:text-texto">
          {aberto ? "ver menos" : "ver mais"}
        </button>
      )}
    </>
  );
}

/**
 * Legenda no formato do Instagram: no evento, o nome vem como título próprio (não colado em "UMP Jóquei");
 * a descrição vem como "UMP Jóquei texto…", com "ver mais"/"ver menos" quando é longa.
 */
function Legenda({ p }: { p: DadosPostagem }) {
  const detalhes = p.evento ? [p.evento.quando, p.evento.hora].filter(Boolean).join(" · ") : null;
  const texto = p.texto ?? "";
  const longo = texto.length > 140 || texto.split("\n").length > 2;
  return (
    <div className="text-sm leading-snug">
      {p.titulo && <p className="text-[15px] font-semibold break-words">{p.titulo}</p>}
      {texto && (
        <div className={p.titulo ? "mt-0.5" : undefined}>
          <TextoExpansivel longo={longo} linhas="line-clamp-2">
            <span className="font-semibold">{p.autor}</span> {texto}
          </TextoExpansivel>
        </div>
      )}
      {detalhes && <p className="mt-1 text-[13px] text-suave first-letter:uppercase">📅 {detalhes}</p>}
    </div>
  );
}

function Presenca({ eventoId, vao, minha, verLista }: { eventoId: string; vao: number; minha: boolean | null; verLista?: () => void }) {
  const [otimista, mudar] = useOptimistic(minha, (_, nova: boolean | null) => nova);
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const total = vao + (otimista === true ? 1 : 0) - (minha === true ? 1 : 0);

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
        "inline-flex h-8 items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold transition",
        otimista === vai
          ? vai
            ? "bg-emerald-600 text-white"
            : "bg-texto text-superficie"
          : "bg-apagado text-texto hover:bg-borda",
      )}
    >
      {vai ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />} {vai ? "Vou" : "Não vou"}
    </button>
  );

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 px-3 sm:px-4">
      <span className="mr-auto text-[13px] text-suave">
        <span className="font-semibold text-texto">Você vai?</span> ·{" "}
        {verLista ? (
          <button type="button" onClick={verLista} className="underline decoration-dotted underline-offset-2 hover:text-texto" title="Ver quem vai">
            {total} {total === 1 ? "confirmado" : "confirmados"}
          </button>
        ) : (
          <>
            {total} {total === 1 ? "confirmado" : "confirmados"}
          </>
        )}
      </span>
      {botao(true)}
      {botao(false)}
      {erro && <p className="w-full text-[13px] text-red-700 dark:text-red-400">{erro}</p>}
    </div>
  );
}

function Comentarios({
  alvo,
  lista,
  admin,
  campo,
  confirmar,
  publicado,
}: {
  alvo: Alvo;
  lista: Comentario[];
  admin: boolean;
  campo: React.RefObject<HTMLInputElement | null>;
  confirmar: ReturnType<typeof useConfirmar>[0];
  publicado: string;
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
    <div className="px-3 pt-1.5 sm:px-4">
      {lista.length > VISIVEIS && !todos && (
        <button type="button" onClick={() => setTodos(true)} className="text-sm text-suave hover:text-texto">
          Ver todos os {lista.length} comentários
        </button>
      )}
      {mostrados.length > 0 && (
        <ul className="mt-0.5 space-y-0.5">
          {mostrados.map((c) => (
            <li key={c.id} className="group flex items-start gap-2 text-sm leading-snug">
              <p className="min-w-0 flex-1 break-words">
                <span className="font-semibold">{c.autor.split(" ").slice(0, 2).join(" ")}</span> <span className="whitespace-pre-line">{c.texto}</span>
              </p>
              {(c.meu || admin) && (
                <button
                  type="button"
                  onClick={() => apagar(c)}
                  className="grid size-5 shrink-0 place-items-center rounded text-suave opacity-60 transition hover:text-red-700 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 dark:hover:text-red-400"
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
      <p className="mt-1.5 text-[11px] tracking-wide text-suave uppercase">{publicado}</p>

      {/* Campo de comentário sem moldura, com "Publicar" em texto (como no Instagram). */}
      <form onSubmit={enviar} className="mt-2 flex items-center gap-2 border-t border-borda/60 py-2 sm:mx-0">
        <input
          ref={campo}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={500}
          placeholder="Adicione um comentário…"
          aria-label="Adicione um comentário"
          className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-suave"
        />
        {enviando ? (
          <Loader2 className="size-4 animate-spin text-suave" aria-hidden />
        ) : (
          texto.trim() && (
            <button type="submit" className="text-sm font-semibold text-azul-600 transition hover:text-azul-800 dark:text-azul-300 dark:hover:text-azul-200">
              Publicar
            </button>
          )
        )}
      </form>
      {erro && <p className="pb-2 text-sm text-red-700 dark:text-red-400">{erro}</p>}
    </div>
  );
}
