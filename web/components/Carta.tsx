import type { CSSProperties, ReactNode } from "react";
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

// Proporção de carta de verdade (1 : 1,42).
const TAMANHOS = {
  p: "w-7 h-10 rounded-sm",
  m: "w-12 h-[68px] sm:w-16 sm:h-[91px] rounded-md",
  g: "w-16 h-[91px] sm:w-20 sm:h-[114px] lg:baixa:w-16 lg:baixa:h-[91px] rounded-md",
};

const OURO = "#c9971c";
const OURO_ESCURO = "#b8860b";

// Naipes desenhados num quadrado de -1 a 1, centrados de verdade (letras de fonte ficam tortas).
const circ = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
const FORMAS: Record<string, string> = {
  "♥": "M0 0.92 C-0.25 0.68 -1 0.2 -1 -0.36 C-1 -0.76 -0.68 -0.96 -0.42 -0.96 C-0.2 -0.96 -0.06 -0.82 0 -0.66 C0.06 -0.82 0.2 -0.96 0.42 -0.96 C0.68 -0.96 1 -0.76 1 -0.36 C1 0.2 0.25 0.68 0 0.92 Z",
  "♦": "M0 -1 L0.74 0 L0 1 L-0.74 0 Z",
  "♠": "M0 -1 C0.22 -0.62 0.96 -0.28 0.96 0.22 C0.96 0.56 0.68 0.72 0.42 0.72 C0.26 0.72 0.12 0.64 0.06 0.54 C0.1 0.76 0.22 0.9 0.38 1 L-0.38 1 C-0.22 0.9 -0.1 0.76 -0.06 0.54 C-0.12 0.64 -0.26 0.72 -0.42 0.72 C-0.68 0.72 -0.96 0.56 -0.96 0.22 C-0.96 -0.28 -0.22 -0.62 0 -1 Z",
  "♣": `${circ(0, -0.5, 0.36)} ${circ(-0.48, 0.12, 0.36)} ${circ(0.48, 0.12, 0.36)} M-0.1 0 L0.1 0 L0.34 1 L-0.34 1 Z`,
};

const RAIOS = Array.from({ length: 16 }, (_, k) => {
  const a = (Math.PI * 2 * k) / 16;
  const r1 = 26;
  const r2 = k % 2 ? 31 : 35;
  const p = (r: number) => `${(50 + r * Math.cos(a)).toFixed(1)} ${(71 + r * Math.sin(a)).toFixed(1)}`;
  return `M${p(r1)} L${p(r2)}`;
}).join(" ");

function Naipe({ naipe, x, y, escala, cor }: { naipe: string; x: number; y: number; escala: number; cor: string }) {
  return <path d={FORMAS[naipe] ?? FORMAS["♥"]} fill={cor} transform={`translate(${x} ${y}) scale(${escala})`} />;
}

