"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Conexao, EstadoT, EventoT, ExtrasSala, JogoMesa, SalaT } from "./tipos";

const URL_SALA =
  process.env.NEXT_PUBLIC_WS_SALA_URL ??
  (process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8100/ws/solo").replace(/\/ws\/solo$/, "/ws/sala");
const TENTATIVAS_AUTOMATICAS = 25;
const INTERVALO_MS = 4000;
const CHAVE = "presidente:sala"; // guarda { codigo, token, nome } para voltar ao lugar se a página recarregar

type Guardado = { codigo: string; token: string; nome: string };

function lerGuardado(): Guardado | null {
  try {
    const v = localStorage.getItem(CHAVE);
    return v ? (JSON.parse(v) as Guardado) : null;
  } catch {
    return null;
  }
}

function guardar(v: Guardado | null) {
  try {
    if (v) localStorage.setItem(CHAVE, JSON.stringify(v));
    else localStorage.removeItem(CHAVE);
  } catch {
    // sem localStorage: só não dá para voltar ao lugar depois de recarregar
  }
}

/**
 * Conexão com uma sala multiplayer. A conexão só abre quando é preciso
 * (criar/entrar numa sala, ou voltar para uma sala guardada).
 */
export function useSala() {
  const ws = useRef<WebSocket | null>(null);
  const pendente = useRef<object | null>(null); // mensagem para mandar assim que a conexão abrir
  const nomeAtual = useRef("");
  const tentativas = useRef(0);
  const salaRef = useRef<SalaT | null>(null);
  // A conexão só existe quando precisa: já começa ligada se houver uma sala guardada para voltar.
  const [ligado, setLigado] = useState(() => typeof window !== "undefined" && lerGuardado() !== null);
  const [tentativa, setTentativa] = useState(0);
  const [conexao, setConexao] = useState<Conexao>("fechada");
  const [sala, setSala] = useState<SalaT | null>(null);
  const [estado, setEstado] = useState<EstadoT | null>(null);
  const [log, setLog] = useState<EventoT[]>([]);
  const [ultimos, setUltimos] = useState<{ seq: number; eventos: EventoT[] }>({ seq: 0, eventos: [] });
  const [erro, setErro] = useState<{ seq: number; mensagem: string } | null>(null);
  const [prazo, setPrazo] = useState<number | null>(null);
  const [gritos, setGritos] = useState<ExtrasSala["gritos"]>({});

  useEffect(() => {
    if (!ligado) return;
    const socket = new WebSocket(URL_SALA);
    ws.current = socket;
    let espera: ReturnType<typeof setTimeout> | undefined;
    socket.onopen = () => {
      tentativas.current = 0;
      setConexao("aberta");
      // Primeiro tenta voltar ao lugar guardado; senão manda o pedido pendente (criar/entrar).
      const g = lerGuardado();
      if (g && !pendente.current) nomeAtual.current = g.nome;
      const msg = pendente.current ?? (g && { tipo: "entrar", codigo: g.codigo, nome: g.nome, token: g.token });
      pendente.current = null;
      if (msg) socket.send(JSON.stringify(msg));
    };
    socket.onclose = () => {
      setEstado(null);
      // Tenta de novo se há algo a fazer: voltar a uma sala guardada ou um pedido ainda não enviado
      // (ex.: "criar sala" enquanto o servidor gratuito acorda ou termina um deploy).
      const temOQueFazer = lerGuardado() !== null || pendente.current !== null;
      if (temOQueFazer && tentativas.current < TENTATIVAS_AUTOMATICAS) {
        tentativas.current += 1;
        setConexao("acordando");
        espera = setTimeout(() => setTentativa((t) => t + 1), INTERVALO_MS);
      } else {
        setConexao("fechada");
        if (temOQueFazer) {
          pendente.current = null;
          setErro((e) => ({
            seq: (e?.seq ?? 0) + 1,
            mensagem: "Não consegui falar com o servidor das salas. Tente de novo em instantes.",
          }));
        }
      }
    };
    socket.onmessage = (mensagem) => {
      const msg = JSON.parse(mensagem.data);
      if (msg.tipo === "entrou") {
        guardar({ codigo: msg.codigo, token: msg.token, nome: nomeAtual.current });
        setLog([]);
      } else if (msg.tipo === "sala") {
        salaRef.current = msg.sala;
        setSala(msg.sala);
        setEstado(msg.estado);
        setPrazo(msg.prazo_ms == null ? null : Date.now() + msg.prazo_ms);
        setErro(null);
        setUltimos((u) => ({ seq: u.seq + 1, eventos: msg.eventos }));
        if (msg.eventos.length) setLog((l) => [...l, ...msg.eventos].slice(-80));
        if (!msg.estado) setLog([]);
      } else if (msg.tipo === "grito") {
        setGritos((g) => ({ ...g, [msg.assento]: { texto: msg.texto, id: (g[msg.assento]?.id ?? 0) + 1, em: Date.now() } }));
      } else if (msg.tipo === "erro") {
        if (/não encontrada|já começou/.test(msg.mensagem) && !salaRef.current) guardar(null);
        setErro((e) => ({ seq: (e?.seq ?? 0) + 1, mensagem: msg.mensagem }));
      }
    };
    return () => {
      clearTimeout(espera);
      socket.onclose = null;
      socket.close();
    };
  }, [ligado, tentativa]);

  const enviar = useCallback((msg: object) => {
    const estadoWs = ws.current?.readyState;
    if (estadoWs === WebSocket.OPEN) {
      ws.current?.send(JSON.stringify(msg));
      return;
    }
    pendente.current = msg; // vai assim que a conexão abrir
    if (estadoWs !== WebSocket.CONNECTING) {
      tentativas.current = 0;
      setConexao("conectando");
      setLigado(true);
      setTentativa((t) => t + 1); // (re)abre a conexão
    }
  }, []);

  function sair() {
    enviar({ tipo: "sair" });
    guardar(null);
    salaRef.current = null;
    setSala(null);
    setEstado(null);
    setLog([]);
    setPrazo(null);
    setGritos({});
    setLigado(false);
  }

  const jogo: JogoMesa = {
    estado,
    log,
    ultimos,
    erro: erro?.mensagem ?? null,
    erroSeq: erro?.seq ?? 0,
    limparErro: () => setErro(null),
    jogar: (ids) => enviar({ tipo: "jogar", cartas: ids }),
    passar: () => enviar({ tipo: "passar" }),
    devolver: (ids) => enviar({ tipo: "devolver", cartas: ids }),
    proximaRodada: () => enviar({ tipo: "proxima_rodada" }),
    sair,
  };

  const extras: ExtrasSala | null = sala && {
    codigo: sala.codigo,
    voceDono: sala.voce_dono,
    prazo,
    gritos,
    gritar: (grito) => enviar({ tipo: "gritar", grito }),
  };

  return {
    conexao,
    sala,
    jogo,
    extras,
    erro: erro?.mensagem ?? null,
    limparErro: () => setErro(null),
    criar: (nome: string) => {
      nomeAtual.current = nome;
      guardar(null);
      enviar({ tipo: "criar", nome });
    },
    entrar: (codigo: string, nome: string) => {
      nomeAtual.current = nome;
      guardar(null);
      enviar({ tipo: "entrar", codigo: codigo.trim().toUpperCase(), nome });
    },
    configurar: (dados: object) => enviar({ tipo: "configurar", ...dados }),
    iniciar: () => enviar({ tipo: "iniciar" }),
    sair,
  };
}

export type Sala = ReturnType<typeof useSala>;
