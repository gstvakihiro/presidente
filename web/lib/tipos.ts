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
  humano?: boolean; // é uma pessoa (no multiplayer, pode haver várias)
  personagem?: number | null; // bots: qual personagem (o mesmo para todos na mesa)
  conectado?: boolean; // pessoas: está online agora?
  devolvendo?: boolean; // ainda precisa devolver cartas na troca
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
  quantidade?: number; // nas trocas de que você não participou, as cartas vêm vazias e só a quantidade aparece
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

// ---------- multiplayer ----------

export type ParticipanteT = { nome: string; conectado: boolean; dono: boolean; voce: boolean };

export type SalaT = {
  codigo: string;
  fase: "espera" | "jogo";
  voce_dono: boolean;
  config: { lugares: number; nivel: Nivel; regras: ConfigPartida["regras"] };
  participantes: ParticipanteT[];
};

/** O que a mesa precisa para funcionar, no modo solo ou numa sala. */
export type JogoMesa = {
  estado: EstadoT | null;
  log: EventoT[];
  ultimos: { seq: number; eventos: EventoT[] };
  erro: string | null;
  erroSeq: number;
  limparErro: () => void;
  jogar: (ids: string[]) => void;
  passar: () => void;
  devolver: (ids: string[]) => void;
  proximaRodada: () => void;
  sair: () => void;
};

/** Extras da mesa quando é uma sala com amigos. */
export type ExtrasSala = {
  codigo: string;
  voceDono: boolean;
  prazo: number | null; // até quando (Date.now()) o jogador da vez pode jogar
  gritos: Record<number, { texto: string; id: number; em: number }>; // assento -> último grito (em = Date.now())
  gritar: (grito: string) => void;
};

export const GRITOS: { id: string; texto: string }[] = [
  { id: "toma", texto: "TOMA ESSA!!" },
  { id: "passo", texto: "PASSO!" },
  { id: "nani", texto: "NANI?!" },
  { id: "sugoi", texto: "SUGOI!" },
  { id: "kuso", texto: "KUSO…" },
  { id: "gg", texto: "GG!" },
];
