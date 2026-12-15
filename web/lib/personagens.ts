// Os bots viram aventureiros (personagens originais). Só muda a aparência:
// o servidor continua chamando de "Bot 1", "Bot 2"...

import type { ClasseEmblema } from "@/components/Emblema";

export type Personagem = { nome: string; classe: string; emblema: ClasseEmblema; cor: string; nivel: number };

export const PERSONAGENS: Personagem[] = [
  { nome: "Kaito", classe: "Espadachim", emblema: "espadachim", cor: "#ef4444", nivel: 37 },
  { nome: "Lyra", classe: "Maga", emblema: "maga", cor: "#a855f7", nivel: 41 },
  { nome: "Ren", classe: "Arqueiro", emblema: "arqueiro", cor: "#22c55e", nivel: 29 },
  { nome: "Mio", classe: "Ladina", emblema: "ladina", cor: "#94a3b8", nivel: 33 },
  { nome: "Garo", classe: "Paladino", emblema: "paladino", cor: "#f59e0b", nivel: 45 },
  { nome: "Yuki", classe: "Clériga", emblema: "cleriga", cor: "#38bdf8", nivel: 26 },
  { nome: "Draco", classe: "Domador", emblema: "domador", cor: "#10b981", nivel: 50 },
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
    return { nome: j.nome, classe: "Invocado", emblema: "invocado", cor, nivel: 1 + j.pontos };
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
