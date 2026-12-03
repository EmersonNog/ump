"use client";

import { useEffect } from "react";
import { sincronizarAparelho } from "@/app/(app)/actions";

/**
 * Notificação vai para o aparelho. Se este aparelho já recebe notificações (de qualquer conta), ao abrir o app
 * ele passa a ser da conta logada agora — assim um membro nunca recebe avisos da diretoria num aparelho usado antes por admin.
 */
export function SincronizarAparelho() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("Notification" in window) || Notification.permission !== "granted") return;
    navigator.serviceWorker.ready
      .then((r) => r.pushManager?.getSubscription())
      .then((s) => {
        if (!s) return;
        const json = s.toJSON();
        return sincronizarAparelho({ endpoint: s.endpoint, keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" } });
      })
      .catch(() => {});
  }, []);
  return null;
}
