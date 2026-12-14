"""Motor do jogo: regras puras, sem entrada/saída.

Nada aqui sabe se quem joga é humano, bot ou alguém pela internet.
Isso é o que vai permitir trocar bots por jogadores reais no multiplayer.
"""

from __future__ import annotations

import random
from dataclasses import dataclass

from .cartas import TRES_DE_PAUS, VALOR_CORINGA, Carta, chave, novo_baralho, ordenar
from .regras import Regras


class JogadaInvalida(Exception):
    """Jogada que as regras não permitem. A mensagem pode ser mostrada ao jogador."""


@dataclass(frozen=True)
class Jogada:
    jogador: int
    cartas: tuple[Carta, ...]

    @property
    def valor(self) -> int:
        return self.cartas[0].valor

    @property
    def quantidade(self) -> int:
        return len(self.cartas)


@dataclass(frozen=True)
class Evento:
    # inicio, jogou, passou, mesa_limpa, saiu, revolucao, contra_revolucao,
    # fim_rodada, troca_forcada, troca_devolucao
    tipo: str
    jogador: int | None = None
    cartas: tuple[Carta, ...] = ()
    alvo: int | None = None
    posicao: int | None = None


def forca(valor: int, revolucao: bool) -> int:
    """Quanto maior, mais forte. O coringa é sempre o mais forte."""
    if valor == VALOR_CORINGA:
        return 100
    return -valor if revolucao else valor


def agrupar(cartas) -> dict[int, list[Carta]]:
    """Agrupa as cartas por valor, ex.: {7: [7♣, 7♥], 15: [2♠]}."""
    grupos: dict[int, list[Carta]] = {}
    for c in ordenar(cartas):
        grupos.setdefault(c.valor, []).append(c)
    return grupos


@dataclass(frozen=True)
class Visao:
    """O que um jogador pode ver. Nunca contém as mãos dos outros."""

    jogador: int
    mao: tuple[Carta, ...]
    mesa: Jogada | None
    revolucao: bool
    qtd_cartas: tuple[int, ...]
    ativos: frozenset[int]
    colocacao: tuple[int, ...]
    vez: int
    pode_passar: bool
    jogadas_validas: tuple[tuple[Carta, ...], ...]
    regras: Regras
    passaram: frozenset[int]
    descartes: tuple[Carta, ...]


