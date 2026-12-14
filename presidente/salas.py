"""Salas multiplayer: amigos jogando na mesma mesa, com bots nos lugares vazios.

Fluxo de uma sala:
  espera -> o dono configura (lugares, nível dos bots, regras) e clica em começar
  jogo   -> a SessaoMesa conduz as rodadas; o dono pede cada nova rodada

Regras de convivência:
  - Cada jogador tem TEMPO_TURNO segundos por jogada (e para devolver cartas).
    Se o tempo acabar, o servidor joga por ele (passa, ou joga a carta mais fraca).
  - Quem cai da conexão continua com o lugar: enquanto estiver fora, o servidor
    joga por ele na hora. Ao voltar com o mesmo token, retoma o lugar.
  - Se o dono sai, o próximo jogador conectado vira dono.
  - Salas sem ninguém conectado são apagadas depois de TEMPO_LIMPEZA segundos.

Tudo roda no loop do asyncio: as mudanças de estado acontecem sem `await` no
meio, então não precisam de trava. Só a decisão do bot roda numa thread, e o
resultado é descartado se o jogo mudou nesse meio-tempo (contador `versao`).
"""

from __future__ import annotations

import asyncio
import logging
import secrets
import time
from dataclasses import dataclass, field

from fastapi import WebSocket

from .motor import JogadaInvalida
from .regras import Regras
from .sessao import NIVEIS, SessaoMesa

TEMPO_TURNO = 30.0      # segundos por jogada de um humano
ATRASO_BOT = 0.8        # pausa antes de cada jogada de bot (para dar para acompanhar)
ATRASO_AUSENTE = 1.0    # pausa antes de o servidor jogar por quem caiu
ATRASO_BOTS_SOZINHOS = 0.15  # quando nenhuma pessoa ainda está na rodada, os bots jogam rápido
TEMPO_LIMPEZA = 600.0   # sala sem ninguém conectado é apagada depois disso
INTERVALO_GRITO = 1.5   # segundos mínimos entre dois gritos da mesma pessoa
MAX_SALAS = 500

LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ"  # sem I e O, para não confundir com 1 e 0
GRITOS = {
    "toma": "TOMA ESSA!!",
    "passo": "PASSO!",
    "nani": "NANI?!",
    "sugoi": "SUGOI!",
    "kuso": "KUSO…",
    "gg": "GG!",
}
REGRAS_PERMITIDAS = ("coringas", "revolucao", "passou_fica_fora")

log = logging.getLogger("presidente.salas")


@dataclass
class Participante:
    token: str
    nome: str
    ws: WebSocket | None = None
    ultimo_grito: float = 0.0
    # Eventos já enviados a este jogador: (número da rodada, quantidade)
    cursor: tuple[int, int] = (0, 0)

    @property
    def conectado(self) -> bool:
        return self.ws is not None


@dataclass
class Config:
    lugares: int = 4
    nivel: str = "medio"
    regras: dict = field(default_factory=lambda: {"coringas": False, "revolucao": True, "passou_fica_fora": False})


