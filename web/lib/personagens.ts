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

/** Personagem na posição i (0 = você, o herói recém-invocado). */
export function personagem(i: number, nomeHumano: string, pontos = 0): Personagem {
  if (i === 0) return { nome: nomeHumano, classe: "Invocado", icone: "🌀", cor: "#fbbf24", nivel: 1 + pontos };
  return PERSONAGENS[(i - 1) % PERSONAGENS.length];
}

/** Títulos do Presidente viram ranks de guilda. */
export const RANKS: Record<string, { rank: string; cor: string }> = {
  Presidente: { rank: "S", cor: "#fbbf24" },
  "Vice-Presidente": { rank: "A", cor: "#f472b6" },
  Neutro: { rank: "B", cor: "#67e8f9" },
  "Vice-Cu": { rank: "E", cor: "#94a3b8" },
  Cu: { rank: "F", cor: "#78716c" },
};
