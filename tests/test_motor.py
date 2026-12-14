import random

import pytest

from presidente.bots import BotAleatorio, BotGuloso
from presidente.cartas import TRES_DE_PAUS, carta, cartas, novo_baralho
from presidente.mesa import jogar_rodada
from presidente.motor import JogadaInvalida, Partida, Rodada
from presidente.regras import Regras


def rodada(*maos: str, inicial: int = 0, **regras) -> Rodada:
    return Rodada([cartas(m) for m in maos], inicial, Regras(**regras))


# ---------- baralho ----------

def test_baralho():
    assert len(novo_baralho()) == 52
    assert len(set(novo_baralho(coringas=True))) == 54


# ---------- jogadas ----------

def test_jogada_maior_supera():
    r = rodada("5♣ 9♥", "7♣ K♠", "4♦ 8♦")
    r.jogar(0, cartas("5♣"))
    r.jogar(1, cartas("7♣"))
    assert r.mesa.valor == 7 and r.vez == 2


def test_jogada_menor_ou_igual_nao_supera():
    r = rodada("7♣ 9♥", "7♥ 5♠", "4♦ 8♦")
    r.jogar(0, cartas("7♣"))
    with pytest.raises(JogadaInvalida):
        r.jogar(1, cartas("7♥"))
    with pytest.raises(JogadaInvalida):
        r.jogar(1, cartas("5♠"))


def test_dois_e_a_mais_forte():
    r = rodada("A♣ 9♥", "2♥ 5♠", "4♦ 8♦")
    r.jogar(0, cartas("A♣"))
    r.jogar(1, cartas("2♥"))
    assert r.mesa.valor == 15


def test_quantidade_tem_que_ser_igual():
    r = rodada("5♣ 5♥ 9♥", "7♣ 7♥ 8♠", "4♦ 8♦")
    r.jogar(0, cartas("5♣ 5♥"))
    with pytest.raises(JogadaInvalida, match="2 carta"):
        r.jogar(1, cartas("7♣"))
    r.jogar(1, cartas("7♣ 7♥"))


def test_cartas_de_valores_diferentes():
    r = rodada("5♣ 6♥ 9♥", "7♣", "4♦")
    with pytest.raises(JogadaInvalida, match="mesmo valor"):
        r.jogar(0, cartas("5♣ 6♥"))


def test_carta_que_nao_tem_e_fora_da_vez():
    r = rodada("5♣ 9♥", "7♣ K♠", "4♦ 8♦")
    with pytest.raises(JogadaInvalida, match="não tem"):
        r.jogar(0, cartas("A♠"))
    with pytest.raises(JogadaInvalida, match="vez"):
        r.jogar(1, cartas("7♣"))


def test_nao_pode_passar_abrindo():
    r = rodada("5♣ 9♥", "7♣", "4♦")
    with pytest.raises(JogadaInvalida, match="abrindo"):
        r.passar(0)


def test_jogadas_validas():
    r = rodada("5♣ 9♥", "4♣ 7♣ 7♥ K♠", "4♦ 8♦")
    r.jogar(0, cartas("5♣"))
    validas = {(j[0].valor, len(j)) for j in r.jogadas_validas(1)}
    assert validas == {(7, 1), (13, 1)}


# ---------- mesa limpa ----------

def test_todos_passam_e_ultimo_abre():
    r = rodada("5♣ 9♥", "7♣ K♠", "4♦ 8♦")
    r.jogar(0, cartas("9♥"))
    r.passar(1)
    r.passar(2)
    assert r.mesa is None and r.vez == 0


def test_quem_passou_pode_voltar_se_alguem_cobrir():
    r = rodada("5♣ 9♥ 3♣", "7♣ K♠ 3♦", "6♦ 8♦ 3♥")
    r.jogar(0, cartas("5♣"))
    r.passar(1)
    r.jogar(2, cartas("6♦"))
    assert r.vez == 0
    r.passar(0)
    assert r.vez == 1  # o jogador 1 passou antes, mas a mesa mudou
    r.jogar(1, cartas("K♠"))


