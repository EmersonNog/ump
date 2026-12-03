"use client";

import { useEffect, useState } from "react";

/**
 * Campo oculto com o endereço de push deste aparelho, para o "Sair" desligar as notificações dele
 * (quem usar o aparelho depois não recebe avisos da conta anterior).
 */
export function CampoAparelho() {
  const [endpoint, setEndpoint] = useState("");
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.ready
      .then((r) => r.pushManager?.getSubscription())
      .then((s) => s && setEndpoint(s.endpoint))
      .catch(() => {});
  }, []);
  return <input type="hidden" name="endpoint" value={endpoint} />;
}
