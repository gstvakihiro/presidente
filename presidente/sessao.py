"""Sessão de jogo para interfaces que funcionam por eventos (web, app, etc.).

No terminal, o controlador (mesa.py) pode ficar parado esperando o input().
Na web não: o servidor recebe uma mensagem, aplica e responde. Esta classe
guarda o estado entre mensagens e diz quando é a vez de um bot jogar.

Ela também converte tudo para dicionários simples, prontos para virar JSON.
"""

from __future__ import annotations

import random

from .bot_dificil import BotDificil
from .bots import BotAleatorio, BotGuloso
from .cartas import NOMES, Carta, ordenar
from .motor import Evento, JogadaInvalida, Partida, Rodada, titulos
from .regras import Regras

NIVEIS = {"facil": BotAleatorio, "medio": BotGuloso, "dificil": BotDificil}
HUMANO = 0


# ---------- conversão para JSON ----------

def carta_id(c: Carta) -> str:
    return f"{c.valor}-{c.naipe}"


def carta_de_id(texto: str) -> Carta:
    try:
        valor, naipe = texto.split("-", 1)
        return Carta(int(valor), naipe)
    except ValueError:
        raise JogadaInvalida(f"Carta desconhecida: {texto!r}") from None


def carta_json(c: Carta) -> dict:
    return {"id": carta_id(c), "valor": c.valor, "nome": NOMES[c.valor], "naipe": c.naipe, "coringa": c.e_coringa}


def cartas_json(cartas) -> list[dict]:
    return [carta_json(c) for c in cartas]


def evento_json(e: Evento) -> dict:
    return {
        "tipo": e.tipo,
        "jogador": e.jogador,
        "cartas": cartas_json(e.cartas),
        "alvo": e.alvo,
        "posicao": e.posicao,
    }


# ---------- sessão ----------

class SessaoSolo:
    """Uma partida de 1 humano (jogador 0) contra bots.

    Fases:
      devolucao  -> o humano é Presidente/Vice e escolhe cartas para devolver
      jogando    -> rodada em andamento
      fim_rodada -> rodada acabou, esperando o humano pedir a próxima
    """

    def __init__(self, n_bots: int = 3, nivel: str = "medio", regras: Regras | None = None,
                 nome: str = "Você", seed: int | None = None):
        if not 2 <= n_bots <= 7:
            raise ValueError("Use de 2 a 7 bots.")
        if nivel not in NIVEIS:
            raise ValueError(f"Nível desconhecido: {nivel}")
        rng = random.Random(seed)
        self.n = n_bots + 1
        self.nivel = nivel
        self.partida = Partida(self.n, regras or Regras(), seed=rng.random())
        self.bots = {i: NIVEIS[nivel](f"Bot {i}", random.Random(
            rng.random())) for i in range(1, self.n)}
        self.nomes = [nome] + [self.bots[i].nome for i in range(1, self.n)]
        self.fase = "fim_rodada"
        self.rodada: Rodada | None = None
        self.devolucao_pendente = 0
        self._eventos: list[Evento] = []
        self._enviados = 0

    # ----- fluxo da rodada -----

    def iniciar_rodada(self) -> None:
        if self.fase != "fim_rodada":
            raise JogadaInvalida("A rodada atual ainda não terminou.")
        self._eventos, self._enviados = [], 0
        self.rodada = None
        self.devolucao_pendente = 0
        for troca in self.partida.preparar_rodada():
            if troca.de == HUMANO:
                self.devolucao_pendente = troca.quantidade
            else:
                bot = self.bots[troca.de]
                self.partida.devolver(troca.de, bot.escolher_devolucao(
                    tuple(self.partida.maos[troca.de]), troca.quantidade))
        if self.devolucao_pendente:
            self.fase = "devolucao"
        else:
            self._comecar()

    def _comecar(self) -> None:
        self._eventos.extend(self.partida.eventos_troca)
        self.rodada = self.partida.iniciar_rodada()
        self.fase = "jogando"

    def devolver(self, ids: list[str]) -> None:
        if self.fase != "devolucao":
            raise JogadaInvalida("Não há cartas para devolver agora.")
        self.partida.devolver(HUMANO, [carta_de_id(i) for i in ids])
        self.devolucao_pendente = 0
        self._comecar()

    def vez_do_bot(self) -> bool:
        return self.fase == "jogando" and self.rodada is not None and self.rodada.vez != HUMANO

    def decidir_bot(self) -> tuple[int, tuple[Carta, ...] | None]:
        """Calcula a jogada do bot da vez. Pode demorar (bot Difícil): rode fora do loop principal."""
        assert self.rodada is not None
        j = self.rodada.vez
        return j, self.bots[j].escolher_jogada(self.rodada.visao(j))

    def aplicar(self, j: int, escolha) -> None:
        assert self.rodada is not None
        if self.fase != "jogando":
            raise JogadaInvalida("Nenhuma rodada em andamento.")
        if escolha is None:
            self.rodada.passar(j)
        else:
            self.rodada.jogar(j, escolha)
        if self.rodada.terminada:
            self.partida.encerrar_rodada()
            self.fase = "fim_rodada"

    def jogar(self, ids: list[str]) -> None:
        self.aplicar(HUMANO, [carta_de_id(i) for i in ids])

    def passar(self) -> None:
        self.aplicar(HUMANO, None)

    # ----- o que vai para o cliente -----

    def novos_eventos(self) -> list[dict]:
        todos = self._eventos + (self.rodada.eventos if self.rodada else [])
        novos = todos[self._enviados:]
        self._enviados = len(todos)
        return [evento_json(e) for e in novos]

    def estado(self) -> dict:
        r = self.rodada
        if self.fase == "devolucao":
            mao = ordenar(self.partida.maos[HUMANO])
        else:
            mao = r.maos[HUMANO] if r else []
        visao = r.visao(HUMANO) if r else None
        nomes_titulos = titulos(self.n)
        anterior = self.partida.colocacao_anterior

        return {
            "fase": self.fase,
            "rodada": self.partida.numero_rodada + (0 if self.fase == "fim_rodada" else 1),
            "nivel": self.nivel,
            "jogadores": [
                {
                    "nome": self.nomes[j],
                    "cartas": len(r.maos[j]) if r else len(self.partida.maos[j]) if self.partida.maos else 0,
                    "pontos": self.partida.pontos[j],
                    "titulo": self.partida.titulo(j),
                    "ativo": (j in r.ativos) if r else True,
                    "passou": (j in r.passaram) if r else False,
                }
                for j in range(self.n)
            ],
            "mao": cartas_json(mao),
            "mesa": (
                {"jogador": r.mesa.jogador,
                    "cartas": cartas_json(r.mesa.cartas)}
                if r and r.mesa else None
            ),
            "revolucao": bool(r and r.revolucao),
            "vez": r.vez if r and not r.terminada else None,
            "pode_passar": bool(visao and visao.pode_passar),
            "jogadas_validas": [[carta_id(c) for c in j] for j in visao.jogadas_validas] if visao else [],
            "devolucao": self.devolucao_pendente or None,
            "resultado": (
                [{"jogador": j, "titulo": nomes_titulos[pos]}
                    for pos, j in enumerate(anterior)]
                if self.fase == "fim_rodada" and anterior else None
            ),
        }
