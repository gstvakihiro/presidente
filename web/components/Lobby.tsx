"use client";

import { useState } from "react";
import type { ConfigPartida, Conexao, Nivel } from "@/lib/tipos";

const NIVEIS: { id: Nivel; nome: string; descricao: string }[] = [
  { id: "facil", nome: "Fácil", descricao: "Joga ao acaso" },
  { id: "medio", nome: "Médio", descricao: "Guarda os 2 e não quebra pares" },
  { id: "dificil", nome: "Difícil", descricao: "Simula milhares de jogadas" },
];

const VELOCIDADES = [
  { nome: "Rápida", atraso: 0.3 },
  { nome: "Normal", atraso: 0.8 },
  { nome: "Lenta", atraso: 1.5 },
];

type Props = {
  conexao: Conexao;
  onJogar: (config: ConfigPartida) => void;
  onReconectar: () => void;
};

export function Lobby({ conexao, onJogar, onReconectar }: Props) {
  const [config, setConfig] = useState<ConfigPartida>({
    nome: "Você",
    bots: 3,
    nivel: "medio",
    atraso: 0.8,
    regras: { coringas: false, revolucao: true, passou_fica_fora: false },
  });
  const regra = (chave: keyof ConfigPartida["regras"]) => ({
    checked: config.regras[chave],
    onChange: () => setConfig({ ...config, regras: { ...config.regras, [chave]: !config.regras[chave] } }),
  });

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-black/40 p-8 shadow-2xl backdrop-blur">
        <h1 className="text-center text-4xl font-black tracking-tight">
          <span className="text-amber-400">♠</span> Presidente <span className="text-red-500">♥</span>
        </h1>
        <p className="mt-1 text-center text-sm text-white/60">Livre-se das cartas primeiro e vire o Presidente.</p>

        <form
          className="mt-8 space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            onJogar({ ...config, nome: config.nome.trim() || "Você" });
          }}
        >
          <label className="block">
            <span className="text-sm font-semibold text-white/80">Seu nome</span>
            <input
              value={config.nome}
              maxLength={20}
              onChange={(e) => setConfig({ ...config, nome: e.target.value })}
              className="mt-1 w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 outline-none focus:border-amber-400"
            />
          </label>

          <div>
            <span className="text-sm font-semibold text-white/80">Adversários: {config.bots} bots</span>
            <input
              type="range"
              min={2}
              max={7}
              value={config.bots}
              onChange={(e) => setConfig({ ...config, bots: Number(e.target.value) })}
              className="mt-2 w-full accent-amber-400"
            />
          </div>

          <div>
            <span className="text-sm font-semibold text-white/80">Dificuldade</span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {NIVEIS.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setConfig({ ...config, nivel: n.id })}
                  className={`rounded-lg border p-3 text-left transition ${
                    config.nivel === n.id ? "border-amber-400 bg-amber-400/15" : "border-white/15 hover:bg-white/5"
                  }`}
                >
                  <div className="font-bold">{n.nome}</div>
                  <div className="text-xs text-white/60">{n.descricao}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-sm font-semibold text-white/80">Regras</span>
            <div className="mt-2 space-y-2 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" className="accent-amber-400" {...regra("revolucao")} />
                Revolução (quadra inverte a ordem das cartas)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="accent-amber-400" {...regra("coringas")} />
                Jogar com 2 coringas
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="accent-amber-400" {...regra("passou_fica_fora")} />
                Quem passa fica fora até a mesa limpar
              </label>
            </div>
          </div>

          <div>
            <span className="text-sm font-semibold text-white/80">Velocidade dos bots</span>
            <div className="mt-2 flex gap-2">
              {VELOCIDADES.map((v) => (
                <button
                  key={v.nome}
                  type="button"
                  onClick={() => setConfig({ ...config, atraso: v.atraso })}
                  className={`flex-1 rounded-lg border px-3 py-1.5 text-sm transition ${
                    config.atraso === v.atraso ? "border-amber-400 bg-amber-400/15" : "border-white/15 hover:bg-white/5"
                  }`}
                >
                  {v.nome}
                </button>
              ))}
            </div>
          </div>

          {conexao === "aberta" ? (
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-400 py-3 text-lg font-black text-slate-900 shadow-lg transition hover:bg-amber-300"
            >
              Jogar
            </button>
          ) : (
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-sm">
              {conexao === "conectando" ? (
                "Conectando ao servidor..."
              ) : (
                <>
                  <p className="font-semibold">Não consegui falar com o servidor.</p>
                  <p className="mt-1 text-white/70">
                    Confira se ele está rodando: <code className="text-amber-300">uvicorn presidente.web:app --reload</code>
                  </p>
                  <button type="button" onClick={onReconectar} className="mt-3 rounded-lg bg-white/15 px-3 py-1.5 hover:bg-white/25">
                    Tentar de novo
                  </button>
                </>
              )}
            </div>
          )}
        </form>
      </div>
    </main>
  );
}
