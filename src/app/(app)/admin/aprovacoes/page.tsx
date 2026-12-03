import type { Metadata } from "next";
import { Mail, MessageCircle, Phone, UserCheck } from "lucide-react";
import { Bloco, Titulo, Vazio } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { formatarTelefone, numeroWhatsApp } from "@/lib/telefone";
import { AcoesAprovacao } from "./acoes";

export const metadata: Metadata = { title: "Aprovações" };

const quando = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

/** Cadastros novos aguardando a diretoria liberar o acesso (nunca aprovados; membros desativados ficam em Membros). */
export default async function PaginaAprovacoes() {
  const { supabase } = await exigirAdmin();
  const { data } = await supabase
    .from("profiles")
    .select("id, nome, email, telefone, created_at")
    .eq("ativo", false)
    .is("aprovado_em", null)
    .order("created_at");
  const pendentes = data ?? [];

  return (
    <div className="mx-auto max-w-4xl">
      <Titulo
        migalha="Diretoria › Aprovações"
        subtitulo="Quem se cadastrou no app e ainda não tem acesso. Confira se é da UMP antes de aprovar."
      >
        Aprovações
      </Titulo>

      <Bloco titulo="Aguardando aprovação" detalhe={pendentes.length} corpo="pb-2">
        {pendentes.length === 0 ? (
          <div className="px-5 pb-4 sm:px-6">
            <Vazio titulo="Nenhum cadastro aguardando">Quando alguém se cadastrar, aparece aqui e a diretoria recebe uma notificação.</Vazio>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-borda/60 border-t border-borda/60">
            {pendentes.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-6">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-azul-50 text-sm font-bold text-azul-700 dark:bg-azul-950/60 dark:text-azul-200">
                  {iniciais(p.nome)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.nome}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-suave">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <Mail className="size-3.5 shrink-0" aria-hidden />
                      <span className="truncate">{p.email}</span>
                    </span>
                    {p.telefone && (
                      <a
                        href={`https://wa.me/${numeroWhatsApp(p.telefone)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 hover:text-texto"
                        title="Conversar no WhatsApp"
                      >
                        <Phone className="size-3.5" aria-hidden />
                        <span className="tabular-nums">{formatarTelefone(p.telefone)}</span>
                        <MessageCircle className="size-3.5 text-emerald-600" aria-hidden />
                      </a>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-suave">Cadastrou-se em {quando.format(new Date(p.created_at)).replace(",", " às")}</p>
                </div>
                <AcoesAprovacao id={p.id} nome={p.nome} />
              </li>
            ))}
          </ul>
        )}
      </Bloco>

      <p className="mt-4 flex items-start gap-2 text-xs text-suave">
        <UserCheck className="mt-px size-4 shrink-0" aria-hidden />
        Ao aprovar, a pessoa entra como membro e as mensalidades contam a partir do mês do cadastro. Recusar apaga a conta.
      </p>
    </div>
  );
}
