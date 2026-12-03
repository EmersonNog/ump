import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { QrCode, ShieldCheck } from "lucide-react";
import { CopiarPix } from "@/components/copiar-pix";
import { QrPix } from "@/components/qr-pix";
import { Aviso, Bloco, Selo, Titulo, cx } from "@/components/ui";
import { exigirSessao } from "@/lib/auth";
import { prazo, situacaoPorCobranca, tituloCobranca } from "@/lib/cobrancas";
import { hojeISO, moeda } from "@/lib/format";
import { pixComValor, pixUmp } from "@/lib/pix";
import { FormComprovante } from "./form-comprovante";

export const metadata: Metadata = { title: "Informar pagamento" };

export default async function PaginaPagar({ params }: PageProps<"/pagar/[id]">) {
  const { id } = await params;
  const { supabase, perfil } = await exigirSessao();

  const [{ data: cobranca }, { data: pagamentos }] = await Promise.all([
    supabase.from("cobrancas").select("*").eq("id", id).eq("ativa", true).maybeSingle(),
    supabase.from("pagamentos").select("*").eq("cobranca_id", id).eq("membro_id", perfil.id),
  ]);
  if (!cobranca) notFound();

  const [{ situacao, pagamento }] = situacaoPorCobranca([cobranca], pagamentos ?? []);
  if (situacao === "pago" || situacao === "em_analise") redirect("/historico");

  const codigoComValor = pixComValor(Number(cobranca.valor));
  const prazoCobranca = prazo(cobranca.vencimento, hojeISO(), true);
  const titular = pixUmp.favorecido.toLowerCase().replace(/(^|\s)\S/g, (l) => l.toUpperCase());

  return (
    <div className="mx-auto max-w-5xl">
      <Titulo
        migalha={
          <>
            <Link href="/mensalidades" className="transition hover:text-texto">
              Mensalidades
            </Link>{" "}
            › Pagar
          </>
        }
        subtitulo={cobranca.descricao || undefined}
        acao={
          <div className="flex flex-col sm:items-end">
            <p className="text-3xl font-bold tracking-tight tabular-nums">{moeda(cobranca.valor)}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
              {prazoCobranca && (
                <span
                  className={cx(
                    "tabular-nums",
                    prazoCobranca.vencida ? "font-medium text-red-700 dark:text-red-400" : "text-suave",
                  )}
                >
                  {prazoCobranca.texto}
                </span>
              )}
              <Selo situacao={situacao} />
            </div>
          </div>
        }
      >
        {tituloCobranca(cobranca)}
      </Titulo>

      {situacao === "nao_pago" && (
        <div className="mb-5">
          <Aviso>
            Seu envio anterior não foi aprovado{pagamento?.motivo ? `: ${pagamento.motivo}` : "."} Envie um novo
            comprovante.
          </Aviso>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Bloco
          titulo="1. Pague com Pix"
          acao={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
              valor já preenchido
            </span>
          }
        >
          <div className="flex items-center gap-[18px]">
            {/* QR só aberto no computador; no celular ele fica recolhido (ninguém escaneia a própria tela). */}
            <div className="hidden shrink-0 rounded-[10px] border border-borda bg-white p-2 sm:block">
              <QrPix codigo={codigoComValor} className="w-32 [&_svg]:h-auto [&_svg]:w-full" />
            </div>
            <div className="min-w-0 text-[13px] text-suave">
              <p>Valor</p>
              <p className="mb-2 text-[15px] font-semibold text-texto tabular-nums">{moeda(cobranca.valor)}</p>
              <p>Titular</p>
              <p className="text-[15px] font-semibold break-words text-texto">{titular}</p>
            </div>
          </div>

          <p className="mt-4 text-sm text-pretty text-suave">
            Copie o código e cole na área Pix do app do seu banco. O valor já vem preenchido.
          </p>
          <div className="mt-3">
            <CopiarPix texto={codigoComValor} rotulo="Copiar Pix copia e cola" descricao="Copiar Pix copia e cola" grande />
          </div>

          <details className="group mt-4 sm:hidden">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-azul-700 dark:text-azul-300">
              <QrCode className="size-4" aria-hidden />
              Vai pagar por outro aparelho? Mostrar QR Code
            </summary>
            <div className="mt-3 inline-block rounded-[10px] border border-borda bg-white p-2">
              <QrPix codigo={codigoComValor} className="w-48 [&_svg]:h-auto [&_svg]:w-full" />
            </div>
          </details>

          {/* Quem recebe: o app do banco mostra o nome do titular, não "UMP Jóquei". */}
          <div className="mt-5 rounded-xl bg-azul-50 p-4 text-sm dark:bg-azul-950/60">
            <div className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-azul-700 dark:text-azul-300" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Conta da tesouraria da UMP Jóquei</p>
                <p className="mt-0.5 text-pretty text-suave">
                  No app do banco vai aparecer o nome do titular: <span className="font-medium text-texto">{titular}</span>.
                  Confira antes de confirmar.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <p className="min-w-0 flex-1">
                    <span className="block text-xs text-suave">Chave Pix</span>
                    <span data-selecionavel className="font-medium break-all tabular-nums">
                      {pixUmp.chave}
                    </span>
                  </p>
                  <CopiarPix texto={pixUmp.chave} rotulo="Copiar chave" descricao="Copiar chave Pix" />
                </div>
              </div>
            </div>
          </div>
        </Bloco>

        <Bloco titulo="2. Envie o comprovante">
          <FormComprovante
            cobrancaId={cobranca.id}
            membroId={perfil.id}
            valorSugerido={Number(cobranca.valor).toFixed(2).replace(".", ",")}
            hoje={hojeISO()}
          />
        </Bloco>
      </div>
    </div>
  );
}