def test_passou_fica_fora():
    r = rodada("5♣ 9♥ 3♣", "7♣ K♠ 3♦", "6♦ 8♦ 3♥", passou_fica_fora=True)
    r.jogar(0, cartas("5♣"))
    r.passar(1)
    r.jogar(2, cartas("6♦"))
    r.jogar(0, cartas("9♥"))
    assert r.vez == 2  # o jogador 1 foi pulado
    r.passar(2)
    assert r.mesa is None and r.vez == 0


def test_quem_saiu_e_todos_passam_proximo_abre():
    r = rodada("2♣", "7♣ K♠", "4♦ 8♦")
    r.jogar(0, cartas("2♣"))
    assert r.colocacao == [0]
    r.passar(1)
    r.passar(2)
    assert r.mesa is None and r.vez == 1


# ---------- revolução ----------

def test_revolucao_inverte_a_ordem():
    r = rodada("8♣ 8♦ 8♥ 8♠ K♥", "3♣ 2♠ 9♦", "4♦ A♦ 5♣")
    r.jogar(0, cartas("8♣ 8♦ 8♥ 8♠"))
    assert r.revolucao
    r.passar(1)
    r.passar(2)
    r.jogar(0, cartas("K♥"))
    with pytest.raises(JogadaInvalida):
        r.jogar(1, cartas("2♠"))  # o 2 virou fraco
    r.jogar(1, cartas("3♣"))     # o 3 virou o mais forte


def test_contra_revolucao():
    r = rodada("8♣ 8♦ 8♥ 8♠ K♥", "5♣ 5♦ 5♥ 5♠ 9♦", "4♦ A♦")
    r.jogar(0, cartas("8♣ 8♦ 8♥ 8♠"))
    r.jogar(1, cartas("5♣ 5♦ 5♥ 5♠"))  # 5 < 8 vale durante a revolução
    assert not r.revolucao


def test_sem_revolucao():
    r = rodada("8♣ 8♦ 8♥ 8♠ K♥", "3♣", "4♦", revolucao=False)
    r.jogar(0, cartas("8♣ 8♦ 8♥ 8♠"))
    assert not r.revolucao


# ---------- fim de rodada ----------

def test_fim_de_rodada():
    r = rodada("2♣", "K♠", "4♦")
    r.jogar(0, cartas("2♣"))
    r.passar(1)
    r.passar(2)
    r.jogar(1, cartas("K♠"))
    assert r.terminada and r.colocacao == [0, 1, 2]


# ---------- partida, títulos e trocas ----------

def test_primeira_rodada_comeca_com_tres_de_paus():
    p = Partida(4, seed=1)
    p.preparar_rodada()
    r = p.iniciar_rodada()
    assert TRES_DE_PAUS in r.maos[r.vez]


def test_trocas_entre_rodadas():
    p = Partida(4, seed=7)
    bots = [BotGuloso(f"B{i}", random.Random(i)) for i in range(4)]
    jogar_rodada(p, bots)
    presidente, vice, vice_cu, cu = p.colocacao_anterior
    assert p.titulo(presidente) == "Presidente" and p.titulo(cu) == "Cu"

    pendentes = p.preparar_rodada()
    forcadas = [e for e in p.eventos_troca if e.tipo == "troca_forcada"]
    entrega_cu = next(e for e in forcadas if e.jogador == cu)
    assert entrega_cu.alvo == presidente and len(entrega_cu.cartas) == 2
    assert all(c in p.maos[presidente] for c in entrega_cu.cartas)
    assert {(t.de, t.para, t.quantidade) for t in pendentes} == {(presidente, cu, 2), (vice, vice_cu, 1)}

    devolvidas = p.maos[presidente][:2]
    p.devolver(presidente, devolvidas)
    with pytest.raises(JogadaInvalida):
        p.iniciar_rodada()  # o vice ainda não devolveu
    p.devolver(vice, p.maos[vice][:1])
    r = p.iniciar_rodada()
    assert r.vez == cu  # o Cu começa
    assert all(c in r.maos[cu] for c in devolvidas)


