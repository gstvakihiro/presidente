"""Sessão de jogo para interfaces que funcionam por eventos (web, app, etc.).

No terminal, o controlador (mesa.py) pode ficar parado esperando o input().
Na web não: o servidor recebe uma mensagem, aplica e responde. Estas classes
guardam o estado entre mensagens e dizem quando é a vez de um bot jogar.

- SessaoMesa: uma mesa com 1 ou mais humanos (assentos 0..h-1) e bots no resto.
- SessaoSolo: o caso de 1 humano (assento 0) contra bots, usado no modo solo.

Tudo que vai para o cliente é convertido para dicionários simples (JSON), sempre
do ponto de vista de um jogador: os assentos são "girados" para que ele seja
sempre o 0, e ele nunca recebe as cartas dos outros (nem as das trocas de que
não participou).
"""

from __future__ import annotations

import random

from .bot_dificil import BotDificil
from .bots import BotAleatorio, BotGuloso
from .cartas import NOMES, Carta, ordenar
from .motor import Evento, JogadaInvalida, Partida, Rodada, forca, titulos
from .regras import Regras

NIVEIS = {"facil": BotAleatorio, "medio": BotGuloso, "dificil": BotDificil}
HUMANO = 0


# ---------- conversão para JSON ----------

def carta_id(c: Carta) -> str:
    return f"{c.valor}-{c.naipe}"


def carta_de_id(texto: str) -> Carta:
    try:
        valor, naipe = str(texto).split("-", 1)
        return Carta(int(valor), naipe)
    except ValueError:
        raise JogadaInvalida(f"Carta desconhecida: {texto!r}") from None


def carta_json(c: Carta) -> dict:
    return {"id": carta_id(c), "valor": c.valor, "nome": NOMES[c.valor], "naipe": c.naipe, "coringa": c.e_coringa}


def cartas_json(cartas) -> list[dict]:
    return [carta_json(c) for c in cartas]


# ---------- sessão com vários humanos ----------

