"use client";

import { useEffect, useRef, useState } from "react";
import { carregarPostagens } from "@/app/(app)/feed-acoes";
import { Postagem, type DadosPostagem } from "./postagem";

/**
 * Feed com rolagem infinita: o primeiro bloco vem com a página; os seguintes são buscados quando o fim da lista se
 * aproxima da tela, mostrando postagens "fantasma" enquanto carregam.
 */
export function FeedInfinito({ iniciais, temMaisInicial, admin }: { iniciais: DadosPostagem[]; temMaisInicial: boolean; admin: boolean }) {
  const [extras, setExtras] = useState<DadosPostagem[]>([]);
  const [temMais, setTemMais] = useState(temMaisInicial);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const ocupado = useRef(false);
  const estado = useRef({ total: iniciais.length + extras.length, extras: extras.length, temMais });
  useEffect(() => {
    estado.current = { total: iniciais.length + extras.length, extras: extras.length, temMais };
  });

  async function carregarMais() {
    if (ocupado.current || !estado.current.temMais) return;
    ocupado.current = true;
    setCarregando(true);
    setErro(false);
    try {
      const r = await carregarPostagens(estado.current.total);
      setExtras((e) => [...e, ...r.postagens.filter((p) => !e.some((x) => x.tipo === p.tipo && x.id === p.id))]);
      setTemMais(r.temMais);
    } catch {
      setErro(true);
    } finally {
      ocupado.current = false;
      setCarregando(false);
    }
  }

  // Quando a página recarrega (curtida, comentário, exclusão…), atualiza também os blocos já carregados.
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    const { extras: qtd } = estado.current;
    if (!qtd || ocupado.current) return;
    ocupado.current = true;
    carregarPostagens(iniciais.length, qtd)
      .then((r) => {
        setExtras(r.postagens);
        setTemMais(r.temMais);
      })
      .catch(() => {})
      .finally(() => {
        ocupado.current = false;
      });
  }, [iniciais]);

  // Busca o próximo bloco quando o fim da lista chega a ~1 tela de distância.
  useEffect(() => {
    const alvo = fim.current;
    if (!alvo || !temMais || erro) return;
    const observador = new IntersectionObserver((e) => e[0]?.isIntersecting && void carregarMais(), { rootMargin: "800px 0px" });
    observador.observe(alvo);
    return () => observador.disconnect();
    // carregarMais lê o estado atual por ref; recriar o observador a cada bloco reavalia a posição.
  }, [temMais, erro, extras.length]);

  return (
    <>
      {[...iniciais, ...extras].map((p) => (
        <Postagem key={`${p.tipo}-${p.id}`} p={p} admin={admin} />
      ))}
      <div ref={fim} aria-hidden />
      {carregando && <Fantasma />}
      {erro && (
        <div className="py-6 text-center text-sm">
          <p className="text-suave">Não foi possível carregar mais postagens.</p>
          <button type="button" onClick={() => void carregarMais()} className="mt-2 font-semibold text-azul-700 hover:underline dark:text-azul-300">
            Tentar de novo
          </button>
        </div>
      )}
      {!temMais && !erro && iniciais.length + extras.length > 4 && <p className="py-8 text-center text-sm text-suave">Você chegou ao fim do feed.</p>}
    </>
  );
}

/** Postagem "fantasma" enquanto o próximo bloco carrega. */
function Fantasma() {
  return (
    <div role="status" aria-label="Carregando mais postagens" className="animate-pulse border-b border-borda/70 bg-superficie sm:rounded-lg sm:border">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="size-8 rounded-full bg-apagado" />
        <span className="h-3 w-32 rounded bg-apagado" />
      </div>
      <div className="aspect-square bg-apagado" />
      <div className="space-y-2 px-4 py-4">
        <span className="block h-3 w-24 rounded bg-apagado" />
        <span className="block h-3 w-3/4 rounded bg-apagado" />
      </div>
    </div>
  );
}
