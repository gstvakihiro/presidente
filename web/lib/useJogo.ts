"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ConfigPartida, Conexao, EstadoT, EventoT } from "./tipos";

const URL_PADRAO = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8100/ws/solo";
// Servidores gratuitos "dormem" quando ninguém joga e levam cerca de 1 minuto para acordar.
const TENTATIVAS_AUTOMATICAS = 25;
const INTERVALO_MS = 4000;

/** Conexão com o servidor do jogo: guarda o estado, o histórico e expõe as ações. */
export function useJogo(url: string = URL_PADRAO) {
  const ws = useRef<WebSocket | null>(null);
  const [conexao, setConexao] = useState<Conexao>("conectando");
  const [estado, setEstado] = useState<EstadoT | null>(null);
  const [log, setLog] = useState<EventoT[]>([]);
  // Os eventos da última mensagem, numerados: usados para tocar os sons uma vez só.
  const [ultimos, setUltimos] = useState<{ seq: number; eventos: EventoT[] }>({ seq: 0, eventos: [] });
  const [erro, setErro] = useState<{ seq: number; mensagem: string } | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const tentativasSeguidas = useRef(0);
  const emPartida = useRef(false); // depois de sair, ignora mensagens atrasadas da partida antiga

  useEffect(() => {
    const socket = new WebSocket(url);
    ws.current = socket;
    let espera: ReturnType<typeof setTimeout> | undefined;
    socket.onopen = () => {
      tentativasSeguidas.current = 0;
      setConexao("aberta");
    };
    socket.onclose = () => {
      setEstado(null); // a partida vive na conexão: se ela caiu, a partida acabou
      if (tentativasSeguidas.current < TENTATIVAS_AUTOMATICAS) {
        tentativasSeguidas.current += 1;
        setConexao("acordando");
        espera = setTimeout(() => setTentativa((t) => t + 1), INTERVALO_MS);
      } else {
        setConexao("fechada");
      }
    };
    socket.onmessage = (mensagem) => {
      const msg = JSON.parse(mensagem.data);
      if (msg.tipo === "estado") {
        if (!emPartida.current) return;
        setEstado(msg.estado);
        setErro(null);
        setUltimos((u) => ({ seq: u.seq + 1, eventos: msg.eventos }));
        if (msg.eventos.length) setLog((l) => [...l, ...msg.eventos].slice(-80));
      } else if (msg.tipo === "erro") {
        setErro((e) => ({ seq: (e?.seq ?? 0) + 1, mensagem: msg.mensagem }));
      }
    };
    return () => {
      clearTimeout(espera);
      socket.onclose = null;
      socket.close();
    };
  }, [url, tentativa]);

  const enviar = useCallback((msg: object) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify(msg));
  }, []);

  return {
    conexao,
    estado,
    log,
    ultimos,
    erro: erro?.mensagem ?? null,
    erroSeq: erro?.seq ?? 0,
    limparErro: () => setErro(null),
    reconectar: () => {
      tentativasSeguidas.current = 0;
      setConexao("conectando");
      setTentativa((t) => t + 1);
    },
    novaPartida: (config: ConfigPartida) => {
      emPartida.current = true;
      setLog([]);
      enviar({ tipo: "nova_partida", ...config });
    },
    jogar: (ids: string[]) => enviar({ tipo: "jogar", cartas: ids }),
    passar: () => enviar({ tipo: "passar" }),
    devolver: (ids: string[]) => enviar({ tipo: "devolver", cartas: ids }),
    proximaRodada: () => enviar({ tipo: "proxima_rodada" }),
    sair: () => {
      emPartida.current = false;
      enviar({ tipo: "sair" }); // o servidor para os bots na hora
      setEstado(null);
      setLog([]);
    },
  };
}

export type Jogo = ReturnType<typeof useJogo>;
