"use client";

import { Eye, ImagePlus, Loader2, Plus, Trash2, Type, X } from "lucide-react";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { excluirStory, marcarVisto, publicarStory, quemViu, type Resultado } from "@/app/(app)/stories-acoes";
import { BotaoEnviar } from "@/components/botao-enviar";
import { useConfirmar } from "@/components/confirmar";
import { Aviso, Botao, cx, segmentos } from "@/components/ui";
import { BUCKET_ARTES } from "@/lib/arte";
import { otimizarImagem } from "@/lib/imagem";
import { createClient } from "@/lib/supabase/client";
import { anelStory } from "./anel";

export type Fundo = "azul" | "laranja" | "marinho" | "gradiente";
export type ItemStory = {
  id: string;
  imagem: string | null;
  texto: string | null;
  fundo: Fundo;
  publicado: string;
  visto: boolean;
  /** Só para a diretoria: quem viu este story, mais recente primeiro. */
  vistoPor: string[];
};
export type GrupoStory = { autorId: string; nome: string; iniciais: string; meu: boolean; itens: ItemStory[] };

const FUNDOS: Record<Fundo, string> = {
  azul: "bg-[linear-gradient(160deg,#1a33e0_0%,#0027ca_45%,#0b1033_100%)]",
  laranja: "bg-[linear-gradient(160deg,#ff8a3d_0%,#ff6600_50%,#c2410c_100%)]",
  marinho: "bg-[#0b1033]",
  gradiente: "bg-[linear-gradient(45deg,#FF6600_0%,#e11d48_45%,#0027CA_100%)]",
};
const DURACAO = 5000;
const primeiroNome = (nome: string) => nome.split(" ")[0];
const iniciaisDe = (nome: string) =>
  nome
    .trim()
    .split(/\s+/)
    .filter((_, j, a) => j === 0 || j === a.length - 1)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();

/**
 * Stories como no Instagram: um círculo por admin com story nas últimas 24 h (anel colorido enquanto há story não visto,
 * cinza quando já viu tudo). Abre em tela cheia com barras de progresso; toque à direita avança, à esquerda volta,
 * segurar pausa. A diretoria tem o "Seu story" para publicar e vê quem visualizou.
 */
