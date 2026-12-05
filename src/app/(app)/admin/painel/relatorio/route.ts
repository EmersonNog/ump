import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Font, renderToBuffer } from "@react-pdf/renderer";
import { NextResponse, type NextRequest } from "next/server";
import { exigirAdmin } from "@/lib/auth";
import { anoValido, carregarLivro } from "@/lib/livro";
import { RelatorioFinanceiro } from "./documento";

/** Fontes (Inter, OFL) lidas do disco e registradas uma vez por processo. */
let preparado: Promise<void> | null = null;
function prepararFontes() {
  preparado ??= (async () => {
    const pasta = join(process.cwd(), "assets/relatorio");
    const dataUri = async (arq: string) => `data:font/ttf;base64,${(await readFile(join(pasta, arq))).toString("base64")}`;
    const [regular, medio, semi, dispSemi, dispBold] = await Promise.all(
      ["Inter-Regular.ttf", "Inter-Medium.ttf", "Inter-SemiBold.ttf", "InterDisplay-SemiBold.ttf", "InterDisplay-Bold.ttf"].map(dataUri),
    );
    Font.register({ family: "Inter", fonts: [{ src: regular, fontWeight: 400 }, { src: medio, fontWeight: 500 }, { src: semi, fontWeight: 600 }] });
    Font.register({ family: "InterDisplay", fonts: [{ src: dispSemi, fontWeight: 600 }, { src: dispBold, fontWeight: 700 }] });
    // Sem hifenização automática (ela quebra palavras em português no lugar errado).
    Font.registerHyphenationCallback((palavra) => [palavra]);
  })();
  return preparado;
}

/** GET /admin/painel/relatorio[?ano=AAAA] — relatório financeiro em PDF com capa e gráficos (somente diretoria). */
export async function GET(req: NextRequest) {
  const { supabase } = await exigirAdmin();
  const ano = anoValido(req.nextUrl.searchParams.get("ano"));
  let livro;
  try {
    livro = await carregarLivro(supabase, ano);
  } catch {
    return new NextResponse("Não foi possível ler o livro financeiro.", { status: 500 });
  }
  const [, emblema, emblemaClaro] = await Promise.all([
    prepararFontes(),
    readFile(join(process.cwd(), "public/marca/ump-emblema.png")),
    readFile(join(process.cwd(), "public/marca/ump-emblema-escuro.png")),
  ]);
  const gerado = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  // O componente devolve o <Document> (é o que o renderToBuffer exige como raiz); não usa hooks.
  const pdf = await renderToBuffer(RelatorioFinanceiro({ livro, gerado, emblema, emblemaClaro }));

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="relatorio-financeiro-ump-${ano || "completo"}-${new Date().toISOString().slice(0, 10)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
