"""Presidente no terminal: você contra o computador.

Uso:  python -m presidente [--bots 3] [--nivel medio] [--rodadas 5] [--coringas]
"""

from __future__ import annotations

import argparse
import random
import sys
import time

from .bot_dificil import BotDificil
from .bots import BotAleatorio, BotGuloso
from .cartas import Carta
from .motor import Evento, Partida, Rodada, Visao, titulos
from .regras import Regras
from .mesa import jogar_rodada

NIVEIS = {"facil": BotAleatorio, "medio": BotGuloso, "dificil": BotDificil}


def fmt(cartas) -> str:
    return " ".join(str(c) for c in cartas)


class JogadorTerminal:
    def __init__(self, nome: str = "Você"):
        self.nome = nome
        self.nomes: list[str] = []

    def _ler(self, prompt: str) -> str:
        try:
            texto = input(prompt).strip().lower()
        except (EOFError, KeyboardInterrupt):
            print("\nAté a próxima!")
            sys.exit(0)
        if texto in ("q", "sair"):
            print("Até a próxima!")
            sys.exit(0)
        return texto

    def _escolher_indices(self, mao, texto: str) -> list[Carta] | None:
        try:
            indices = [int(t) for t in texto.replace(",", " ").split()]
        except ValueError:
            return None
        if not indices or any(not 1 <= i <= len(mao) for i in indices):
            return None
        return [mao[i - 1] for i in indices]

    @staticmethod
    def _mostrar_mao(mao) -> None:
        print("  Sua mão: " +
              "  ".join(f"[{i}] {c}" for i, c in enumerate(mao, 1)))

    def escolher_jogada(self, v: Visao):
        print()
        if v.revolucao:
            print("  ⚡ REVOLUÇÃO ATIVA: o 3 é a mais forte e o 2 a mais fraca.")
        outros = ", ".join(
            f"{self.nomes[i]}: {v.qtd_cartas[i]}" for i in range(len(self.nomes)) if i != v.jogador and i in v.ativos
        )
        print(f"  Cartas na mão dos outros: {outros}")
        if v.mesa is None:
            print("  Mesa: vazia, você abre (jogue qualquer valor, 1 a 4 cartas iguais).")
        else:
            print(
                f"  Mesa: {fmt(v.mesa.cartas)}  (de {self.nomes[v.mesa.jogador]})")
            if not v.jogadas_validas:
                self._mostrar_mao(v.mao)
                print("  Você não tem jogada que supere a mesa. Passando...")
                return None
        self._mostrar_mao(v.mao)
        dica = "números das cartas (ex: 1 2)" + \
            (", 'p' para passar" if v.pode_passar else "")
        while True:
            texto = self._ler(f"  Sua vez — {dica}: ")
            if texto in ("p", "passar"):
                if v.pode_passar:
                    return None
                print("  Você está abrindo a mesa, não pode passar.")
                continue
            escolha = self._escolher_indices(v.mao, texto)
            if escolha is None:
                print(
                    "  Não entendi. Digite os números das cartas separados por espaço.")
                continue
            return tuple(escolha)

    def escolher_devolucao(self, mao, quantidade):
        print(
            f"\n  Você é o Presidente/Vice: escolha {quantidade} carta(s) para devolver.")
        self._mostrar_mao(mao)
        while True:
            escolha = self._escolher_indices(
                mao, self._ler("  Cartas para devolver: "))
            if escolha is not None and len(set(escolha)) == quantidade:
                return escolha
            print(f"  Escolha exatamente {quantidade} carta(s) diferentes.")

    def avisar_erro(self, mensagem: str) -> None:
        print(f"  ✗ {mensagem}")