export function Stories({ grupos, admin, meuId, minhasIniciais }: { grupos: GrupoStory[]; admin: boolean; meuId: string; minhasIniciais: string }) {
  const [vistos, setVistos] = useState<Set<string>>(() => new Set(grupos.flatMap((g) => g.itens.filter((i) => i.visto).map((i) => i.id))));
  // Ordem congelada ao abrir: ver um story reordena a fileira, mas não pode trocar o story em exibição.
  const [aberto, setAberto] = useState<{ grupos: GrupoStory[]; inicial: number } | null>(null);
  const [criando, setCriando] = useState(false);

  const meu = grupos.find((g) => g.autorId === meuId);
  const outros = grupos
    .filter((g) => g.autorId !== meuId)
    // Quem tem story não visto vem primeiro, como no Instagram.
    .sort((a, b) => Number(a.itens.every((i) => vistos.has(i.id))) - Number(b.itens.every((i) => vistos.has(i.id))));
  const ordem = [...(meu ? [meu] : []), ...outros];

  const registrarVisto = useCallback((id: string) => {
    setVistos((v) => (v.has(id) ? v : new Set(v).add(id)));
    void marcarVisto(id);
  }, []);

  if (!ordem.length && !admin) return null;

  const circulo = (g: GrupoStory, i: number) => {
    const tudoVisto = g.itens.every((s) => vistos.has(s.id));
    return (
      <button type="button" onClick={() => setAberto({ grupos: ordem, inicial: i })} className="flex w-[4.5rem] flex-col items-center gap-1.5">
          <span className={cx("rounded-full p-[2.5px]", tudoVisto ? "bg-borda" : anelStory)}>
            <span className="block rounded-full bg-superficie p-[2.5px]">
              <span className="grid size-[3.6rem] place-items-center rounded-full bg-azul-600 text-lg font-bold text-white dark:bg-azul-500">{g.iniciais}</span>
            </span>
          </span>
          <span className="w-full truncate text-center text-xs">{g.meu ? "Seu story" : primeiroNome(g.nome)}</span>
      </button>
    );
  };

  return (
    <>
      <nav aria-label="Stories da diretoria" className="-mx-4 overflow-x-auto border-b border-borda/70 px-4 pb-4 max-sm:-mt-6 max-sm:bg-superficie max-sm:pt-4 sm:mx-0 sm:rounded-lg sm:border sm:bg-superficie sm:px-4 sm:pt-4 [scrollbar-width:none]">
        <ul className="flex gap-4">
          {admin && !meu && (
            <li className="shrink-0">
              <button type="button" onClick={() => setCriando(true)} className="group flex w-[4.5rem] flex-col items-center gap-1.5">
                <span className="relative rounded-full p-[2.5px]">
                  <span className="grid size-[3.6rem] place-items-center rounded-full bg-apagado text-lg font-bold text-suave">{minhasIniciais}</span>
                  <span className="absolute right-0 bottom-0 grid size-6 place-items-center rounded-full bg-azul-600 text-white ring-3 ring-superficie">
                    <Plus className="size-4" aria-hidden />
                  </span>
                </span>
                <span className="w-full truncate text-center text-xs">Seu story</span>
              </button>
            </li>
          )}
          {ordem.map((g, i) =>
            g.meu ? (
              <li key={g.autorId} className="relative shrink-0">
                {circulo(g, i)}
                <button
                  type="button"
                  onClick={() => setCriando(true)}
                  className="absolute top-[3.1rem] right-0.5 grid size-6 place-items-center rounded-full bg-azul-600 text-white ring-3 ring-superficie"
                  title="Novo story"
                >
                  <Plus className="size-4" aria-hidden />
                  <span className="sr-only">Novo story</span>
                </button>
              </li>
            ) : (
              <li key={g.autorId} className="shrink-0">
                {circulo(g, i)}
              </li>
            ),
          )}
        </ul>
      </nav>

      {aberto && (
        <Visualizador grupos={aberto.grupos} inicial={aberto.inicial} admin={admin} vistos={vistos} aoVer={registrarVisto} aoFechar={() => setAberto(null)} />
      )}
      {criando && <CriarStory aoFechar={() => setCriando(false)} />}
    </>
  );
}

