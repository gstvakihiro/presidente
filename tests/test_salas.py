"""Testes das salas multiplayer.

As "conexões" aqui são falsas: só guardam as mensagens numa fila. Os tempos
(30 s por jogada etc.) são encurtados para os testes rodarem rápido.
"""

import asyncio

import pytest
from fastapi.testclient import TestClient

from presidente import salas as modulo_salas
from presidente.motor import JogadaInvalida
from presidente.salas import GerenciadorSalas
from presidente.web import app


class ConexaoFalsa:
    def __init__(self):
        self.fila: asyncio.Queue = asyncio.Queue()
        self.fechada = False

    async def send_json(self, msg):
        await self.fila.put(msg)

    async def close(self, code=1000):
        self.fechada = True

    async def proxima(self, tipo=None, timeout=5.0):
        while True:
            msg = await asyncio.wait_for(self.fila.get(), timeout)
            if tipo is None or msg["tipo"] == tipo:
                return msg

    def descartar(self):
        while not self.fila.empty():
            self.fila.get_nowait()


@pytest.fixture(autouse=True)
def tempos_curtos(monkeypatch):
    monkeypatch.setattr(modulo_salas, "TEMPO_TURNO", 0.3)
    monkeypatch.setattr(modulo_salas, "ATRASO_BOT", 0.0)
    monkeypatch.setattr(modulo_salas, "ATRASO_AUSENTE", 0.02)
    monkeypatch.setattr(modulo_salas, "INTERVALO_GRITO", 0.0)


def rodar(coro):
    return asyncio.run(asyncio.wait_for(coro, 60))


async def jogador_automatico(ws, token, sala, rodadas_alvo, registro, agir=True):
    """Joga sozinho: primeira jogada válida, devolve as primeiras cartas; o dono pede as rodadas."""
    rodadas_vistas = set()
    while True:
        msg = await ws.proxima()
        registro.append(msg)
        if msg["tipo"] != "sala" or msg["estado"] is None:
            continue
        e = msg["estado"]
        if e["fase"] == "fim_rodada":
            rodadas_vistas.add(e["rodada"])
            if len(rodadas_vistas) >= rodadas_alvo:
                return
            if msg["sala"]["voce_dono"]:
                try:
                    await sala.proxima_rodada(token)
                except JogadaInvalida:
                    pass  # outra mensagem antiga; a rodada já começou
            continue
        if not agir:
            continue
        try:
            if e["devolucao"]:
                await sala.devolver(token, [c["id"] for c in e["mao"][: e["devolucao"]]])
            elif e["fase"] == "jogando" and e["vez"] == 0:
                if e["jogadas_validas"]:
                    await sala.jogar(token, e["jogadas_validas"][0])
                else:
                    await sala.passar(token)
        except JogadaInvalida:
            pass  # mensagem antiga (o estado já mudou): espera a próxima


def test_criar_entrar_e_dono():
    async def teste():
        g = GerenciadorSalas()
        sala = g.criar()
        assert len(sala.codigo) == 4 and "I" not in sala.codigo and "O" not in sala.codigo
        a, b = ConexaoFalsa(), ConexaoFalsa()
        ta = await sala.entrar(a, "Ana", None)
        tb = await sala.entrar(b, "Bia", None)
        msg = await b.proxima("sala")
        assert [p["nome"] for p in msg["sala"]["participantes"]] == ["Ana", "Bia"]
        assert msg["sala"]["voce_dono"] is False
        with pytest.raises(JogadaInvalida, match="dono"):
            await sala.iniciar(tb)
        with pytest.raises(JogadaInvalida, match="não encontrada"):
            g.obter("ZZZZ")
        # O dono sai da espera: a Bia vira dona.
        await sala.desconectar(ta, a)
        b.descartar()
        await sala.configurar(tb, {"lugares": 5})
        msg = await b.proxima("sala")
        assert msg["sala"]["voce_dono"] is True and msg["sala"]["config"]["lugares"] == 5

    rodar(teste())