class SessaoMesa:
    """Uma mesa com humanos nos assentos 0..h-1 e bots nos demais.

    Fases:
      devolucao  -> algum humano (Presidente/Vice) precisa escolher cartas para devolver
      jogando    -> rodada em andamento
      fim_rodada -> rodada acabou, esperando alguém pedir a próxima
    """

    def __init__(self, nomes_humanos: list[str], lugares: int, nivel: str = "medio",
                 regras: Regras | None = None, seed: int | None = None):
        h = len(nomes_humanos)
        if not 3 <= lugares <= 8:
            raise ValueError("A mesa precisa ter de 3 a 8 lugares.")
        if not 1 <= h <= lugares:
            raise ValueError("Há mais jogadores do que lugares na mesa.")
        if nivel not in NIVEIS:
            raise ValueError(f"Nível desconhecido: {nivel}")
        rng = random.Random(seed)
        self.n = lugares
        self.nivel = nivel
        self.humanos = set(range(h))
        self.partida = Partida(self.n, regras or Regras(), seed=rng.random())
        self.bots = {i: NIVEIS[nivel](f"Bot {i - h + 1}", random.Random(rng.random())) for i in range(h, self.n)}
        self.nomes = list(nomes_humanos) + [self.bots[i].nome for i in range(h, self.n)]
        self.conectados: set[int] = set(self.humanos)  # quem está online (a Sala mantém isso atualizado)
        self.fase = "fim_rodada"
        self.rodada: Rodada | None = None
        self.devolucoes: dict[int, int] = {}  # humano -> quantas cartas ainda precisa devolver
        self.numero_da_rodada = 0  # muda a cada rodada (para quem acompanha os eventos)
        self._eventos: list[Evento] = []

    # ----- fluxo da rodada -----

    def iniciar_rodada(self) -> None:
        if self.fase != "fim_rodada":
            raise JogadaInvalida("A rodada atual ainda não terminou.")
        self._eventos = []
        self.rodada = None
        self.devolucoes = {}
        self.numero_da_rodada += 1
        for troca in self.partida.preparar_rodada():
            if troca.de in self.humanos:
                self.devolucoes[troca.de] = troca.quantidade
            else:
                bot = self.bots[troca.de]
                self.partida.devolver(troca.de, bot.escolher_devolucao(tuple(self.partida.maos[troca.de]), troca.quantidade))
        if self.devolucoes:
            self.fase = "devolucao"
        else:
            self._comecar()

    def _comecar(self) -> None:
        self._eventos.extend(self.partida.eventos_troca)
        self.rodada = self.partida.iniciar_rodada()
        self.fase = "jogando"

    def devolver_de(self, j: int, ids: list[str]) -> None:
        if self.fase != "devolucao" or j not in self.devolucoes:
            raise JogadaInvalida("Não há cartas para você devolver agora.")
        self.partida.devolver(j, [carta_de_id(i) for i in ids])
        del self.devolucoes[j]
        if not self.devolucoes:
            self._comecar()

    def devolucao_automatica(self, j: int) -> None:
        """Quando o tempo acaba (ou o jogador saiu): devolve as cartas mais fracas por ele."""
        qtd = self.devolucoes[j]
        escolha = BotGuloso("auto").escolher_devolucao(tuple(self.partida.maos[j]), qtd)
        self.devolver_de(j, [carta_id(c) for c in escolha])

    @property
    def vez(self) -> int | None:
        if self.fase == "jogando" and self.rodada and not self.rodada.terminada:
            return self.rodada.vez
        return None

    def vez_do_bot(self) -> bool:
        return self.vez is not None and self.vez in self.bots

    def decidir_bot(self) -> tuple[int, tuple[Carta, ...] | None]:
        """Calcula a jogada do bot da vez. Pode demorar (bot Difícil): rode fora do loop principal."""
        assert self.rodada is not None
        j = self.rodada.vez
        return j, self.bots[j].escolher_jogada(self.rodada.visao(j))

    def jogada_automatica(self, j: int) -> tuple[Carta, ...] | None:
        """Quando o tempo de um humano acaba: passa a vez ou, se estiver abrindo, joga a carta mais fraca."""
        assert self.rodada is not None
        visao = self.rodada.visao(j)
        if visao.pode_passar:
            return None
        simples = [jog for jog in visao.jogadas_validas if len(jog) == 1]
        return min(simples or visao.jogadas_validas, key=lambda jog: forca(jog[0].valor, visao.revolucao))

    def aplicar(self, j: int, escolha) -> None:
        if self.fase != "jogando" or self.rodada is None:
            raise JogadaInvalida("Nenhuma rodada em andamento.")
        if escolha is None:
            self.rodada.passar(j)
        else:
            self.rodada.jogar(j, escolha)
        if self.rodada.terminada:
            self.partida.encerrar_rodada()
            self.fase = "fim_rodada"

    def jogar_de(self, j: int, ids: list[str]) -> None:
        self.aplicar(j, [carta_de_id(i) for i in ids])

    def passar_de(self, j: int) -> None:
        self.aplicar(j, None)

    # ----- o que vai para cada cliente -----

    def eventos(self) -> list[Evento]:
        """Todos os eventos da rodada atual (trocas + jogadas), em ordem."""
        return self._eventos + (self.rodada.eventos if self.rodada else [])

    def _girar(self, j: int | None, para: int) -> int | None:
        return None if j is None else (j - para) % self.n

    def evento_json(self, e: Evento, para: int) -> dict:
        troca = e.tipo in ("troca_forcada", "troca_devolucao")
        visivel = not troca or para in (e.jogador, e.alvo)  # trocas são privadas
        return {
            "tipo": e.tipo,
            "jogador": self._girar(e.jogador, para),
            "cartas": cartas_json(e.cartas) if visivel else [],
            "quantidade": len(e.cartas),
            "alvo": self._girar(e.alvo, para),
            "posicao": e.posicao,
        }

    def estado_para(self, para: int) -> dict:
        """O estado do jogo visto pelo jogador `para`, que aparece sempre como o assento 0."""
        r = self.rodada
        if self.fase == "devolucao":
            mao = ordenar(self.partida.maos[para])
        else:
            mao = r.maos[para] if r else []
        visao = r.visao(para) if r and self.fase == "jogando" else None
        nomes_titulos = titulos(self.n)
        anterior = self.partida.colocacao_anterior
        h = len(self.humanos)
        ordem = [(para + k) % self.n for k in range(self.n)]  # assentos reais, a partir de quem vê

        def cartas_de(j: int) -> int:
            if r:
                return len(r.maos[j])
            return len(self.partida.maos[j]) if self.partida.maos else 0

        return {
            "fase": self.fase,
            "rodada": self.partida.numero_rodada + (0 if self.fase == "fim_rodada" else 1),
            "nivel": self.nivel,
            "jogadores": [
                {
                    "nome": self.nomes[j],
                    "cartas": cartas_de(j),
                    "pontos": self.partida.pontos[j],
                    "titulo": self.partida.titulo(j),
                    "ativo": (j in r.ativos) if r else True,
                    "passou": (j in r.passaram) if r else False,
                    "humano": j in self.humanos,
                    "personagem": None if j in self.humanos else j - h,  # bots: sempre o mesmo personagem para todos
                    "conectado": j not in self.humanos or j in self.conectados,
                    "devolvendo": j in self.devolucoes,
                }
                for j in ordem
            ],
            "mao": cartas_json(mao),
            "mesa": (
                {"jogador": self._girar(r.mesa.jogador, para), "cartas": cartas_json(r.mesa.cartas)}
                if r and r.mesa else None
            ),
            "revolucao": bool(r and r.revolucao),
            "vez": self._girar(self.vez, para),
            "pode_passar": bool(visao and visao.pode_passar),
            "jogadas_validas": [[carta_id(c) for c in jog] for jog in visao.jogadas_validas] if visao else [],
            "devolucao": self.devolucoes.get(para),
            "resultado": (
                [{"jogador": self._girar(j, para), "titulo": nomes_titulos[pos]} for pos, j in enumerate(anterior)]
                if self.fase == "fim_rodada" and anterior else None
            ),
        }


# ---------- modo solo ----------

class SessaoSolo(SessaoMesa):
    """1 humano (assento 0) contra bots. Mantém a interface usada pelo modo solo."""

    def __init__(self, n_bots: int = 3, nivel: str = "medio", regras: Regras | None = None,
                 nome: str = "Você", seed: int | None = None):
        if not 2 <= n_bots <= 7:
            raise ValueError("Use de 2 a 7 bots.")
        super().__init__([nome], n_bots + 1, nivel, regras, seed)
        self._enviados = 0
        self._rodada_enviada = 0

    def devolver(self, ids: list[str]) -> None:
        self.devolver_de(HUMANO, ids)

    def jogar(self, ids: list[str]) -> None:
        self.jogar_de(HUMANO, ids)

    def passar(self) -> None:
        self.passar_de(HUMANO)

    def novos_eventos(self) -> list[dict]:
        if self._rodada_enviada != self.numero_da_rodada:
            self._rodada_enviada, self._enviados = self.numero_da_rodada, 0
        todos = self.eventos()
        novos = todos[self._enviados:]
        self._enviados = len(todos)
        return [self.evento_json(e, HUMANO) for e in novos]

    def estado(self) -> dict:
        return self.estado_para(HUMANO)
