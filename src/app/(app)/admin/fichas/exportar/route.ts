import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { exigirAdmin } from "@/lib/auth";
import { PERGUNTAS, rotuloDe, valorDe, type CampoEscolha, type Ficha } from "@/lib/ficha";

const dataCurta = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

/** GET /admin/fichas/exportar — planilha .xlsx com os dados de todos os membros que preencheram a ficha. */
export async function GET() {
  const { supabase } = await exigirAdmin();

  const [{ data: membros }, { data: fichas }] = await Promise.all([
    supabase.from("profiles").select("id, nome, email, telefone, ativo").order("nome"),
    supabase.from("fichas").select("*"),
  ]);

  const porMembro = new Map((fichas ?? []).map((f) => [f.membro_id, f]));
  const linhas = (membros ?? [])
    .filter((m) => porMembro.has(m.id))
    .map((m) => {
      const f = porMembro.get(m.id)!;
      const linha: Record<string, string> = {
        Nome: m.nome,
        "E-mail": m.email ?? "",
        Telefone: m.telefone ?? "",
        "Atualizada em": dataCurta.format(new Date(f.atualizado_em)),
      };
      for (const p of PERGUNTAS) linha[p.titulo] = rotuloDe(p.campo as CampoEscolha, valorDe(f, p.campo as CampoEscolha));
      linha["Outras necessidades"] = f.outras_necessidades;
      return linha;
    });

  const planilha = XLSX.utils.json_to_sheet(linhas);
  planilha["!cols"] = Object.keys(linhas[0] ?? { Nome: "" }).map((k) => ({ wch: Math.max(12, k.length + 2) }));
  const livro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(livro, planilha, "Fichas");
  const buffer = XLSX.write(livro, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="fichas-ump-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
