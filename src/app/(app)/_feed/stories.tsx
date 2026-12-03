import { Plus } from "lucide-react";
import { cx } from "@/components/ui";
import { anelStory } from "./anel";
import { NovoComunicado } from "./novo-comunicado";

export type Story = { id: string; rotulo: string; imagem: string | null; dia: string; mes: string; hoje: boolean };

/** Faixa de "stories" no topo do feed: próximos eventos; tocar leva até a postagem. Diretoria tem o "+" de comunicado. */
export function Stories({ itens, admin, nome }: { itens: Story[]; admin: boolean; nome: string }) {
  if (!itens.length && !admin) return null;
  return (
    <nav aria-label="Próximos eventos" className="-mx-4 overflow-x-auto border-b border-borda/70 px-4 pb-4 max-sm:-mt-6 max-sm:bg-superficie max-sm:pt-4 sm:mx-0 sm:rounded-lg sm:border sm:bg-superficie sm:px-4 sm:pt-4 [scrollbar-width:none]">
      <ul className="flex gap-4">
        {admin && (
          <li className="shrink-0">
            <NovoComunicado nome={nome}>
              <span className="flex w-[4.5rem] flex-col items-center gap-1.5">
                <span className="relative grid size-16 place-items-center rounded-full border-2 border-dashed border-borda bg-fundo text-suave transition group-hover:border-laranja-500 group-hover:text-laranja-600">
                  <Plus className="size-7" aria-hidden />
                </span>
                <span className="w-full truncate text-center text-xs">Comunicado</span>
              </span>
            </NovoComunicado>
          </li>
        )}
        {itens.map((s) => (
          <li key={s.id} className="shrink-0">
            <a href={`#p-evento-${s.id}`} className="flex w-[4.5rem] flex-col items-center gap-1.5">
              <span className={cx("rounded-full p-[2.5px]", anelStory)}>
                <span className="block rounded-full bg-superficie p-[2.5px]">
                  {s.imagem ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.imagem} alt="" className="size-[3.6rem] rounded-full object-cover" />
                  ) : (
                    <span className="painel-marca grid size-[3.6rem] place-items-center rounded-full leading-none">
                      <span className="text-center">
                        <span className="block text-lg font-black">{s.dia}</span>
                        <span className="block text-[10px] font-semibold text-[#c9ccff] uppercase">{s.mes}</span>
                      </span>
                    </span>
                  )}
                </span>
              </span>
              <span className={cx("w-full truncate text-center text-xs", s.hoje && "font-semibold")}>{s.hoje ? "Hoje" : s.rotulo}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
