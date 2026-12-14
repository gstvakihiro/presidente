from fastapi.testclient import TestClient

from presidente.web import app


def nova_partida(ws, **extra):
    ws.send_json({"tipo": "nova_partida", "bots": 3,
                 "nivel": "medio", "atraso": 0, **extra})


def ate_minha_vez(ws):
    """Lê mensagens até ser a vez do humano (ou a rodada acabar / pedir devolução)."""
    while True:
        msg = ws.receive_json()
        assert msg["tipo"] == "estado", msg
        e = msg["estado"]
        if e["fase"] != "jogando" or e["vez"] == 0:
            return e


def test_saude():
    assert TestClient(app).get("/api/saude").json() == {"ok": True}


def test_erro_sem_partida():
    with TestClient(app).websocket_connect("/ws/solo") as ws:
        ws.send_json({"tipo": "passar"})
        assert ws.receive_json()["tipo"] == "erro"


def test_estado_inicial_nao_mostra_mao_dos_bots():
    with TestClient(app).websocket_connect("/ws/solo") as ws:
        nova_partida(ws)
        e = ate_minha_vez(ws)
        assert len(e["jogadores"]) == 4
        assert e["mao"] and all("id" in c for c in e["mao"])
        texto = str(e)
        # Só as cartas do humano (e as da mesa) podem aparecer no estado.
        visiveis = {c["id"] for c in e["mao"]} | {c["id"]
                                                  for c in (e["mesa"] or {}).get("cartas", [])}
        for j in e["jogadas_validas"]:
            assert set(j) <= visiveis
        assert "maos" not in texto


def test_jogada_invalida_volta_erro():
    with TestClient(app).websocket_connect("/ws/solo") as ws:
        nova_partida(ws)
        ate_minha_vez(ws)
        ws.send_json({"tipo": "jogar", "cartas": ["99-X"]})
        assert ws.receive_json()["tipo"] == "erro"


def test_partida_completa_pelo_websocket():
    """O humano joga sempre a primeira jogada válida; deve conseguir jogar 3 rodadas inteiras."""
    with TestClient(app).websocket_connect("/ws/solo") as ws:
        nova_partida(ws, regras={"coringas": True})
        rodadas = 0
        while rodadas < 3:
            e = ate_minha_vez(ws)
            if e["fase"] == "fim_rodada":
                assert e["resultado"] and len(e["resultado"]) == 4
                rodadas += 1
                ws.send_json({"tipo": "proxima_rodada"})
            elif e["fase"] == "devolucao":
                ws.send_json({"tipo": "devolver", "cartas": [
                             c["id"] for c in e["mao"][: e["devolucao"]]]})
            elif e["jogadas_validas"]:
                ws.send_json(
                    {"tipo": "jogar", "cartas": e["jogadas_validas"][0]})
            else:
                ws.send_json({"tipo": "passar"})
