import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * Chamado 1x por dia pelo Vercel Cron (vercel.json).
 * Faz uma consulta real ao banco para o Supabase Free não pausar o projeto por inatividade
 * e apaga do Storage os arquivos sem dono (comprovante sem pagamento, arte sem evento) com mais de 1 dia.
 */
export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }

  const db = createServiceClient();
  // Stories vencidos (24 h) saem do banco; as imagens deles viram "sem dono" e são apagadas logo abaixo.
  await db.from("stories").delete().lt("expira_em", new Date().toISOString());
  const { data: orfaos, error } = await db.rpc("arquivos_orfaos");
  if (error) {
    console.error("[manter-ativo] falha ao consultar o banco", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  let removidos = 0;
  const porBucket = new Map<string, string[]>();
  for (const o of orfaos ?? []) porBucket.set(o.bucket, [...(porBucket.get(o.bucket) ?? []), o.nome]);
  for (const [bucket, nomes] of porBucket) {
    const { data, error: erroRemover } = await db.storage.from(bucket).remove(nomes);
    if (erroRemover) console.error("[manter-ativo] falha ao apagar arquivos sem dono", bucket, erroRemover);
    removidos += data?.length ?? 0;
  }

  return NextResponse.json({ ok: true, arquivosSemDonoApagados: removidos, em: new Date().toISOString() });
}