def test_partida_com_dois_humanos_e_bots():
    async def teste():
        sala = GerenciadorSalas().criar()
        a, b = ConexaoFalsa(), ConexaoFalsa()
        ta = await sala.entrar(a, "Ana", None)
        tb = await sala.entrar(b, "Bia", None)
        await sala.configurar(ta, {"lugares": 4, "nivel": "medio"})
        await sala.iniciar(ta)
        reg_a, reg_b = [], []
        await asyncio.gather(
            jogador_automatico(a, ta, sala, 3, reg_a),
            jogador_automatico(b, tb, sala, 3, reg_b),
        )
        estados_a = [m["estado"] for m in reg_a if m["tipo"] == "sala" and m["estado"]]
        estados_b = [m["estado"] for m in reg_b if m["tipo"] == "sala" and m["estado"]]
        # Cada um se vê no assento 0, e vê o outro humano no assento 1.
        assert estados_a[-1]["jogadores"][0]["nome"] == "Ana" and estados_a[-1]["jogadores"][1]["nome"] == "Bia"
        assert estados_b[-1]["jogadores"][0]["nome"] == "Bia" and estados_b[-1]["jogadores"][3]["nome"] == "Ana"
        # Os bots aparecem com o mesmo personagem para os dois.
        bots_a = {j["nome"]: j["personagem"] for j in estados_a[-1]["jogadores"] if not j["humano"]}
        bots_b = {j["nome"]: j["personagem"] for j in estados_b[-1]["jogadores"] if not j["humano"]}
        assert bots_a == bots_b and len(bots_a) == 2
        # Trocas de que a pessoa não participou chegam sem as cartas.
        for reg in (reg_a, reg_b):
            for m in reg:
                for ev in m.get("eventos", []):
                    if ev["tipo"].startswith("troca") and 0 not in (ev["jogador"], ev["alvo"]):
                        assert ev["cartas"] == [] and ev["quantidade"] > 0

    rodar(teste())


def test_tempo_esgotado_o_servidor_joga_por_voce():
    async def teste():
        sala = GerenciadorSalas().criar()
        a = ConexaoFalsa()
        ta = await sala.entrar(a, "Ana", None)
        await sala.configurar(ta, {"lugares": 3})
        await sala.iniciar(ta)
        reg = []
        # A Ana nunca joga: o relógio de 0,3 s joga por ela até a rodada acabar.
        await jogador_automatico(a, ta, sala, 1, reg, agir=False)
        assert any(m.get("prazo_ms") for m in reg if m["tipo"] == "sala")

    rodar(teste())


def test_quem_cai_e_substituido_e_depois_volta_ao_lugar():
    async def teste():
        sala = GerenciadorSalas().criar()
        a, b = ConexaoFalsa(), ConexaoFalsa()
        ta = await sala.entrar(a, "Ana", None)
        tb = await sala.entrar(b, "Bia", None)
        await sala.configurar(ta, {"lugares": 3})
        await sala.iniciar(ta)
        await sala.desconectar(tb, b)  # a Bia caiu
        reg = []
        await jogador_automatico(a, ta, sala, 1, reg)  # a rodada termina mesmo assim
        ultimo = [m for m in reg if m["tipo"] == "sala"][-1]
        assert ultimo["estado"]["jogadores"][1]["conectado"] is False
        # A Bia volta com o mesmo token: mesmo lugar, mesmo nome.
        b2 = ConexaoFalsa()
        assert await sala.entrar(b2, "Outro nome", tb) == tb
        msg = await b2.proxima("sala")
        assert msg["estado"]["jogadores"][0]["nome"] == "Bia"
        assert msg["estado"]["jogadores"][2]["conectado"] is True
        # Quem chega de fora depois do começo não entra.
        with pytest.raises(JogadaInvalida, match="já começou"):
            await sala.entrar(ConexaoFalsa(), "Caio", None)

    rodar(teste())


def test_grito_chega_para_os_outros_no_assento_certo():
    async def teste():
        sala = GerenciadorSalas().criar()
        a, b, c = ConexaoFalsa(), ConexaoFalsa(), ConexaoFalsa()
        ta = await sala.entrar(a, "Ana", None)
        await sala.entrar(b, "Bia", None)
        await sala.entrar(c, "Caio", None)
        await sala.configurar(ta, {"lugares": 3})  # só os três, sem bots
        await sala.iniciar(ta)
        await sala.gritar(ta, "toma")
        gb, gc = await b.proxima("grito"), await c.proxima("grito")
        assert gb["texto"] == "TOMA ESSA!!"
        assert gb["assento"] == 2 and gc["assento"] == 1  # a Ana, vista por cada um
        with pytest.raises(JogadaInvalida):
            await sala.gritar(ta, "palavrao")

    rodar(teste())


def test_endpoint_websocket_criar_e_entrar():
    cliente = TestClient(app)
    with cliente.websocket_connect("/ws/sala") as a:
        a.send_json({"tipo": "criar", "nome": "Ana"})
        entrou = a.receive_json()
        assert entrou["tipo"] == "entrou" and len(entrou["codigo"]) == 4
        assert a.receive_json()["tipo"] == "sala"
        with cliente.websocket_connect("/ws/sala") as b:
            b.send_json({"tipo": "entrar", "codigo": entrou["codigo"].lower(), "nome": "Bia"})
            assert b.receive_json()["tipo"] == "entrou"
            sala = b.receive_json()["sala"]
            assert [p["nome"] for p in sala["participantes"]] == ["Ana", "Bia"]
        with cliente.websocket_connect("/ws/sala") as c:
            c.send_json({"tipo": "entrar", "codigo": "ZZZZ", "nome": "Caio"})
            assert c.receive_json()["tipo"] == "erro"
            c.send_json({"tipo": "passar"})
            assert c.receive_json()["tipo"] == "erro"
