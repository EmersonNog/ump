/** Artes de divulgação das programações (bucket público `artes`). */

export const BUCKET_ARTES = "artes";

/** Nome gerado no envio: `<uuid>.<jpg|png|webp>` (mesma regra do banco). */
export const ehCaminhoArte = (caminho: string) => /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(caminho);

export const urlArte = (caminho: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET_ARTES}/${caminho}`;
