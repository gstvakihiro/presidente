"""Servidor web do Presidente (FastAPI + WebSocket).

Rodar:  uvicorn presidente.web:app --reload --port 8100

Protocolo (tudo em JSON):
  cliente -> servidor
    {"tipo": "nova_partida", "bots": 3, "nivel": "medio", "nome": "Você",
     "regras": {"coringas": false, "revolucao": true, "passou_fica_fora": false}}
    {"tipo": "jogar", "cartas": ["7-♣", "7-♥"]}
    {"tipo": "passar"}
    {"tipo": "devolver", "cartas": ["3-♦", "4-♠"]}
    {"tipo": "proxima_rodada"}

  servidor -> cliente
    {"tipo": "estado", "estado": {...}, "eventos": [...]}
    {"tipo": "erro", "mensagem": "..."}
"""

from __future__ import annotations

import asyncio
import os

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .motor import JogadaInvalida
from .regras import Regras
from .salas import GerenciadorSalas
from .sessao import HUMANO, SessaoSolo

# Sites autorizados a chamar a API. Em produção, defina a variável de ambiente
# ORIGENS_PERMITIDAS com o endereço do app (vários separados por vírgula).
ORIGENS = os.environ.get("ORIGENS_PERMITIDAS", "http://localhost:3100,http://127.0.0.1:3100").split(",")

app = FastAPI(title="Presidente")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in ORIGENS if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)

REGRAS_PERMITIDAS = {"coringas", "revolucao", "contra_revolucao", "passou_fica_fora"}


@app.get("/api/saude")
def saude() -> dict:
    """Mostra se o servidor está de pé e qual versão do código ele está rodando (no Render)."""
    return {
        "ok": True,
        "repositorio": os.environ.get("RENDER_GIT_REPO_SLUG", "local"),
        "commit": os.environ.get("RENDER_GIT_COMMIT", "local")[:7],
        "multiplayer": True,
    }


ATRASO_BOTS_SOZINHOS = 0.15  # quando só sobraram bots na rodada, eles jogam rápido


@app.websocket("/ws/solo")
async def jogo_solo(ws: WebSocket) -> None:
    await ws.accept()
    sessao: SessaoSolo | None = None
    atraso = 0.8
    tarefa_bots: asyncio.Task | None = None

    async def enviar_estado(s: SessaoSolo) -> None:
        await ws.send_json({"tipo": "estado", "estado": s.estado(), "eventos": s.novos_eventos()})

    async def rodar_bots(s: SessaoSolo) -> None:
        """Joga as vezes dos bots. Roda em paralelo à escuta, para o jogador poder sair a qualquer momento."""
        try:
            while s is sessao and s.vez_do_bot():
                humano_na_rodada = s.rodada is not None and HUMANO in s.rodada.ativos
                await asyncio.sleep(atraso if humano_na_rodada else min(atraso, ATRASO_BOTS_SOZINHOS))
                # O bot Difícil pode levar alguns décimos de segundo: roda numa thread
                # para não travar o servidor.
                j, escolha = await asyncio.to_thread(s.decidir_bot)
                if s is not sessao:
                    return  # o jogador saiu ou começou outra partida enquanto o bot pensava
                s.aplicar(j, escolha)
                await enviar_estado(s)
        except (WebSocketDisconnect, RuntimeError):
            pass  # a conexão fechou no meio do caminho

    def parar_bots() -> None:
        nonlocal tarefa_bots
        if tarefa_bots is not None:
            tarefa_bots.cancel()
            tarefa_bots = None

    try:
        while True:
            msg = await ws.receive_json()
            tipo = msg.get("tipo")
            try:
                if tipo == "nova_partida":
                    parar_bots()
                    regras = {k: bool(v) for k, v in (msg.get("regras") or {}).items() if k in REGRAS_PERMITIDAS}
                    atraso = max(0.0, min(3.0, float(msg.get("atraso", 0.8))))
                    sessao = SessaoSolo(
                        n_bots=int(msg.get("bots", 3)),
                        nivel=str(msg.get("nivel", "medio")),
                        regras=Regras(**regras),
                        nome=str(msg.get("nome") or "Você")[:20],
                    )
                    sessao.iniciar_rodada()
                elif tipo == "sair":
                    parar_bots()
                    sessao = None
                    continue
                elif sessao is None:
                    raise JogadaInvalida("Comece uma partida primeiro.")
                elif tipo == "jogar":
                    sessao.jogar(list(msg.get("cartas", [])))
                elif tipo == "passar":
                    sessao.passar()
                elif tipo == "devolver":
                    sessao.devolver(list(msg.get("cartas", [])))
                elif tipo == "proxima_rodada":
                    sessao.iniciar_rodada()
                else:
                    raise JogadaInvalida(f"Mensagem desconhecida: {tipo!r}")
            except (JogadaInvalida, ValueError) as erro:
                await ws.send_json({"tipo": "erro", "mensagem": str(erro)})
                continue

            await enviar_estado(sessao)
            parar_bots()
            tarefa_bots = asyncio.create_task(rodar_bots(sessao))
    except WebSocketDisconnect:
        pass
    finally:
        parar_bots()


