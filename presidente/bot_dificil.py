"""Bot Difícil: simulação Monte Carlo.

Na vez dele, o bot:
  1. descobre quais cartas ainda estão escondidas (baralho - sua mão - cartas já jogadas);
  2. sorteia várias distribuições possíveis dessas cartas entre os adversários,
     respeitando quantas cartas cada um tem;
  3. para cada jogada possível, simula o resto da rodada em cada cenário
     (todos jogando como o bot Médio);
  4. escolhe a jogada com a melhor colocação média.

Ele pensa por um tempo limitado (tempo_limite): faz quantas simulações couberem
nesse prazo, com um mínimo para nunca jogar "no chute" e um máximo para não
gastar à toa. Assim a espera é parecida em qualquer máquina, e numa máquina
rápida ele fica mais forte sozinho.

Ele só usa informação pública: nunca olha a mão real de ninguém.
"""

from __future__ import annotations

import random
import time

from .bots import BotGuloso
from .cartas import Carta, novo_baralho
from .motor import Rodada, Visao


class BotDificil:
    def __init__(
        self,
        nome: str,
        rng: random.Random | None = None,
        amostras: int = 120,
        tempo_limite: float | None = 0.4,
        amostras_minimas: int = 30,
    ):
        self.nome = nome
        self.rng = rng or random.Random()
        self.amostras = amostras  # máximo de cenários simulados por jogada
        self.tempo_limite = tempo_limite  # segundos para pensar (None = sempre usa o máximo)
        self.amostras_minimas = amostras_minimas  # mesmo sem tempo, simula pelo menos isso
        self.ultimas_amostras = 0  # quantos cenários coube na última decisão (útil para medir)
        self._politica = BotGuloso("simulação")  # como ele imagina que todos jogam

    # ---------- decisão ----------

    def escolher_jogada(self, v: Visao):
        candidatos: list = list(v.jogadas_validas)
        if v.pode_passar:
            candidatos.append(None)
        if len(candidatos) == 1:
            self.ultimas_amostras = 0
            return candidatos[0]

        escondidas = self._cartas_escondidas(v)
        soma = [0.0] * len(candidatos)
        prazo = None if self.tempo_limite is None else time.perf_counter() + self.tempo_limite
        minimo = min(self.amostras_minimas, self.amostras)
        feitas = 0
        while feitas < self.amostras:
            if prazo is not None and feitas >= minimo and time.perf_counter() >= prazo:
                break
            maos = self._sortear_maos(v, escondidas)
            # O mesmo cenário para todos os candidatos: compara as jogadas de forma justa.
            for i, candidato in enumerate(candidatos):
                soma[i] += self._simular(v, maos, candidato)
            feitas += 1
        self.ultimas_amostras = feitas

        melhor = min(range(len(candidatos)), key=lambda i: soma[i])
        return candidatos[melhor]

    def escolher_devolucao(self, mao, quantidade):
        return self._politica.escolher_devolucao(mao, quantidade)

    def avisar_erro(self, mensagem):
        raise RuntimeError(f"{self.nome} tentou uma jogada inválida: {mensagem}")

    # ---------- simulação ----------

    @staticmethod
    def _cartas_escondidas(v: Visao) -> list[Carta]:
        conhecidas = set(v.mao) | set(v.descartes)
        return [c for c in novo_baralho(v.regras.coringas) if c not in conhecidas]

    def _sortear_maos(self, v: Visao, escondidas: list[Carta]) -> list[list[Carta]]:
        baralho = list(escondidas)
        self.rng.shuffle(baralho)
        maos: list[list[Carta]] = []
        for j, qtd in enumerate(v.qtd_cartas):
            if j == v.jogador:
                maos.append(list(v.mao))
            else:
                maos.append(baralho[:qtd])
                baralho = baralho[qtd:]
        return maos

    def _simular(self, v: Visao, maos: list[list[Carta]], candidato) -> int:
        """Joga o candidato e simula até o bot sair. Devolve a colocação (0 = Presidente)."""
        r = Rodada.de_estado(maos, v)
        eu = v.jogador
        if candidato is None:
            r.passar(eu)
        else:
            r.jogar(eu, candidato)
        while eu in r.ativos and not r.terminada:
            j = r.vez
            escolha = self._politica.escolher_jogada(r.visao(j))
            if escolha is None:
                r.passar(j)
            else:
                r.jogar(j, escolha)
        return r.colocacao.index(eu)