/** Miolo da carta: muda conforme o tipo (número, Ás, 2, figuras, coringa). */
function Miolo({ carta, cor, suave }: { carta: CartaT; cor: string; suave: string }) {
  const n = carta.naipe;
  if (carta.coringa)
    return (
      <>
        <circle cx="50" cy="68" r="25" fill="none" stroke="#a855f7" strokeWidth="1" strokeDasharray="2 2" />
        <path
          d="M50 44 L55.5 61 L73 61 L59 71.5 L64.5 89 L50 78.5 L35.5 89 L41 71.5 L27 61 L44.5 61 Z"
          fill="#7c3aed"
          stroke="#4c1d95"
          strokeWidth="1"
        />
        <text x="50" y="112" fontSize="9" letterSpacing="1.5" textAnchor="middle" fill="#6d28d9">
          CORINGA
        </text>
      </>
    );
  switch (carta.nome) {
    case "A":
      return (
        <>
          <path d={RAIOS} stroke={OURO} strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="50" cy="71" r="23" fill="none" stroke={OURO} strokeWidth="1.2" />
          <Naipe naipe={n} x={50} y={71} escala={15} cor={cor} />
        </>
      );
    case "2":
      return (
        <>
          <path d="M37 52 L40 41 L45 47 L50 37 L55 47 L60 41 L63 52 Z" fill="#e6b422" stroke={OURO_ESCURO} strokeWidth="1" />
          <Naipe naipe={n} x={50} y={76} escala={13} cor={cor} />
          <text x="50" y="108" fontSize="7" letterSpacing="1.5" textAnchor="middle" fill="#92400e">
            TRUNFO
          </text>
        </>
      );
    case "J":
      return (
        <>
          <path d="M33 46 L67 46 L67 71 Q67 90 50 99 Q33 90 33 71 Z" fill={suave} stroke={OURO_ESCURO} strokeWidth="1.6" />
          <path d="M50 50 L50 88 M42 60 L58 60 M47 88 L53 88" stroke="#7c2d12" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M50 50 L47 55 L53 55 Z" fill="#7c2d12" />
          <Naipe naipe={n} x={50} y={112} escala={5.5} cor={cor} />
        </>
      );
    case "Q":
      return (
        <>
          <path d="M36 48 Q36 70 50 75 Q64 70 64 48 Z" fill={suave} stroke={OURO_ESCURO} strokeWidth="1.6" />
          <path d="M50 75 L50 89 M41 91 L59 91 M38 48 L62 48" stroke={OURO_ESCURO} strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <circle cx="50" cy="59" r="4" fill={cor} />
          <Naipe naipe={n} x={50} y={112} escala={5.5} cor={cor} />
        </>
      );
    case "K":
      return (
        <>
          <path
            d="M31 86 L34 52 L43 66 L50 44 L57 66 L66 52 L69 86 Z"
            fill={suave}
            stroke={OURO_ESCURO}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <rect x="31" y="86" width="38" height="7" rx="1" fill="#e6b422" stroke={OURO_ESCURO} strokeWidth="1" />
          <circle cx="50" cy="44" r="2.6" fill="#e6b422" />
          <circle cx="34" cy="52" r="2.2" fill="#e6b422" />
          <circle cx="66" cy="52" r="2.2" fill="#e6b422" />
          <circle cx="50" cy="75" r="4" fill={cor} />
          <Naipe naipe={n} x={50} y={112} escala={5.5} cor={cor} />
        </>
      );
    default:
      return (
        <>
          <circle cx="50" cy="71" r="21" fill="none" stroke={OURO} strokeWidth="0.8" strokeDasharray="2 2" />
          <Naipe naipe={n} x={50} y={71} escala={14} cor={cor} />
        </>
      );
  }
}

function Moldura({ children }: { children?: ReactNode }) {
  return (
    <svg viewBox="0 0 100 142" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
      {children}
    </svg>
  );
}

