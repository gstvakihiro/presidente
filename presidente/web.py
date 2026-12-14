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
from .sessao import SessaoSolo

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
    return {"ok": True}


@app.websocket("/ws/solo")
async def jogo_solo(ws: WebSocket) -> None:
    await ws.accept()
    sessao: SessaoSolo | None = None
    atraso = 0.8

    async def enviar_estado() -> None:
        assert sessao is not None
        await ws.send_json({"tipo": "estado", "estado": sessao.estado(), "eventos": sessao.novos_eventos()})

    async def rodar_bots() -> None:
        assert sessao is not None
        while sessao.vez_do_bot():
            await asyncio.sleep(atraso)
            # O bot Difícil pode levar alguns décimos de segundo: roda numa thread
            # para não travar o servidor.
            j, escolha = await asyncio.to_thread(sessao.decidir_bot)
            sessao.aplicar(j, escolha)
            await enviar_estado()

    try:
        while True:
            msg = await ws.receive_json()
            tipo = msg.get("tipo")
            try:
                if tipo == "nova_partida":
                    regras = {k: bool(v) for k, v in (msg.get("regras") or {}).items() if k in REGRAS_PERMITIDAS}
                    atraso = max(0.0, min(3.0, float(msg.get("atraso", 0.8))))
                    sessao = SessaoSolo(
                        n_bots=int(msg.get("bots", 3)),
                        nivel=str(msg.get("nivel", "medio")),
                        regras=Regras(**regras),
                        nome=str(msg.get("nome") or "Você")[:20],
                    )
                    sessao.iniciar_rodada()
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

            await enviar_estado()
            await rodar_bots()
    except WebSocketDisconnect:
        pass
