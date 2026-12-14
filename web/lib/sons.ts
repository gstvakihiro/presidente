"use client";

import { lerPreferencia } from "./preferencias";

// Efeitos sonoros sintetizados com a Web Audio API: nenhum arquivo de áudio é necessário.

let contexto: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !lerPreferencia("som", true)) return null;
  try {
    contexto ??= new AudioContext();
    if (contexto.state === "suspended") void contexto.resume();
    return contexto;
  } catch {
    return null;
  }
}

type Tom = { freq: number; fim?: number; inicio?: number; dur?: number; tipo?: OscillatorType; vol?: number };

function tom(c: AudioContext, { freq, fim = freq, inicio = 0, dur = 0.15, tipo = "sine", vol = 0.2 }: Tom) {
  const t0 = c.currentTime + inicio;
  const osc = c.createOscillator();
  const ganho = c.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(fim, t0 + dur);
  ganho.gain.setValueAtTime(0.0001, t0);
  ganho.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  ganho.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(ganho).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

type Ruido = { inicio?: number; dur?: number; vol?: number; filtro?: number };

function ruido(c: AudioContext, { inicio = 0, dur = 0.08, vol = 0.25, filtro = 2500 }: Ruido) {
  const t0 = c.currentTime + inicio;
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const dados = buffer.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = (Math.random() * 2 - 1) * (1 - i / dados.length) ** 2;
  const fonte = c.createBufferSource();
  fonte.buffer = buffer;
  const passaFaixa = c.createBiquadFilter();
  passaFaixa.type = "bandpass";
  passaFaixa.frequency.value = filtro;
  const ganho = c.createGain();
  ganho.gain.value = vol;
  fonte.connect(passaFaixa).connect(ganho).connect(c.destination);
  fonte.start(t0);
}

export const sons = {
  /** Chame num clique do jogador: os navegadores só liberam o áudio depois de uma interação. */
  desbloquear() {
    audio();
  },
  selecionar() {
    const c = audio();
    if (c) tom(c, { freq: 1400, dur: 0.05, tipo: "triangle", vol: 0.05 });
  },
  carta() {
    const c = audio();
    if (!c) return;
    ruido(c, { dur: 0.09, filtro: 1800, vol: 0.35 });
    tom(c, { freq: 180, fim: 90, dur: 0.12, vol: 0.15 });
  },
  passar() {
    const c = audio();
    if (c) tom(c, { freq: 520, fim: 400, dur: 0.14, vol: 0.06 });
  },
  suaVez() {
    const c = audio();
    if (!c) return;
    tom(c, { freq: 880, dur: 0.12, tipo: "triangle", vol: 0.08 });
    tom(c, { freq: 1320, inicio: 0.09, dur: 0.2, tipo: "triangle", vol: 0.08 });
  },
  revolucao() {
    const c = audio();
    if (!c) return;
    tom(c, { freq: 150, fim: 38, dur: 1.1, tipo: "sawtooth", vol: 0.12 });
    ruido(c, { dur: 0.9, filtro: 500, vol: 0.4 });
    tom(c, { freq: 233, inicio: 0.05, dur: 0.9, tipo: "square", vol: 0.03 });
    tom(c, { freq: 247, inicio: 0.05, dur: 0.9, tipo: "square", vol: 0.03 });
  },
  vitoria() {
    const c = audio();
    if (!c) return;
    [523, 659, 784, 1047].forEach((f, k) => tom(c, { freq: f, inicio: k * 0.11, dur: 0.22, tipo: "triangle", vol: 0.1 }));
    [523, 659, 784].forEach((f) => tom(c, { freq: f, inicio: 0.45, dur: 0.6, tipo: "triangle", vol: 0.06 }));
  },
  derrota() {
    const c = audio();
    if (!c) return;
    [392, 349, 311, 262].forEach((f, k) => tom(c, { freq: f, inicio: k * 0.18, dur: 0.3, vol: 0.08 }));
  },
  erro() {
    const c = audio();
    if (c) tom(c, { freq: 160, dur: 0.15, tipo: "square", vol: 0.04 });
  },
};