# ---------- multiplayer ----------

salas = GerenciadorSalas()


@app.websocket("/ws/sala")
async def jogo_em_sala(ws: WebSocket) -> None:
    """Protocolo das salas (JSON):

    cliente -> servidor
      {"tipo": "criar", "nome": "Ana"}
      {"tipo": "entrar", "codigo": "KRTZ", "nome": "Bia", "token": "...opcional, para voltar ao lugar..."}
      {"tipo": "configurar", "lugares": 5, "nivel": "medio", "regras": {...}}   (dono, na espera)
      {"tipo": "iniciar"} · {"tipo": "proxima_rodada"}                         (dono)
      {"tipo": "jogar", "cartas": [...]} · {"tipo": "passar"} · {"tipo": "devolver", "cartas": [...]}
      {"tipo": "gritar", "grito": "toma"} · {"tipo": "sair"}

    servidor -> cliente
      {"tipo": "entrou", "codigo": "...", "token": "..."}
      {"tipo": "sala", "sala": {...}, "estado": {...} | null, "eventos": [...], "prazo_ms": 30000 | null}
      {"tipo": "grito", "assento": 2, "texto": "TOMA ESSA!!"}
      {"tipo": "erro", "mensagem": "..."}
    """
    await ws.accept()
    sala = None
    token: str | None = None
    try:
        while True:
            msg = await ws.receive_json()
            tipo = msg.get("tipo")
            try:
                if tipo in ("criar", "entrar"):
                    if sala is not None and token is not None:
                        await sala.desconectar(token, ws)
                    sala = salas.criar() if tipo == "criar" else salas.obter(msg.get("codigo", ""))
                    token = await sala.entrar(ws, str(msg.get("nome") or ""), msg.get("token"))
                elif sala is None or token is None:
                    raise JogadaInvalida("Crie ou entre numa sala primeiro.")
                elif tipo == "configurar":
                    await sala.configurar(token, msg)
                elif tipo == "iniciar":
                    await sala.iniciar(token)
                elif tipo == "proxima_rodada":
                    await sala.proxima_rodada(token)
                elif tipo == "jogar":
                    await sala.jogar(token, list(msg.get("cartas", [])))
                elif tipo == "passar":
                    await sala.passar(token)
                elif tipo == "devolver":
                    await sala.devolver(token, list(msg.get("cartas", [])))
                elif tipo == "gritar":
                    await sala.gritar(token, str(msg.get("grito", "")))
                elif tipo == "sair":
                    await sala.sair(token)
                    sala, token = None, None
                else:
                    raise JogadaInvalida(f"Mensagem desconhecida: {tipo!r}")
            except (JogadaInvalida, ValueError, TypeError) as erro:
                await ws.send_json({"tipo": "erro", "mensagem": str(erro)})
    except WebSocketDisconnect:
        pass
    finally:
        if sala is not None and token is not None:
            await sala.desconectar(token, ws)
