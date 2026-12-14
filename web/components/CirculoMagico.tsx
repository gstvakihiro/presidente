/** Círculo mágico decorativo que gira atrás das cartas da mesa. */
export function CirculoMagico({ revolucao }: { revolucao: boolean }) {
  const cor = revolucao ? "#f43f5e" : "#67e8f9";
  const runas = "ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ".split("");
  const estrela = Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 3) * k - Math.PI / 2;
    return [100 + 62 * Math.cos(a), 100 + 62 * Math.sin(a)];
  });
  const tri = (inicio: number) =>
    [0, 2, 4].map((k) => estrela[(k + inicio) % 6].map((v) => v.toFixed(1)).join(",")).join(" ");

  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden
      className="pointer-events-none absolute h-[min(100%,420px)] opacity-70"
      style={{ filter: `drop-shadow(0 0 6px ${cor})` }}
    >
      <g className={revolucao ? "animate-girar-reverso" : "animate-girar"} style={{ transformOrigin: "100px 100px" }}>
        <circle cx="100" cy="100" r="96" fill="none" stroke={cor} strokeWidth="1.2" />
        <circle cx="100" cy="100" r="84" fill="none" stroke={cor} strokeWidth="0.6" />
        {runas.map((r, k) => {
          const a = (360 / runas.length) * k;
          return (
            <text
              key={k}
              x="100"
              y="12.5"
              fill={cor}
              fontSize="8"
              textAnchor="middle"
              transform={`rotate(${a} 100 100)`}
            >
              {r}
            </text>
          );
        })}
        <polygon points={tri(0)} fill="none" stroke={cor} strokeWidth="0.9" />
        <polygon points={tri(1)} fill="none" stroke={cor} strokeWidth="0.9" />
        <circle cx="100" cy="100" r="62" fill="none" stroke={cor} strokeWidth="0.6" strokeDasharray="3 2" />
        <circle cx="100" cy="100" r="34" fill="none" stroke={cor} strokeWidth="0.8" />
      </g>
    </svg>
  );
}