class Rodada:
    """Uma rodada: do início até sobrar só um jogador com cartas."""

    def __init__(self, maos: list[list[Carta]], inicial: int, regras: Regras | None = None):
        self.regras = regras or Regras()
        self.maos = [ordenar(m) for m in maos]
        self.n = len(maos)
        self.vez = inicial
        self.mesa: Jogada | None = None
        self.revolucao = False
        self.ativos = {i for i in range(self.n) if self.maos[i]}
        self.colocacao: list[int] = []
        self.passaram: set[int] = set()
        self.eventos: list[Evento] = [Evento("inicio", inicial)]
        self.terminada = False
        # cartas já jogadas nesta rodada (informação pública)
        self.descartes: list[Carta] = []

    @classmethod
    def de_estado(cls, maos: list[list[Carta]], visao: "Visao") -> "Rodada":
        """Monta uma rodada a partir do que um jogador vê, com mãos imaginadas para os outros.

        Usado pelo bot Difícil para simular jogadas sem acessar a rodada real.
        """
        r = cls(maos, visao.vez, visao.regras)
        r.mesa = visao.mesa
        r.revolucao = visao.revolucao
        r.ativos = set(visao.ativos)
        r.colocacao = list(visao.colocacao)
        r.passaram = set(visao.passaram)
        r.descartes = list(visao.descartes)
        return r

    # ---------- consultas ----------

    def pode_passar(self, j: int) -> bool:
        return not self.terminada and j == self.vez and self.mesa is not None

    def _supera(self, cartas: tuple[Carta, ...]) -> bool:
        if self.mesa is None:
            return True
        return (
            len(cartas) == self.mesa.quantidade
            and forca(cartas[0].valor, self.revolucao) > forca(self.mesa.valor, self.revolucao)
        )

    def jogadas_validas(self, j: int) -> list[tuple[Carta, ...]]:
        """Uma opção por (valor, quantidade). Os naipes não importam para a regra."""
        if self.terminada or j != self.vez:
            return []
        opcoes = []
        for grupo in agrupar(self.maos[j]).values():
            for k in range(1, len(grupo) + 1):
                jogada = tuple(grupo[:k])
                if self._supera(jogada):
                    opcoes.append(jogada)
        return opcoes

    def visao(self, j: int) -> Visao:
        return Visao(
            jogador=j,
            mao=tuple(self.maos[j]),
            mesa=self.mesa,
            revolucao=self.revolucao,
            qtd_cartas=tuple(len(m) for m in self.maos),
            ativos=frozenset(self.ativos),
            colocacao=tuple(self.colocacao),
            vez=self.vez,
            pode_passar=self.pode_passar(j),
            jogadas_validas=tuple(self.jogadas_validas(j)),
            regras=self.regras,
            passaram=frozenset(self.passaram),
            descartes=tuple(self.descartes),
        )

    # ---------- ações ----------

    def _checar_vez(self, j: int) -> None:
        if self.terminada:
            raise JogadaInvalida("A rodada já terminou.")
        if j != self.vez:
            raise JogadaInvalida("Não é a sua vez.")

    def jogar(self, j: int, cartas) -> None:
        self._checar_vez(j)
        cartas = tuple(cartas)
        mao = self.maos[j]
        if not cartas:
            raise JogadaInvalida("Escolha pelo menos uma carta.")
        if len(set(cartas)) != len(cartas):
            raise JogadaInvalida("Você escolheu a mesma carta duas vezes.")
        if any(c not in mao for c in cartas):
            raise JogadaInvalida("Você não tem essas cartas.")
        if len({c.valor for c in cartas}) != 1:
            raise JogadaInvalida(
                "Todas as cartas da jogada precisam ter o mesmo valor.")
        if self.mesa is not None:
            if len(cartas) != self.mesa.quantidade:
                raise JogadaInvalida(
                    f"Você precisa jogar {self.mesa.quantidade} carta(s).")
            if not self._supera(cartas):
                ordem = "menor" if self.revolucao else "maior"
                raise JogadaInvalida(
                    f"Essa jogada não supera a mesa (precisa ser {ordem}).")

        for c in cartas:
            mao.remove(c)
        cartas = tuple(sorted(cartas, key=chave))
        self.mesa = Jogada(j, cartas)
        self.descartes.extend(cartas)
        self.eventos.append(Evento("jogou", j, cartas))
        if not self.regras.passou_fica_fora:
            self.passaram.clear()

        if len(cartas) == 4 and self.regras.revolucao and not cartas[0].e_coringa:
            if not self.revolucao:
                self.revolucao = True
                self.eventos.append(Evento("revolucao", j))
            elif self.regras.contra_revolucao:
                self.revolucao = False
                self.eventos.append(Evento("contra_revolucao", j))

        if not mao:
            self.ativos.discard(j)
            self.colocacao.append(j)
            self.eventos.append(Evento("saiu", j, posicao=len(self.colocacao)))
            if len(self.ativos) == 1:
                self._finalizar()
                return
        self._avancar()

    def passar(self, j: int) -> None:
        self._checar_vez(j)
        if self.mesa is None:
            raise JogadaInvalida("Você está abrindo a mesa, não pode passar.")
        self.passaram.add(j)
        self.eventos.append(Evento("passou", j))
        self._avancar()

    # ---------- internos ----------

    def _proximo(self, de: int) -> int:
        for passo in range(1, self.n + 1):
            i = (de + passo) % self.n
            if i in self.ativos and i not in self.passaram:
                return i
        # não deveria acontecer
        raise RuntimeError("Nenhum jogador disponível")

    def _avancar(self) -> None:
        assert self.mesa is not None
        ultimo = self.mesa.jogador
        if (self.ativos - {ultimo}) <= self.passaram:
            # Todo mundo passou: limpa a mesa e quem jogou por último recomeça
            # (ou o próximo, se ele já saiu da rodada).
            self.mesa = None
            self.passaram.clear()
            self.vez = ultimo if ultimo in self.ativos else self._proximo(
                ultimo)
            self.eventos.append(Evento("mesa_limpa", self.vez))
            return
        self.vez = self._proximo(self.vez)

    def _finalizar(self) -> None:
        ultimo = self.ativos.pop()
        self.colocacao.append(ultimo)
        self.terminada = True
        self.mesa = None
        self.eventos.append(Evento("fim_rodada", ultimo,
                            posicao=len(self.colocacao)))


def titulos(n: int) -> list[str]:
    """Título por colocação (índice 0 = primeiro a sair)."""
    if n <= 3:
        meio = ["Neutro"] * (n - 2)
        return ["Presidente", *meio, "Cu"]
    meio = ["Neutro"] * (n - 4)
    return ["Presidente", "Vice-Presidente", *meio, "Vice-Cu", "Cu"]


