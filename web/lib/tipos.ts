// Tipos que espelham o JSON enviado pelo servidor (presidente/sessao.py).

export type CartaT = {
  id: string; // ex.: "7-♣", "16-1" (coringa)
  valor: number; // 3..14 = 3..A, 15 = 2, 16 = coringa
  nome: string; // "7", "Q", "A", "2", "JK"
  naipe: string;
  coringa: boolean;
};

export type JogadorT = {
  nome: string;
  cartas: number;
  pontos: number;
  titulo: string | null;
  ativo: boolean;
  passou: boolean;
};

export type Fase = "devolucao" | "jogando" | "fim_rodada";

export type EstadoT = {
  fase: Fase;
  rodada: number;
  nivel: Nivel;
  jogadores: JogadorT[];
  mao: CartaT[];
  mesa: { jogador: number; cartas: CartaT[] } | null;
  revolucao: boolean;
  vez: number | null;
  pode_passar: boolean;
  jogadas_validas: string[][];
  devolucao: number | null;
  resultado: { jogador: number; titulo: string }[] | null;
};

export type EventoT = {
  tipo: string;
  jogador: number | null;
  cartas: CartaT[];
  alvo: number | null;
  posicao: number | null;
};

export type Nivel = "facil" | "medio" | "dificil";

export type ConfigPartida = {
  nome: string;
  bots: number;
  nivel: Nivel;
  atraso: number;
  regras: { coringas: boolean; revolucao: boolean; passou_fica_fora: boolean };
};

// "acordando": o servidor gratuito estava dormindo e o app está tentando de novo sozinho.
export type Conexao = "conectando" | "acordando" | "aberta" | "fechada";

export const HUMANO = 0;