class Sala:
    def __init__(self, codigo: str, gerenciador: "GerenciadorSalas"):
        self.codigo = codigo
        self.gerenciador = gerenciador
        self.participantes: list[Participante] = []  # a ordem é o assento na mesa
        self.dono: str | None = None  # token do dono
        self.config = Config()
        self.sessao: SessaoMesa | None = None
        self.versao = 0  # muda a cada alteração do jogo; tarefas antigas se cancelam por ela
        self.prazo: float | None = None  # até quando o jogador da vez pode jogar (time.monotonic)
        self._tarefa: asyncio.Task | None = None
        self._limpeza: asyncio.Task | None = None

    # ---------- consultas ----------

    @property
    def fase(self) -> str:
        return "espera" if self.sessao is None else "jogo"

    def _participante(self, token: str) -> Participante:
        for p in self.participantes:
            if p.token == token:
                return p
        raise JogadaInvalida("Você não está nesta sala.")

    def _assento(self, token: str) -> int:
        return self.participantes.index(self._participante(token))

    def _exigir_dono(self, token: str) -> None:
        if token != self.dono:
            raise JogadaInvalida("Só o dono da sala pode fazer isso.")

    # ---------- entrada e saída ----------

    async def entrar(self, ws: WebSocket, nome: str, token: str | None) -> str:
        nome = (nome or "").strip()[:20] or "Herói"
        existente = next((p for p in self.participantes if token and p.token == token), None)
        if existente:  # reconexão
            antigo = existente.ws
            existente.ws = ws
            existente.cursor = (0, 0)  # reenvia os eventos da rodada para refazer o histórico
            if antigo is not None and antigo is not ws:
                try:
                    await antigo.send_json({"tipo": "erro", "mensagem": "Você entrou por outra aba ou aparelho."})
                    await antigo.close(code=4000)
                except Exception:
                    pass
            p = existente
        else:
            if self.sessao is not None:
                raise JogadaInvalida("A partida desta sala já começou.")
            if len(self.participantes) >= 8:
                raise JogadaInvalida("A sala está cheia.")
            p = Participante(token=secrets.token_urlsafe(16), nome=nome, ws=ws)
            self.participantes.append(p)
            self.config.lugares = max(self.config.lugares, len(self.participantes))
        if self.dono is None or not self._participante(self.dono).conectado:
            self.dono = p.token
        self._cancelar_limpeza()
        if self.sessao:
            self.sessao.conectados.add(self.participantes.index(p))
        await ws.send_json({"tipo": "entrou", "codigo": self.codigo, "token": p.token})
        self._agendar()
        await self.transmitir()
        return p.token

    async def desconectar(self, token: str, ws: WebSocket) -> None:
        p = next((p for p in self.participantes if p.token == token), None)
        if p is None or p.ws is not ws:
            return  # já reconectou por outra conexão
        p.ws = None
        if self.sessao is None:
            # Na espera, quem sai libera o lugar.
            self.participantes.remove(p)
        else:
            self.sessao.conectados.discard(self.participantes.index(p))
        self._passar_dono_se_preciso()
        if not any(x.conectado for x in self.participantes):
            self._agendar_limpeza()
        self._agendar()
        await self.transmitir()

    async def sair(self, token: str) -> None:
        p = self._participante(token)
        if p.ws is not None:
            ws = p.ws
            await self.desconectar(token, ws)

    def _passar_dono_se_preciso(self) -> None:
        atual = next((p for p in self.participantes if p.token == self.dono), None)
        if atual is not None and atual.conectado:
            return
        proximo = next((p for p in self.participantes if p.conectado), None)
        self.dono = proximo.token if proximo else (self.participantes[0].token if self.participantes else None)

    # ---------- comandos do dono ----------

    async def configurar(self, token: str, dados: dict) -> None:
        self._exigir_dono(token)
        if self.sessao is not None:
            raise JogadaInvalida("A partida já começou.")
        if "lugares" in dados:
            lugares = int(dados["lugares"])
            if not 3 <= lugares <= 8:
                raise JogadaInvalida("A mesa precisa ter de 3 a 8 lugares.")
            if lugares < len(self.participantes):
                raise JogadaInvalida("Há mais jogadores na sala do que esse número de lugares.")
            self.config.lugares = lugares
        if "nivel" in dados:
            if dados["nivel"] not in NIVEIS:
                raise JogadaInvalida("Nível desconhecido.")
            self.config.nivel = dados["nivel"]
        for chave, valor in (dados.get("regras") or {}).items():
            if chave in REGRAS_PERMITIDAS:
                self.config.regras[chave] = bool(valor)
        await self.transmitir()

    async def iniciar(self, token: str) -> None:
        self._exigir_dono(token)
        if self.sessao is not None:
            raise JogadaInvalida("A partida já começou.")
        lugares = max(3, self.config.lugares, len(self.participantes))
        self.sessao = SessaoMesa(
            [p.nome for p in self.participantes], lugares, self.config.nivel, Regras(**self.config.regras)
        )
        self.sessao.conectados = {i for i, p in enumerate(self.participantes) if p.conectado}
        self.sessao.iniciar_rodada()
        self._mudou()

    async def proxima_rodada(self, token: str) -> None:
        self._exigir_dono(token)
        if self.sessao is None:
            raise JogadaInvalida("A partida ainda não começou.")
        self.sessao.iniciar_rodada()
        self._mudou()

    # ---------- jogadas ----------

    async def jogar(self, token: str, ids: list[str]) -> None:
        self._sessao().jogar_de(self._assento(token), ids)
        self._mudou()

    async def passar(self, token: str) -> None:
        self._sessao().passar_de(self._assento(token))
        self._mudou()

    async def devolver(self, token: str, ids: list[str]) -> None:
        self._sessao().devolver_de(self._assento(token), ids)
        self._mudou()

    async def gritar(self, token: str, grito: str) -> None:
        p = self._participante(token)
        if grito not in GRITOS:
            raise JogadaInvalida("Grito desconhecido.")
        agora = time.monotonic()
        if agora - p.ultimo_grito < INTERVALO_GRITO:
            return  # ignora em silêncio quem aperta sem parar
        p.ultimo_grito = agora
        assento = self.participantes.index(p)
        for i, outro in enumerate(self.participantes):
            if outro.ws is None:
                continue
            visto = (assento - i) % (self.sessao.n if self.sessao else max(len(self.participantes), 1))
            await self._enviar(outro, {"tipo": "grito", "assento": visto, "texto": GRITOS[grito]})

    def _sessao(self) -> SessaoMesa:
        if self.sessao is None:
            raise JogadaInvalida("A partida ainda não começou.")
        return self.sessao

    # ---------- o relógio da mesa ----------

    def _mudou(self) -> None:
        """Toda alteração do jogo passa por aqui: reagenda o relógio e avisa todo mundo."""
        self.versao += 1
        self._agendar()
        asyncio.get_running_loop().create_task(self.transmitir())

    def _agendar(self) -> None:
        """Decide o que acontece sozinho a seguir (jogada de bot, de ausente ou fim do tempo)."""
        if self._tarefa is not None:
            self._tarefa.cancel()
            self._tarefa = None
        self.prazo = None
        s = self.sessao
        if s is None:
            return
        versao = self.versao

        if s.fase == "devolucao":
            if any(j not in s.conectados for j in s.devolucoes):
                # Quem caiu devolve na hora (as cartas mais fracas); depois o relógio volta para os outros.
                self._tarefa = self._depois(ATRASO_AUSENTE, versao, self._devolver_por_ausentes)
            else:
                self.prazo = time.monotonic() + TEMPO_TURNO
                self._tarefa = self._depois(TEMPO_TURNO, versao, self._devolver_por_todos)
        elif s.fase == "jogando" and s.vez is not None:
            if s.vez_do_bot():
                pessoas_na_rodada = s.rodada is not None and any(j in s.rodada.ativos for j in s.conectados)
                atraso = ATRASO_BOT if pessoas_na_rodada else min(ATRASO_BOT, ATRASO_BOTS_SOZINHOS)
                self._tarefa = self._depois(atraso, versao, self._jogada_do_bot)
            elif s.vez not in s.conectados:
                self._tarefa = self._depois(ATRASO_AUSENTE, versao, self._jogada_automatica)
            else:
                self.prazo = time.monotonic() + TEMPO_TURNO
                self._tarefa = self._depois(TEMPO_TURNO, versao, self._jogada_automatica)

    def _depois(self, segundos: float, versao: int, acao) -> asyncio.Task:
        async def rodar():
            await asyncio.sleep(segundos)
            if self.versao == versao:
                try:
                    await acao(versao)
                except Exception:
                    log.exception("Erro numa jogada automática da sala %s", self.codigo)
        return asyncio.get_running_loop().create_task(rodar())

    async def _jogada_do_bot(self, versao: int) -> None:
        s = self._sessao()
        j, escolha = await asyncio.to_thread(s.decidir_bot)
        if self.versao != versao:
            return  # o jogo mudou enquanto o bot pensava
        s.aplicar(j, escolha)
        self._mudou()

    async def _jogada_automatica(self, versao: int) -> None:
        s = self._sessao()
        j = s.vez
        if j is None:
            return
        s.aplicar(j, s.jogada_automatica(j))
        self._mudou()

    async def _devolver_por_ausentes(self, versao: int) -> None:
        s = self._sessao()
        for j in [j for j in s.devolucoes if j not in s.conectados]:
            s.devolucao_automatica(j)
        self._mudou()

    async def _devolver_por_todos(self, versao: int) -> None:
        s = self._sessao()
        for j in list(s.devolucoes):
            s.devolucao_automatica(j)
        self._mudou()

    # ---------- envio ----------

    def _pacote_para(self, p: Participante) -> dict:
        assento = self.participantes.index(p)
        pacote: dict = {
            "tipo": "sala",
            "sala": {
                "codigo": self.codigo,
                "fase": self.fase,
                "voce_dono": p.token == self.dono,
                "config": {"lugares": self.config.lugares, "nivel": self.config.nivel, "regras": dict(self.config.regras)},
                "participantes": [
                    {"nome": x.nome, "conectado": x.conectado, "dono": x.token == self.dono, "voce": x is p}
                    for x in self.participantes
                ],
            },
            "estado": None,
            "eventos": [],
            "prazo_ms": None,
        }
        s = self.sessao
        if s is not None:
            pacote["estado"] = s.estado_para(assento)
            todos = s.eventos()
            rodada, enviados = p.cursor
            if rodada != s.numero_da_rodada:
                enviados = 0
            pacote["eventos"] = [s.evento_json(e, assento) for e in todos[enviados:]]
            p.cursor = (s.numero_da_rodada, len(todos))
            if self.prazo is not None:
                pacote["prazo_ms"] = max(0, int((self.prazo - time.monotonic()) * 1000))
        return pacote

    async def transmitir(self) -> None:
        for p in list(self.participantes):
            if p.ws is not None:
                await self._enviar(p, self._pacote_para(p))

    async def _enviar(self, p: Participante, mensagem: dict) -> None:
        ws = p.ws
        if ws is None:
            return
        try:
            await ws.send_json(mensagem)
        except Exception:
            pass  # a conexão caiu; o desconectar() cuida do resto

    # ---------- limpeza ----------

    def _agendar_limpeza(self) -> None:
        self._cancelar_limpeza()

        async def limpar():
            await asyncio.sleep(TEMPO_LIMPEZA)
            if not any(p.conectado for p in self.participantes):
                self.encerrar()

        self._limpeza = asyncio.get_running_loop().create_task(limpar())

    def _cancelar_limpeza(self) -> None:
        if self._limpeza is not None:
            self._limpeza.cancel()
            self._limpeza = None

    def encerrar(self) -> None:
        if self._tarefa is not None:
            self._tarefa.cancel()
        self._cancelar_limpeza()
        self.gerenciador.salas.pop(self.codigo, None)


class GerenciadorSalas:
    """Guarda as salas abertas (em memória: se o servidor reiniciar, as salas somem)."""

    def __init__(self):
        self.salas: dict[str, Sala] = {}

    def criar(self) -> Sala:
        if len(self.salas) >= MAX_SALAS:
            raise JogadaInvalida("O servidor está cheio. Tente de novo em alguns minutos.")
        while True:
            codigo = "".join(secrets.choice(LETRAS) for _ in range(4))
            if codigo not in self.salas:
                break
        sala = Sala(codigo, self)
        self.salas[codigo] = sala
        return sala

    def obter(self, codigo: str) -> Sala:
        sala = self.salas.get(str(codigo).strip().upper())
        if sala is None:
            raise JogadaInvalida("Sala não encontrada. Confira o código.")
        return sala