def descrever(e: Evento, nomes: list[str], humano: int) -> str | None:
    nome = nomes[e.jogador] if e.jogador is not None else ""
    alvo = nomes[e.alvo] if e.alvo is not None else ""
    if e.tipo == "inicio":
        return f"{nome} começa a rodada."
    if e.tipo == "jogou":
        return f"{nome} jogou {fmt(e.cartas)}"
    if e.tipo == "passou":
        return f"{nome} passou."
    if e.tipo == "mesa_limpa":
        return f"— Todos passaram. Mesa limpa, {nome} abre. —"
    if e.tipo == "saiu":
        return f"★ {nome} acabou as cartas! ({e.posicao}º lugar)"
    if e.tipo == "revolucao":
        return "⚡ REVOLUÇÃO! A ordem das cartas inverteu: agora o 3 é a mais forte."
    if e.tipo == "contra_revolucao":
        return "⚡ Contra-revolução! A ordem voltou ao normal."
    if e.tipo == "fim_rodada":
        return f"Fim da rodada. {nome} ficou por último."
    if e.tipo in ("troca_forcada", "troca_devolucao"):
        verbo = "entregou suas melhores cartas" if e.tipo == "troca_forcada" else "devolveu cartas"
        detalhe = f": {fmt(e.cartas)}" if humano in (
            e.jogador, e.alvo) else f" ({len(e.cartas)})"
        return f"{nome} {verbo} para {alvo}{detalhe}"
    return None


def main(argv=None) -> None:
    try:
        # naipes no terminal do Windows
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

    p = argparse.ArgumentParser(
        description="Presidente: você contra o computador.")
    p.add_argument("--bots", type=int, default=3,
                   help="quantidade de bots (2 a 7)")
    p.add_argument("--nivel", choices=NIVEIS.keys(), default="medio")
    p.add_argument("--rodadas", type=int, default=5)
    p.add_argument("--coringas", action="store_true",
                   help="joga com 2 coringas")
    p.add_argument("--sem-revolucao", action="store_true")
    p.add_argument("--passou-fica-fora", action="store_true",
                   help="quem passa só volta quando a mesa limpar")
    p.add_argument("--atraso", type=float, default=0.6,
                   help="segundos entre jogadas dos bots")
    p.add_argument("--seed", type=int)
    a = p.parse_args(argv)

    if not 2 <= a.bots <= 7:
        p.error("use de 2 a 7 bots")

    regras = Regras(coringas=a.coringas, revolucao=not a.sem_revolucao,
                    passou_fica_fora=a.passou_fica_fora)
    n = a.bots + 1
    partida = Partida(n, regras, seed=a.seed)
    rng = random.Random(a.seed)
    humano = JogadorTerminal()
    Bot = NIVEIS[a.nivel]
    jogadores = [
        humano] + [Bot(f"Bot {i}", random.Random(rng.random())) for i in range(1, n)]
    nomes = [j.nome for j in jogadores]
    humano.nomes = nomes

    def ao_evento(e: Evento, rodada: Rodada | None) -> None:
        texto = descrever(e, nomes, 0)
        if texto:
            print(texto)
            if e.jogador not in (None, 0) and e.tipo in ("jogou", "passou"):
                time.sleep(a.atraso)

    print("=== PRESIDENTE ===  (digite 'q' para sair a qualquer momento)")
    for r in range(1, a.rodadas + 1):
        print(f"\n========== RODADA {r} ==========")
        if partida.colocacao_anterior:
            print(
                "Títulos: " + ", ".join(f"{nomes[j]} = {partida.titulo(j)}" for j in partida.colocacao_anterior))
        colocacao = jogar_rodada(partida, jogadores, ao_evento)
        nomes_titulos = titulos(n)
        print("\nResultado:")
        for pos, j in enumerate(colocacao):
            print(f"  {pos + 1}º {nomes[j]:<6} → {nomes_titulos[pos]}")
        print("Placar: " +
              ", ".join(f"{nomes[j]} {partida.pontos[j]}" for j in range(n)))

    vencedor = max(range(n), key=lambda j: partida.pontos[j])
    print(f"\nFim de jogo! Quem fez mais pontos: {nomes[vencedor]}.")


if __name__ == "__main__":
    main()
