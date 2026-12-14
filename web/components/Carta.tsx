import type { CSSProperties } from "react";
import type { CartaT } from "@/lib/tipos";

type Props = {
  carta?: CartaT; // sem carta = verso
  tamanho?: "p" | "m" | "g";
  selecionada?: boolean;
  desabilitada?: boolean;
  animar?: boolean;
  giro?: number;
  soNoDesktop?: boolean; // inclinação só em telas grandes (a mão em leque)
  onClick?: () => void;
};

const TAMANHOS = {
  p: { caixa: "w-7 h-10 rounded-sm", canto: "text-[10px]", centro: "text-sm" },
  m: { caixa: "w-12 h-[72px] sm:w-16 sm:h-24 rounded-md", canto: "text-sm sm:text-lg", centro: "text-2xl sm:text-3xl" },
  g: { caixa: "w-16 h-24 sm:w-20 sm:h-28 rounded-md", canto: "text-lg sm:text-xl", centro: "text-3xl sm:text-4xl" },
};

export function Carta({ carta, tamanho = "m", selecionada, desabilitada, animar, giro = 0, soNoDesktop, onClick }: Props) {
  const t = TAMANHOS[tamanho];
  const estilo = (soNoDesktop ? { "--giro": `${giro}deg` } : { rotate: `${giro}deg` }) as CSSProperties;

  if (!carta) {
    // Verso: um pequeno círculo mágico.
    return (
      <div
        style={estilo}
        className={`${t.caixa} shrink-0 border border-amber-300/80 bg-indigo-950 shadow-[0_0_6px_rgba(167,139,250,.6)]
          bg-[radial-gradient(circle,transparent_28%,#a78bfa_29%,#a78bfa_33%,transparent_34%,transparent_52%,#a78bfa88_53%,#a78bfa88_56%,transparent_57%)]`}
      />
    );
  }

  const vermelha = carta.naipe === "♥" || carta.naipe === "♦";
  const cor = carta.coringa ? "text-fuchsia-700" : vermelha ? "text-rose-700" : "text-slate-900";
  const nome = carta.coringa ? "★" : carta.nome;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={!!selecionada}
      aria-label={carta.coringa ? "Coringa" : `${carta.nome}${carta.naipe}`}
      style={estilo}
      className={`${t.caixa} ${soNoDesktop ? "sm:rotate-(--giro)" : ""} relative shrink-0 select-none border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-stone-200 font-fantasia font-black ${cor}
        shadow-[0_4px_10px_rgba(0,0,0,.6)] transition-[translate,scale,filter,box-shadow] duration-150 disabled:cursor-default
        ${animar ? "animate-pop" : ""}
        ${selecionada ? "animate-aura -translate-y-6 scale-105 border-cyan-300" : ""}
        ${desabilitada ? "brightness-50 saturate-50" : ""}
        ${onClick && !selecionada ? "cursor-pointer hover:-translate-y-3 hover:shadow-[0_0_16px_rgba(103,232,249,.7)]" : ""}`}
    >
      {/* moldura dourada interna */}
      <span className="pointer-events-none absolute inset-[3px] rounded-[3px] border border-amber-500/50" />
      <span className={`absolute left-1.5 top-0.5 leading-none ${t.canto}`}>
        {nome}
        {tamanho !== "p" && !carta.coringa && <span className="block text-[0.85em]">{carta.naipe}</span>}
      </span>
      {tamanho !== "p" && (
        <span className={`absolute bottom-0.5 right-1.5 rotate-180 leading-none ${t.canto}`}>
          {nome}
          {!carta.coringa && <span className="block text-[0.85em]">{carta.naipe}</span>}
        </span>
      )}
      <span className={`absolute inset-0 flex items-center justify-center ${t.centro}`}>
        {carta.coringa ? "🃏" : carta.naipe}
      </span>
    </button>
  );
}
