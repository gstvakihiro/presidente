// Os bots viram aventureiros (personagens originais). Só muda a aparência:
// o servidor continua chamando de "Bot 1", "Bot 2"...

export type Personagem = { nome: string; classe: string; icone: string; cor: string; nivel: number };

export const PERSONAGENS: Personagem[] = [
  { nome: "Kaito", classe: "Espadachim", icone: "⚔️", cor: "#ef4444", nivel: 37 },
  { nome: "Lyra", classe: "Maga", icone: "🔮", cor: "#a855f7", nivel: 41 },
  { nome: "Ren", classe: "Arqueiro", icone: "🏹", cor: "#22c55e", nivel: 29 },
  { nome: "Mio", classe: "Ladina", icone: "🗡️", cor: "#64748b", nivel: 33 },
  { nome: "Garo", classe: "Paladino", icone: "🛡️", cor: "#f59e0b", nivel: 45 },
  { nome: "Yuki", classe: "Clériga", icone: "✨", cor: "#38bdf8", nivel: 26 },
  { nome: "Draco", classe: "Domador", icone: "🐉", cor: "#10b981", nivel: 50 },
];

// Cores dos outros heróis invocados (as pessoas de verdade numa sala).
const CORES_HEROIS = ["#f472b6", "#60a5fa", "#34d399", "#fb923c", "#c084fc", "#f87171", "#2dd4bf"];

type InfoJogador = { nome: string; pontos: number; humano?: boolean; personagem?: number | null };

/** Personagem do jogador no assento i (0 = você). Pessoas são heróis invocados; bots, aventureiros. */
export function personagem(jogadores: InfoJogador[], i: number): Personagem {
  const j = jogadores[i];
  const humano = j.humano ?? i === 0;
  if (humano) {
    const cor = i === 0 ? "#fbbf24" : CORES_HEROIS[(i - 1) % CORES_HEROIS.length];
    return { nome: j.nome, classe: "Invocado", icone: "🌀", cor, nivel: 1 + j.pontos };
  }
  const k = j.personagem ?? i - 1;
  return PERSONAGENS[((k % PERSONAGENS.length) + PERSONAGENS.length) % PERSONAGENS.length];
}

/** Títulos do Presidente viram ranks de guilda. */
export const RANKS: Record<string, { rank: string; cor: string }> = {
  Presidente: { rank: "S", cor: "#fbbf24" },
  "Vice-Presidente": { rank: "A", cor: "#f472b6" },
  Neutro: { rank: "B", cor: "#67e8f9" },
  "Vice-Cu": { rank: "E", cor: "#94a3b8" },
  Cu: { rank: "F", cor: "#78716c" },
};
