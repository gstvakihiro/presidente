import type { CartaT } from "@/lib/tipos";

type Props = {
  carta?: CartaT; // sem carta = verso
  tamanho?: "p" | "m" | "g";
  selecionada?: boolean;
  desabilitada?: boolean;
  onClick?: () => void;
};

const TAMANHOS = {
  p: "w-7 h-10 text-[10px] rounded",
  m: "w-14 h-20 text-base rounded-lg",
  g: "w-16 h-24 text-lg rounded-lg",
};

export function Carta({ carta, tamanho = "m", selecionada, desabilitada, onClick }: Props) {
  const base = `${TAMANHOS[tamanho]} shrink-0 border shadow-md select-none transition-all duration-150`;

  if (!carta) {
    return (
      <div className={`${base} border-white/30 bg-gradient-to-br from-rose-800 to-rose-950`}>
        <div className="m-[3px] h-[calc(100%-6px)] rounded-[inherit] border border-white/20 bg-[repeating-linear-gradient(45deg,transparent_0_4px,rgba(255,255,255,.08)_4px_8px)]" />
      </div>
    );
  }

  const vermelha = carta.naipe === "♥" || carta.naipe === "♦";
  const cor = carta.coringa ? "text-violet-700" : vermelha ? "text-red-600" : "text-slate-900";
  const estado = selecionada
    ? "-translate-y-4 ring-4 ring-amber-400 border-amber-400"
    : desabilitada
      ? "opacity-45"
      : onClick
        ? "hover:-translate-y-2 cursor-pointer"
        : "";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={selecionada}
      aria-label={carta.coringa ? "Coringa" : `${carta.nome}${carta.naipe}`}
      className={`${base} relative border-slate-300 bg-white font-bold ${cor} ${estado} disabled:cursor-default`}
    >
      <span className="absolute left-1 top-0.5 leading-none">
        {carta.coringa ? "★" : carta.nome}
        {tamanho !== "p" && !carta.coringa && <span className="block text-[0.8em]">{carta.naipe}</span>}
      </span>
      <span className="absolute inset-0 flex items-center justify-center text-[1.6em]">
        {carta.coringa ? "🃏" : carta.naipe}
      </span>
    </button>
  );
}
