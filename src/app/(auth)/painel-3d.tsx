"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

/**
 * Cena 3D do login carregada sob demanda e só no navegador (next/dynamic): o three.js (~600 KB) não entra no
 * pacote inicial e nem é baixado no celular, onde o painel da marca não aparece.
 */
const CenaLogin = dynamic(() => import("./cena-login").then((m) => m.CenaLogin), { ssr: false });

const CONSULTA = "(min-width: 768px)";

function assinar(aviso: () => void) {
  const m = window.matchMedia(CONSULTA);
  m.addEventListener("change", aviso);
  return () => m.removeEventListener("change", aviso);
}

export function Painel3D() {
  const computador = useSyncExternalStore(
    assinar,
    () => window.matchMedia(CONSULTA).matches,
    () => false,
  );
  return computador ? <CenaLogin /> : null;
}
