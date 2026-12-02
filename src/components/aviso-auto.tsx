"use client";

import { useEffect, useState } from "react";
import { Aviso } from "./ui";

/** Aviso que some sozinho depois de 6 segundos (mensagens de sucesso na navegação). */
export function AvisoAuto({ tipo = "sucesso", children }: { tipo?: "sucesso" | "info"; children: React.ReactNode }) {
  const [visivel, setVisivel] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisivel(false), 6000);
    return () => clearTimeout(t);
  }, []);
  if (!visivel) return null;
  return <Aviso tipo={tipo}>{children}</Aviso>;
}
