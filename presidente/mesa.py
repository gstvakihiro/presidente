"""Controlador: liga o motor aos jogadores (humanos ou bots).

No multiplayer, este é o pedaço que vai virar o servidor de salas:
em vez de chamar escolher_jogada() direto, ele vai esperar mensagens pela rede.
"""

from __future__ import annotations

from typing import Callable, Sequence

from .bots import Jogador
from .motor import Evento, JogadaInvalida, Partida, Rodada

AoEvento = Callable[[Evento, Rodada | None], None]


def jogar_rodada(partida: Partida, jogadores: Sequence[Jogador], ao_evento: AoEvento | None = None) -> list[int]:
    """Joga uma rodada completa e devolve a colocação (índice 0 = Presidente)."""
    emitir = ao_evento or (lambda e, r: None)

    for troca in partida.preparar_rodada():
        jogador = jogadores[troca.de]
        while True:
            escolha = jogador.escolher_devolucao(
                tuple(partida.maos[troca.de]), troca.quantidade)
            try:
                partida.devolver(troca.de, escolha)
                break
            except JogadaInvalida as erro:
                jogador.avisar_erro(str(erro))
    for evento in partida.eventos_troca:
        emitir(evento, None)

    rodada = partida.iniciar_rodada()
    vistos = 0
    while True:
        for evento in rodada.eventos[vistos:]:
            emitir(evento, rodada)
        vistos = len(rodada.eventos)
        if rodada.terminada:
            break

        j = rodada.vez
        escolha = jogadores[j].escolher_jogada(rodada.visao(j))
        try:
            if escolha is None:
                rodada.passar(j)
            else:
                rodada.jogar(j, escolha)
        except JogadaInvalida as erro:
            jogadores[j].avisar_erro(str(erro))

    return partida.encerrar_rodada()
