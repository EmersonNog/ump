import "server-only";
import { after } from "next/server";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";
import { createServiceClient } from "@/lib/supabase/server";

/** `image`: imagem grande na notificação (Android/Chrome; os demais ignoram). */
export type Notificacao = { title: string; body: string; url: string; tag?: string; image?: string };

export const pushConfigurado = Boolean(
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.SUPABASE_SECRET_KEY,
);

if (pushConfigurado) {
  setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:ump@exemplo.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
}

/**
 * `pendentes`: inclui contas que ainda aguardam a primeira aprovação (só para avisos da própria conta,
 * como o teste ao ativar as notificações na tela de espera). Contas desativadas nunca recebem.
 */
type Destino = { usuarios: string[]; pendentes?: boolean } | { papel: "admin" | "todos" };

/**
 * Envia Web Push (gratuito) para os dispositivos inscritos de quem está ativo.
 * Roda depois da resposta (`after`), com tempo limite por envio: a ação que originou nunca espera nem falha por isso.
 */
export function notificar(destino: Destino, notificacao: Notificacao) {
  if (!pushConfigurado) return;
  after(() => enviar(destino, notificacao));
}

async function enviar(destino: Destino, notificacao: Notificacao) {
  try {
    const db = createServiceClient();
    let perfis = db.from("profiles").select("id");
    if ("usuarios" in destino) {
      perfis = perfis.in("id", destino.usuarios);
      perfis = destino.pendentes ? perfis.or("ativo.eq.true,aprovado_em.is.null") : perfis.eq("ativo", true);
    } else {
      perfis = perfis.eq("ativo", true);
      if (destino.papel === "admin") perfis = perfis.eq("papel", "admin");
    }
    const { data } = await perfis;
    const usuarios = (data ?? []).map((p) => p.id);
    if (usuarios.length === 0) return;

    const { data: inscricoes } = await db
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("user_id", usuarios);
    if (!inscricoes?.length) return;

    const payload = JSON.stringify(notificacao);
    const expiradas: string[] = [];

    await Promise.all(
      inscricoes.map(async (s) => {
        try {
          await sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
            { TTL: 60 * 60 * 24, timeout: 5000 },
          );
        } catch (erro) {
          const status = erro instanceof WebPushError ? erro.statusCode : undefined;
          if (status === 404 || status === 410) expiradas.push(s.id);
          else console.error("[push] falha ao enviar", status, erro);
        }
      }),
    );

    if (expiradas.length) await db.from("push_subscriptions").delete().in("id", expiradas);
  } catch (erro) {
    console.error("[push] erro inesperado", erro);
  }
}
