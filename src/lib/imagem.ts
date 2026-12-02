/**
 * Reduz imagens grandes (fotos do celular, artes exportadas) para JPEG antes do envio ao Storage.
 * Só roda no navegador. PDFs e formatos que o navegador não decodifica seguem como estão.
 */
export async function otimizarImagem(arquivo: File, ladoMaximo = 1800): Promise<File> {
  if (!arquivo.type.startsWith("image/") || arquivo.size < 600 * 1024) return arquivo;
  try {
    const bitmap = await createImageBitmap(arquivo);
    const escala = Math.min(1, ladoMaximo / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    // new Promise em vez de Promise.withResolvers: compatível com iPhones em iOS < 17.4.
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    if (!blob || blob.size >= arquivo.size) return arquivo;
    return new File([blob], arquivo.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return arquivo;
  }
}
