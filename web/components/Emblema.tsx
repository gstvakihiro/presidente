// Emblemas das classes, desenhados em SVG (losango na cor da classe + símbolo).

export type ClasseEmblema =
  | "espadachim"
  | "maga"
  | "arqueiro"
  | "ladina"
  | "paladino"
  | "cleriga"
  | "domador"
  | "invocado";

const TRACO: Record<ClasseEmblema, string> = {
  espadachim: "#fecaca",
  maga: "#e9d5ff",
  arqueiro: "#bbf7d0",
  ladina: "#e2e8f0",
  paladino: "#fde68a",
  cleriga: "#e0f2fe",
  domador: "#a7f3d0",
  invocado: "#fef3c7",
};

const ESPIRAL = (() => {
  const voltas = 2.6;
  const passos = 90;
  const pts: string[] = [];
  for (let k = 0; k <= passos; k++) {
    const t = k / passos;
    const a = t * voltas * Math.PI * 2;
    const r = 1.5 + 11 * t;
    pts.push(`${(32 + r * Math.cos(a)).toFixed(2)} ${(32 + r * Math.sin(a)).toFixed(2)}`);
  }
  return "M" + pts.join(" L");
})();

function Simbolo({ classe, traco }: { classe: ClasseEmblema; traco: string }) {
  switch (classe) {
    case "espadachim":
      return (
        <>
          <path d="M21 43 L41 23 M41 23 L43 21 M23 37 L27 41 M19 45 L21 43" />
          <path d="M43 43 L23 23 M23 23 L21 21 M41 37 L37 41 M45 45 L43 43" />
        </>
      );
    case "maga":
      return (
        <>
          <circle cx="32" cy="26" r="6.5" />
          <path d="M32 33 L32 46 M28 46 L36 46 M41.5 17 L41.5 22 M39 19.5 L44 19.5" />
          <circle cx="32" cy="26" r="2" fill={traco} stroke="none" />
        </>
      );
    case "arqueiro":
      return (
        <>
          <path d="M25 18 Q40 32 25 46 M25 18 L25 46" />
          <path d="M20 32 L44 32 M44 32 L40 29 M44 32 L40 35 M23 30 L21 28 M23 34 L21 36" />
        </>
      );
    case "ladina":
      return (
        <>
          <path d="M29 18 L29 39 M24 39 L34 39 M29 39 L29 45" />
          <circle cx="29" cy="47" r="1.6" />
          <path d="M43 18 A7 7 0 1 0 45 31 A5 5 0 1 1 43 18 Z" />
        </>
      );
    case "paladino":
      return (
        <>
          <path d="M32 18 L44 22 L44 31 Q44 41 32 47 Q20 41 20 31 L20 22 Z" />
          <path d="M32 24 L32 40 M26 30 L38 30" />
        </>
      );
    case "cleriga":
      return (
        <>
          <path d="M32 18 L34.5 29.5 L46 32 L34.5 34.5 L32 46 L29.5 34.5 L18 32 L29.5 29.5 Z" />
          <circle cx="32" cy="32" r="14" strokeWidth="1.2" strokeDasharray="2 3" />
        </>
      );
    case "domador":
      return (
        <>
          <path d="M18 33 Q32 21 46 33 Q32 45 18 33 Z" />
          <path d="M32 26 Q35.5 33 32 40 Q28.5 33 32 26 Z" fill={traco} />
          <path d="M23 26 L18 17 M41 26 L46 17" />
        </>
      );
    case "invocado":
      return (
        <>
          <path d={ESPIRAL} />
          <circle cx="32" cy="32" r="1.8" fill={traco} stroke="none" />
        </>
      );
  }
}

type Props = {
  classe: ClasseEmblema;
  cor: string;
  tamanho?: number;
  brilho?: boolean;
  titulo?: string;
  className?: string; // para mudar o tamanho por tela (ex.: "h-10 w-10 sm:h-13 sm:w-13")
};

export function Emblema({ classe, cor, tamanho = 48, brilho, titulo, className = "" }: Props) {
  const traco = TRACO[classe];
  return (
    <svg
      viewBox="0 0 64 64"
      width={tamanho}
      height={tamanho}
      role={titulo ? "img" : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
      className={`shrink-0 transition-[filter] duration-300 ${className}`}
      style={{ filter: `drop-shadow(0 0 ${brilho ? 12 : 5}px ${cor})` }}
    >
      <polygon points="32,2 62,32 32,62 2,32" fill="#0b1026" stroke={cor} strokeWidth="2.5" />
      <polygon points="32,8 56,32 32,56 8,32" fill="none" stroke={cor} strokeWidth="0.8" opacity="0.55" />
      <g fill="none" stroke={traco} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <Simbolo classe={classe} traco={traco} />
      </g>
    </svg>
  );
}