def test_cu_entrega_as_melhores():
    p = Partida(3, seed=3)
    p.colocacao_anterior = [0, 1, 2]
    p.preparar_rodada()
    entrega = p.eventos_troca[0]
    restantes = [c.valor for c in p.maos[2]]
    assert min(c.valor for c in entrega.cartas) >= max(restantes)


# ---------- simulações ----------

@pytest.mark.parametrize("n", [3, 4, 5, 7])
@pytest.mark.parametrize("coringas", [False, True])
@pytest.mark.parametrize("fora", [False, True])
def test_simulacao_entre_bots_termina(n, coringas, fora):
    rng = random.Random(n * 10 + coringas + 2 * fora)
    regras = Regras(coringas=coringas, passou_fica_fora=fora)
    p = Partida(n, regras, seed=rng.random())
    jogadores = [
        (BotGuloso if i % 2 else BotAleatorio)(f"B{i}", random.Random(rng.random())) for i in range(n)
    ]
    for _ in range(15):
        colocacao = jogar_rodada(p, jogadores)
        assert sorted(colocacao) == list(range(n))
        # Todos zeram a mão, menos o último (o Cu fica com o que sobrou).
        assert all(not p.rodada.maos[j] for j in colocacao[:-1])
        jogadas = sum(len(e.cartas) for e in p.rodada.eventos if e.tipo == "jogou")
        assert jogadas + len(p.rodada.maos[colocacao[-1]]) == (54 if coringas else 52)


def test_bot_medio_vence_aleatorios():
    rng = random.Random(42)
    p = Partida(4, seed=42)
    jogadores = [BotGuloso("Médio", random.Random(1))] + [BotAleatorio(f"A{i}", random.Random(i + 10)) for i in range(3)]
    posicoes = []
    for _ in range(300):
        colocacao = jogar_rodada(p, jogadores)
        posicoes.append(colocacao.index(0))
    media = sum(posicoes) / len(posicoes)
    assert media < 1.2  # ao acaso seria 1.5


# ---------- bot Difícil ----------

def test_bot_dificil_joga_rodadas_completas():
    from presidente.bot_dificil import BotDificil

    p = Partida(4, Regras(coringas=True), seed=9)
    jogadores = [BotDificil("D", random.Random(1), amostras=5)] + [
        BotGuloso(f"M{i}", random.Random(i)) for i in range(3)
    ]
    for _ in range(5):
        assert sorted(jogar_rodada(p, jogadores)) == [0, 1, 2, 3]


def test_bot_dificil_so_usa_informacao_publica():
    from presidente.bot_dificil import BotDificil

    r = rodada("5♣ 9♥ K♦", "7♣ K♠", "4♦ 8♦")
    r.jogar(0, cartas("5♣"))
    v = r.visao(1)
    escondidas = BotDificil._cartas_escondidas(v)
    assert set(escondidas).isdisjoint(set(v.mao) | set(v.descartes))
    assert len(escondidas) == 52 - len(v.mao) - len(v.descartes)


def test_bot_dificil_respeita_o_tempo_limite():
    import time

    from presidente.bot_dificil import BotDificil

    p = Partida(4, seed=21)
    p.preparar_rodada()
    r = p.iniciar_rodada()
    bot = BotDificil("D", random.Random(3), amostras=100_000, tempo_limite=0.05, amostras_minimas=2)
    inicio = time.perf_counter()
    jogada = bot.escolher_jogada(r.visao(r.vez))
    duracao = time.perf_counter() - inicio
    assert jogada in r.jogadas_validas(r.vez)
    assert duracao < 1.0  # 0,05 s de prazo + a última simulação (folga larga para máquinas lentas)
    assert 2 <= bot.ultimas_amostras < 100_000


def test_bot_dificil_sem_tempo_limite_usa_todas_as_amostras():
    from presidente.bot_dificil import BotDificil

    p = Partida(4, seed=21)
    p.preparar_rodada()
    r = p.iniciar_rodada()
    bot = BotDificil("D", random.Random(3), amostras=7, tempo_limite=None)
    bot.escolher_jogada(r.visao(r.vez))
    assert bot.ultimas_amostras == 7
