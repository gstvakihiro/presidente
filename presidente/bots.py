"""Jogadores controlados pelo computador.

Todo jogador (humano, bot ou, no futuro, alguém pela rede) segue a mesma
interface:

    escolher_jogada(visao) -> tupla de cartas, ou None para passar
    escolher_devolucao(mao, quantidade) -> cartas que vai devolver
"""

from __future__ import annotations

import random
from typing import Protocol

from .cartas import VALOR_CORINGA, Carta, chave
from .motor import Visao, agrupar, forca


class Jogador(Protocol):
    nome: str

    def escolher_jogada(self, visao: Visao) -> tuple[Carta, ...] | None: ...

    def escolher_devolucao(
        self, mao: tuple[Carta, ...], quantidade: int) -> list[Carta]: ...

    def avisar_erro(self, mensagem: str) -> None: ...


class BotAleatorio:
    """Fácil: qualquer jogada válida, ao acaso. Bom para testar o motor."""

    def __init__(self, nome: str, rng: random.Random | None = None):
        self.nome = nome
        self.rng = rng or random.Random()

    def escolher_jogada(self, visao: Visao):
        opcoes: list = list(visao.jogadas_validas)
        if visao.pode_passar:
            opcoes.append(None)
        return self.rng.choice(opcoes)

    def escolher_devolucao(self, mao, quantidade):
        return self.rng.sample(list(mao), quantidade)

    def avisar_erro(self, mensagem):
        raise RuntimeError(
            f"{self.nome} tentou uma jogada inválida: {mensagem}")


class BotGuloso:
    """Médio: joga o mais fraco possível, guarda cartas fortes e não quebra pares à toa."""

    def __init__(self, nome: str, rng: random.Random | None = None):
        self.nome = nome
        self.rng = rng or random.Random()

    @staticmethod
    def _e_forte(valor: int, revolucao: bool) -> bool:
        # A carta de topo da ordem atual (2, ou 3 na revolução) e o coringa.
        return valor == VALOR_CORINGA or valor == (3 if revolucao else 15)

    @staticmethod
    def _revolucao_ajuda(mao, quadra_valor: int, revolucao: bool) -> bool:
        resto = [c.valor for c in mao if c.valor not in (
            quadra_valor, VALOR_CORINGA)]
        agora = sum(forca(v, revolucao) for v in resto)
        invertido = sum(forca(v, not revolucao) for v in resto)
        return invertido > agora

    def escolher_jogada(self, visao: Visao):
        grupos = agrupar(visao.mao)
        rev = visao.revolucao

        def f(jogada) -> int:
            return forca(jogada[0].valor, rev)

        if visao.mesa is None:
            # Abrindo a mesa: revolução se ela deixar a mão mais forte.
            if visao.regras.revolucao:
                for valor, g in grupos.items():
                    if len(g) == 4 and valor != VALOR_CORINGA and self._revolucao_ajuda(visao.mao, valor, rev):
                        return tuple(g)
            # Senão, se livra do grupo mais fraco inteiro.
            grupo = min(grupos.values(), key=lambda g: forca(g[0].valor, rev))
            return tuple(grupo)

        opcoes = visao.jogadas_validas
        if not opcoes:
            return None

        k = visao.mesa.quantidade
        sem_quebrar = [o for o in opcoes if len(grupos[o[0].valor]) == k]
        escolha = min(sem_quebrar or opcoes, key=f)

        outros = [visao.qtd_cartas[i]
                  for i in visao.ativos if i != visao.jogador]
        perigo = bool(outros) and min(outros) <= 2  # alguém está quase saindo
        fim_de_mao = len(visao.mao) <= 4

        if not (perigo or fim_de_mao):
            if self._e_forte(escolha[0].valor, rev):
                return None  # guarda a carta forte para depois
            if not sem_quebrar:
                return None  # não quebra um par/trinca cedo demais
        return escolha

    def escolher_devolucao(self, mao, quantidade):
        grupos = agrupar(mao)
        # Devolve as cartas mais fracas, de preferência as que estão sozinhas.
        ordem = sorted(mao, key=lambda c: (
            len(grupos[c.valor]) > 1, forca(c.valor, False), chave(c)))
        return ordem[:quantidade]

    def avisar_erro(self, mensagem):
        raise RuntimeError(
            f"{self.nome} tentou uma jogada inválida: {mensagem}")


NIVEIS = {"facil": BotAleatorio, "medio": BotGuloso}
