"""Variantes de regra. Cada roda joga de um jeito, então tudo aqui é configurável."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Regras:
    # Inclui 2 coringas, que são sempre as cartas mais fortes (só se combinam entre si).
    coringas: bool = False
    # Jogar uma quadra inverte a ordem das cartas até o fim da rodada.
    revolucao: bool = True
    # Outra quadra durante a revolução volta a ordem ao normal.
    contra_revolucao: bool = True
    # Quantas cartas o Cu dá ao Presidente (e o Presidente devolve).
    cartas_troca_presidente: int = 2
    # Quantas cartas o Vice-Cu dá ao Vice-Presidente (só com 4+ jogadores).
    cartas_troca_vice: int = 1
    # Se True, quem passa fica fora até a mesa ser limpa.
    # Se False, quem passou pode jogar de novo se alguém cobrir a mesa.
    passou_fica_fora: bool = False