function Visualizador({
  grupos,
  inicial,
  admin,
  vistos,
  aoVer,
  aoFechar,
}: {
  grupos: GrupoStory[];
  inicial: number;
  admin: boolean;
  vistos: Set<string>;
  aoVer: (id: string) => void;
  aoFechar: () => void;
}) {
  // Abre no primeiro story ainda não visto do admin escolhido.
  const [g, setG] = useState(inicial);
  const [i, setI] = useState(() => Math.max(0, grupos[inicial].itens.findIndex((s) => !vistos.has(s.id))));
  const [progresso, setProgresso] = useState(0);
  const progressoRef = useRef(0);
  const [pausado, setPausado] = useState(false);
  /** Id da última foto que terminou de carregar. */
  const [carregado, setCarregado] = useState<string | null>(null);
  // Diretoria: lista de quem viu, por story (vem do servidor; atualizada ao abrir a lista).
  const [atualizado, setAtualizado] = useState<Record<string, string[]>>({});
  const [listaAberta, setListaAberta] = useState(false);
  const [confirmar, janela] = useConfirmar();
  const grupo = grupos[g];
  const story = grupo.itens[i];

  const proximo = useCallback(() => {
    progressoRef.current = 0;
    setProgresso(0);
    if (i < grupo.itens.length - 1) setI(i + 1);
    else if (g < grupos.length - 1) {
      setG(g + 1);
      setI(0);
    } else aoFechar();
  }, [i, g, grupo.itens.length, grupos.length, aoFechar]);

  const anterior = useCallback(() => {
    progressoRef.current = 0;
    setProgresso(0);
    if (i > 0) setI(i - 1);
    else if (g > 0) {
      setG(g - 1);
      setI(grupos[g - 1].itens.length - 1);
    }
  }, [i, g, grupos]);

  // Marca como visto (os próprios stories não contam).
  useEffect(() => {
    if (!grupo.meu) aoVer(story.id);
  }, [story.id, grupo.meu, aoVer]);

  // Foto só começa a contar o tempo depois de carregar.
  const carregando = Boolean(story.imagem) && carregado !== story.id;
  const parado = pausado || carregando || listaAberta || Boolean(janela);
  const lista = atualizado[story.id] ?? story.vistoPor;

  function abrirLista() {
    setListaAberta(true);
    const id = story.id;
    void quemViu(id).then((r) => !r.erro && setAtualizado((v) => ({ ...v, [id]: r.nomes })));
  }

  // Relógio do story: avança a barra e, ao completar, passa para o próximo (tudo dentro do quadro de animação).
  useEffect(() => {
    if (parado) return;
    let anteriorT = performance.now();
    let id = 0;
    const passo = (t: number) => {
      const novo = Math.min(1, progressoRef.current + (t - anteriorT) / DURACAO);
      anteriorT = t;
      progressoRef.current = novo;
      if (novo >= 1) return proximo();
      setProgresso(novo);
      id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [parado, story.id, proximo]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") aoFechar();
      if (e.key === "ArrowRight") proximo();
      if (e.key === "ArrowLeft") anterior();
    };
    document.addEventListener("keydown", tecla);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = "";
    };
  }, [aoFechar, proximo, anterior]);

  async function apagar() {
    setPausado(true);
    const sim = await confirmar({ titulo: "Excluir este story?", mensagem: "Ele some para todos na hora.", confirmar: "Excluir", perigo: true });
    if (!sim) return setPausado(false);
    await excluirStory(story.id);
    aoFechar();
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={`Story de ${grupo.nome}`} className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      {janela}
      <div className="relative h-full w-full sm:h-[min(92vh,52rem)] sm:w-auto sm:max-w-full sm:aspect-[9/16] sm:overflow-hidden sm:rounded-xl">
        {/* Conteúdo */}
        {story.imagem ? (
          <div className="absolute inset-0 grid place-items-center bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={story.id} src={story.imagem} alt="" onLoad={() => setCarregado(story.id)} onError={() => setCarregado(story.id)} className="max-h-full w-full object-contain" />
            {carregando && <Loader2 className="absolute size-8 animate-spin text-white/70" aria-hidden />}
          </div>
        ) : (
          <div className={cx("absolute inset-0 grid place-items-center p-8", FUNDOS[story.fundo])}>
            <p className="text-center text-[clamp(1.5rem,6vw,2.25rem)] leading-snug font-bold text-balance break-words whitespace-pre-line text-white">{story.texto}</p>
          </div>
        )}
        {story.imagem && story.texto && (
          <p className="absolute inset-x-0 bottom-24 mx-4 rounded-lg bg-black/55 px-3 py-2 text-center text-[15px] break-words whitespace-pre-line text-white">{story.texto}</p>
        )}

        {/* Toque à esquerda volta, à direita avança; segurar pausa. */}
        <div className="absolute inset-0 flex" onPointerDown={() => setPausado(true)} onPointerUp={() => setPausado(false)} onPointerLeave={() => setPausado(false)}>
          <button type="button" aria-label="Story anterior" className="h-full w-1/3" onClick={anterior} />
          <button type="button" aria-label="Próximo story" className="h-full w-2/3" onClick={proximo} />
        </div>

        {/* Barras de progresso e cabeçalho */}
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/55 to-transparent px-3 pt-[calc(env(safe-area-inset-top)+0.6rem)] pb-8">
          <div className="flex gap-1">
            {grupo.itens.map((s, k) => (
              <span key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                <span className="block h-full bg-white" style={{ width: `${k < i ? 100 : k === i ? progresso * 100 : 0}%` }} />
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2.5 text-white">
            <span className="grid size-8 place-items-center rounded-full bg-azul-600 text-xs font-bold">{grupo.iniciais}</span>
            <span className="text-sm font-semibold">{grupo.nome}</span>
            <span className="text-sm text-white/70">{story.publicado}</span>
            <span className="pointer-events-auto ml-auto flex items-center gap-1">
              {admin && (
                <button type="button" onClick={apagar} className="grid size-9 place-items-center rounded-full hover:bg-white/15" title="Excluir story">
                  <Trash2 className="size-5" aria-hidden />
                  <span className="sr-only">Excluir story</span>
                </button>
              )}
              <button type="button" onClick={aoFechar} className="grid size-9 place-items-center rounded-full hover:bg-white/15" title="Fechar">
                <X className="size-6" aria-hidden />
                <span className="sr-only">Fechar</span>
              </button>
            </span>
          </div>
        </div>

        {/* Diretoria: "Visto por N" com os últimos que viram, como no Instagram */}
        {admin && (
          <button
            type="button"
            onClick={abrirLista}
            className="absolute bottom-0 left-0 flex flex-col items-center gap-1 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.9rem)] text-white"
          >
            {lista.length > 0 ? (
              <span className="flex -space-x-2.5">
                {lista.slice(0, 3).map((n, k) => (
                  <span key={`${n}-${k}`} className="grid size-7 place-items-center rounded-full bg-azul-600 text-[10px] font-bold ring-2 ring-black">
                    {iniciaisDe(n)}
                  </span>
                ))}
              </span>
            ) : (
              <Eye className="size-6" aria-hidden />
            )}
            <span className="text-xs font-semibold">{lista.length > 0 ? `Visto por ${lista.length}` : "Nenhuma visualização"}</span>
          </button>
        )}

        {listaAberta && (
          <div className="absolute inset-x-0 bottom-0 max-h-[60%] overflow-y-auto rounded-t-2xl bg-superficie p-4 text-texto">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-semibold">
                <Eye className="mr-1.5 inline size-4" aria-hidden />
                Visto por {lista.length}
              </p>
              <button type="button" onClick={() => setListaAberta(false)} className="grid size-8 place-items-center rounded-full hover:bg-apagado" aria-label="Fechar lista">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            {lista.length === 0 ? (
              <p className="py-4 text-center text-sm text-suave">Ninguém viu ainda.</p>
            ) : (
              <ul className="space-y-2.5">
                {lista.map((n, k) => (
                  <li key={`${n}-${k}`} className="flex items-center gap-3 text-sm font-medium">
                    <span className="grid size-9 place-items-center rounded-full bg-azul-600 text-xs font-bold text-white dark:bg-azul-500">{iniciaisDe(n)}</span>
                    {n}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Só diretoria: publicar story com foto/arte (legenda opcional) ou só texto sobre fundo colorido. */
function CriarStory({ aoFechar }: { aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [modo, setModo] = useState<"foto" | "texto">("foto");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [fundo, setFundo] = useState<Fundo>("azul");
  const [erroImagem, setErroImagem] = useState<string | null>(null);

  const [estado, acao] = useActionState(async (anterior: Resultado, form: FormData): Promise<Resultado> => {
    if (modo === "foto") {
      if (!arquivo) return { erro: "Escolha uma foto ou arte." };
      const extensao = arquivo.type === "image/png" ? "png" : arquivo.type === "image/webp" ? "webp" : "jpg";
      const caminho = `${crypto.randomUUID()}.${extensao}`;
      const { error } = await createClient()
        .storage.from(BUCKET_ARTES)
        .upload(caminho, arquivo, { contentType: arquivo.type, cacheControl: "31536000", upsert: false });
      if (error) return { erro: "Falha ao enviar a imagem. Verifique sua conexão e tente de novo." };
      form.set("imagem", caminho);
    }
    form.set("texto", texto);
    form.set("fundo", fundo);
    return publicarStory(anterior, form);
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
      aria-labelledby="novo-story"
      className="animate-entrar m-auto w-[min(26rem,calc(100%-2rem))] rounded-[14px] border border-borda bg-superficie p-0 text-texto shadow-2xl backdrop:bg-azul-950/60 backdrop:backdrop-blur-[2px]"
    >
      <form action={acao} className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 id="novo-story" className="text-lg font-semibold">
            Novo story
          </h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Fechar" className="grid size-9 place-items-center rounded-full text-suave hover:bg-apagado">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {estado.erro && <Aviso>{estado.erro}</Aviso>}

        <div className={cx(segmentos.grupo, "w-full")}>
          {(
            [
              ["foto", "Foto ou arte", ImagePlus],
              ["texto", "Texto", Type],
            ] as const
          ).map(([v, r, I]) => (
            <button key={v} type="button" onClick={() => setModo(v)} className={cx(segmentos.item, "flex-1 justify-center", modo === v && segmentos.ativo)}>
              <I className="size-4" aria-hidden /> {r}
            </button>
          ))}
        </div>

        {/* Prévia no formato do story (9:16) */}
        <div className="mx-auto aspect-[9/16] w-44 overflow-hidden rounded-xl border border-borda">
          {modo === "foto" ? (
            previa ? (
              <div className="relative grid h-full place-items-center bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previa} alt="Prévia" className="max-h-full w-full object-contain" />
                {texto && <p className="absolute inset-x-2 bottom-4 rounded bg-black/55 px-2 py-1 text-center text-[10px] text-white">{texto}</p>}
              </div>
            ) : (
              <label className="grid h-full cursor-pointer place-items-center bg-fundo text-center transition hover:bg-apagado">
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={escolher} aria-label="Escolher foto" />
                <span className="px-3">
                  <ImagePlus className="mx-auto size-7 text-suave" aria-hidden />
                  <span className="mt-2 block text-sm font-semibold">Escolher foto</span>
                  <span className="text-xs text-suave">ou arte do evento</span>
                </span>
              </label>
            )
          ) : (
            <div className={cx("grid h-full place-items-center p-3", FUNDOS[fundo])}>
              <p className="text-center text-sm leading-snug font-bold break-words whitespace-pre-line text-white">{texto || "Seu texto aqui"}</p>
            </div>
          )}
        </div>
        {erroImagem && <Aviso>{erroImagem}</Aviso>}
        {modo === "foto" && previa && (
          <label className="block text-center text-sm font-medium text-azul-700 hover:underline dark:text-azul-300">
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={escolher} aria-label="Trocar foto" />
            <span className="cursor-pointer">Trocar foto</span>
          </label>
        )}

        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={300}
          rows={modo === "texto" ? 4 : 2}
          placeholder={modo === "texto" ? "Escreva o story…" : "Legenda (opcional)"}
          aria-label={modo === "texto" ? "Texto do story" : "Legenda"}
          className="w-full rounded-lg border border-borda bg-superficie px-3.5 py-2.5 text-[15px] outline-none transition placeholder:text-suave/80 focus:border-laranja-500 focus:ring-3 focus:ring-laranja-500/25"
        />

        {modo === "texto" && (
          <div className="flex items-center justify-center gap-3" role="radiogroup" aria-label="Cor de fundo">
            {(Object.keys(FUNDOS) as Fundo[]).map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={fundo === f}
                aria-label={`Fundo ${f}`}
                onClick={() => setFundo(f)}
                className={cx("size-9 rounded-full ring-offset-2 ring-offset-superficie transition", FUNDOS[f], fundo === f ? "ring-3 ring-laranja-500" : "ring-1 ring-borda")}
              />
            ))}
          </div>
        )}

        <p className="text-center text-xs text-suave">Fica 24 horas nos stories e depois some sozinho.</p>

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Botao type="button" variante="secundario" onClick={() => ref.current?.close()}>
            Cancelar
          </Botao>
          <BotaoEnviar>Publicar story</BotaoEnviar>
        </div>
      </form>
    </dialog>
  );
}