export function Carta({ carta, tamanho = "m", selecionada, desabilitada, animar, giro = 0, soNoDesktop, onClick }: Props) {
  const caixa = TAMANHOS[tamanho];
  const estilo = (soNoDesktop ? { "--giro": `${giro}deg` } : { rotate: `${giro}deg` }) as CSSProperties;

  if (!carta) {
    // Verso: círculo mágico dourado sobre fundo índigo.
    return (
      <div
        style={estilo}
        className={`${caixa} relative shrink-0 overflow-hidden bg-[radial-gradient(circle,#4338ca,#1e1b4b_75%)] shadow-[0_3px_8px_rgba(0,0,0,.55)]`}
      >
        <Moldura>
          <rect x="3" y="3" width="94" height="136" rx="5" fill="none" stroke="#d4a017" strokeWidth={tamanho === "p" ? 4 : 1.6} />
          {tamanho !== "p" && <rect x="7" y="7" width="86" height="128" rx="3" fill="none" stroke="#d4a017" strokeWidth="0.5" opacity="0.7" />}
          <g fill="none" stroke="#e6b422" strokeWidth={tamanho === "p" ? 2.5 : 0.8}>
            <circle cx="50" cy="71" r="34" />
            {tamanho !== "p" && (
              <>
                <circle cx="50" cy="71" r="29" strokeDasharray="1.2 2.4" strokeWidth="2" />
                <circle cx="50" cy="71" r="22" />
                <polygon points="50,47 70.8,83 29.2,83" />
                <polygon points="50,95 29.2,59 70.8,59" />
              </>
            )}
            <circle cx="50" cy="71" r="8" />
          </g>
        </Moldura>
      </div>
    );
  }

  const vermelha = carta.naipe === "♥" || carta.naipe === "♦";
  const cor = carta.coringa ? "#6d28d9" : vermelha ? "#be123c" : "#0f172a";
  const suave = vermelha ? "rgba(190,18,60,.10)" : "rgba(15,23,42,.08)";
  const nome = carta.coringa ? "★" : carta.nome;
  const indice = carta.nome === "10" ? 15 : 19;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={!!selecionada}
      aria-label={carta.coringa ? "Coringa" : `${carta.nome}${carta.naipe}`}
      style={estilo}
      className={`${caixa} ${soNoDesktop ? "sm:rotate-(--giro)" : ""} relative shrink-0 select-none overflow-hidden bg-gradient-to-br from-[#fffbeb] via-[#f6f0df] to-[#e8e0c8] font-fantasia font-black
        shadow-[0_4px_10px_rgba(0,0,0,.6)] transition-[translate,scale,filter,box-shadow] duration-150 disabled:cursor-default
        ${animar ? "animate-pop" : ""}
        ${selecionada ? "animate-aura -translate-y-6 scale-105 outline-2 outline-cyan-300" : ""}
        ${desabilitada ? "brightness-50 saturate-50" : ""}
        ${onClick && !selecionada ? "cursor-pointer hover:-translate-y-3 hover:shadow-[0_0_16px_rgba(103,232,249,.7)]" : ""}`}
    >
      {tamanho === "p" ? (
        // Miniatura (tutorial): só o valor e o naipe.
        <Moldura>
          <rect x="4" y="4" width="92" height="134" rx="6" fill="none" stroke={OURO} strokeWidth="5" />
          <text x="50" y="66" fontSize="54" fontWeight="900" textAnchor="middle" fill={cor} fontFamily="Cinzel, serif">
            {nome}
          </text>
          {!carta.coringa && <Naipe naipe={carta.naipe} x={50} y={100} escala={20} cor={cor} />}
        </Moldura>
      ) : (
        <svg viewBox="0 0 100 142" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
          <rect x="2.5" y="2.5" width="95" height="137" rx="5" fill="none" stroke={OURO} strokeWidth="2" />
          <rect x="7" y="7" width="86" height="128" rx="3" fill="none" stroke={OURO_ESCURO} strokeWidth="0.6" opacity="0.7" />
          <g fill={OURO}>
            <path d="M7 12 L10 9 L13 12 L10 15 Z" />
            <path d="M87 12 L90 9 L93 12 L90 15 Z" />
            <path d="M7 130 L10 127 L13 130 L10 133 Z" />
            <path d="M87 130 L90 127 L93 130 L90 133 Z" />
          </g>
          {[0, 180].map((r) => (
            <g key={r} transform={`rotate(${r} 50 71)`} fill={cor} fontWeight="900" textAnchor="middle" fontFamily="Cinzel, serif">
              <text x="16" y="30" fontSize={indice}>
                {nome}
              </text>
              {!carta.coringa && <Naipe naipe={carta.naipe} x={16} y={39} escala={5.2} cor={cor} />}
            </g>
          ))}
          <Miolo carta={carta} cor={cor} suave={suave} />
        </svg>
      )}
    </button>
  );
}