@dataclass(frozen=True)
class TrocaPendente:
    de: int        # quem escolhe e devolve as cartas (Presidente ou Vice)
    para: int      # quem recebe (Cu ou Vice-Cu)
    quantidade: int


class Partida:
    """Várias rodadas seguidas, com títulos, trocas de cartas e placar."""

    def __init__(self, n_jogadores: int, regras: Regras | None = None, seed: int | None = None):
        if not 3 <= n_jogadores <= 8:
            raise ValueError("O Presidente é jogado com 3 a 8 jogadores.")
        self.n = n_jogadores
        self.regras = regras or Regras()
        self.rng = random.Random(seed)
        self.colocacao_anterior: list[int] | None = None
        self.pontos = [0] * n_jogadores
        self.numero_rodada = 0
        self.maos: list[list[Carta]] = []
        self.trocas_pendentes: list[TrocaPendente] = []
        self.eventos_troca: list[Evento] = []
        self.rodada: Rodada | None = None

    def titulo(self, j: int) -> str | None:
        if self.colocacao_anterior is None:
            return None
        return titulos(self.n)[self.colocacao_anterior.index(j)]

    def _pares_troca(self) -> list[tuple[int, int, int]]:
        """(alto, baixo, quantidade) com base na rodada anterior."""
        c = self.colocacao_anterior
        if c is None:
            return []
        pares = []
        if self.regras.cartas_troca_presidente > 0:
            pares.append((c[0], c[-1], self.regras.cartas_troca_presidente))
        if self.n >= 4 and self.regras.cartas_troca_vice > 0:
            pares.append((c[1], c[-2], self.regras.cartas_troca_vice))
        return pares

    def preparar_rodada(self) -> list[TrocaPendente]:
        """Embaralha, distribui e faz as entregas obrigatórias.

        Devolve as trocas que ainda dependem de escolha (o Presidente e o Vice
        escolhem quais cartas devolver). Chame devolver() para cada uma e,
        depois, iniciar_rodada().
        """
        baralho = novo_baralho(self.regras.coringas)
        self.rng.shuffle(baralho)
        self.maos = [baralho[i:: self.n] for i in range(self.n)]
        self.trocas_pendentes = []
        self.eventos_troca = []
        for alto, baixo, k in self._pares_troca():
            melhores = sorted(self.maos[baixo], key=lambda c: (
                forca(c.valor, False), chave(c)))[-k:]
            for c in melhores:
                self.maos[baixo].remove(c)
                self.maos[alto].append(c)
            self.eventos_troca.append(
                Evento("troca_forcada", baixo, tuple(ordenar(melhores)), alvo=alto))
            self.trocas_pendentes.append(TrocaPendente(alto, baixo, k))
        return list(self.trocas_pendentes)

    def devolver(self, de: int, cartas) -> None:
        cartas = list(cartas)
        troca = next((t for t in self.trocas_pendentes if t.de == de), None)
        if troca is None:
            raise JogadaInvalida("Você não tem cartas para devolver.")
        if len(cartas) != troca.quantidade or len(set(cartas)) != len(cartas):
            raise JogadaInvalida(
                f"Escolha exatamente {troca.quantidade} carta(s) diferentes.")
        if any(c not in self.maos[de] for c in cartas):
            raise JogadaInvalida("Você não tem essas cartas.")
        for c in cartas:
            self.maos[de].remove(c)
            self.maos[troca.para].append(c)
        self.trocas_pendentes.remove(troca)
        self.eventos_troca.append(
            Evento("troca_devolucao", de, tuple(ordenar(cartas)), alvo=troca.para))

    def iniciar_rodada(self) -> Rodada:
        if self.trocas_pendentes:
            raise JogadaInvalida("Ainda há cartas para devolver.")
        if self.colocacao_anterior is None:
            inicial = next(i for i, m in enumerate(
                self.maos) if TRES_DE_PAUS in m)
        else:
            inicial = self.colocacao_anterior[-1]  # o Cu começa
        self.rodada = Rodada(self.maos, inicial, self.regras)
        return self.rodada

    def encerrar_rodada(self) -> list[int]:
        assert self.rodada is not None and self.rodada.terminada
        colocacao = self.rodada.colocacao
        for pos, j in enumerate(colocacao):
            self.pontos[j] += self.n - 1 - pos
        self.colocacao_anterior = list(colocacao)
        self.numero_rodada += 1
        return list(colocacao)
