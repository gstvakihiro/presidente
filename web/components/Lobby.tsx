"use client";

import { useState } from "react";
import { PERSONAGENS } from "@/lib/personagens";
import { sons } from "@/lib/sons";
import type { ConfigPartida, Conexao, Nivel } from "@/lib/tipos";
import { BotaoSom } from "./BotaoSom";
import { BotaoTutorial } from "./Tutorial";

const NIVEIS: { id: Nivel; rank: string; nome: string; descricao: string; cor: string }[] = [
  { id: "facil", rank: "C", nome: "Planícies dos Slimes", descricao: "Inimigos jogam ao acaso", cor: "#4ade80" },
  { id: "medio", rank: "A", nome: "Fortaleza dos Cavaleiros", descricao: "Guardam os 2, não quebram pares", cor: "#f472b6" },
  { id: "dificil", rank: "S", nome: "Castelo do Rei Demônio", descricao: "Prevêem milhares de futuros", cor: "#f43f5e" },
];

const VELOCIDADES = [
  { nome: "Agilidade MAX", atraso: 0.3 },
  { nome: "Normal", atraso: 0.8 },
  { nome: "Câmera lenta", atraso: 1.5 },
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
    <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl">
        <div className="mb-4 flex justify-end gap-2">
          <BotaoTutorial autoAbrir comTexto />
          <BotaoSom />
        </div>
        <p className="text-center text-sm tracking-[0.4em] text-cyan-200/80">— CRÔNICAS DA MESA —</p>
        <h1 className="mt-1 text-center font-fantasia text-4xl font-black sm:text-6xl tracking-wide text-amber-300 [text-shadow:0_0_18px_rgba(251,191,36,.6),0_3px_0_#78350f]">
          PRESIDENTE
        </h1>
        <p className="mx-auto mt-3 max-w-md text-center italic text-cyan-100/80">
          Você foi invocado para um mundo onde as cartas decidem quem governa.
        </p>

        <form
          className="janela mt-6 space-y-6 p-5 sm:p-7"
          onSubmit={(e) => {
            e.preventDefault();
            sons.desbloquear();
            onJogar({ ...config, nome: config.nome.trim() || "Você" });
          }}
        >
          <div className="flex items-center justify-between border-b border-cyan-300/30 pb-2 text-sm tracking-widest text-cyan-200">
            <span>◆ STATUS DO HERÓI</span>
            <span>Classe: Invocado · Lv. 1</span>
          </div>

          <label className="block">
            <span className="text-sm font-bold tracking-wider text-cyan-200">NOME DO HERÓI</span>
            <input
              value={config.nome}
              maxLength={20}
              onChange={(e) => setConfig({ ...config, nome: e.target.value })}
              className="mt-1 w-full rounded border border-cyan-300/50 bg-slate-950/60 px-3 py-2 text-lg font-bold text-white outline-none focus:border-amber-300 focus:shadow-[0_0_12px_rgba(251,191,36,.4)]"
            />
          </label>

          <div>
            <span className="text-sm font-bold tracking-wider text-cyan-200">GRUPO RIVAL · {config.bots} AVENTUREIROS</span>
            <div className="mt-2 flex items-center gap-4">
              <input
                type="range"
                min={2}
                max={7}
                value={config.bots}
                onChange={(e) => setConfig({ ...config, bots: Number(e.target.value) })}
                className="w-36 accent-amber-400"
              />
              <div className="flex flex-wrap gap-1.5">
                {PERSONAGENS.slice(0, config.bots).map((p) => (
                  <span
                    key={p.nome}
                    title={`${p.nome} (${p.classe})`}
                    style={{ borderColor: p.cor, boxShadow: `0 0 8px ${p.cor}` }}
                    className="flex h-9 w-9 rotate-45 items-center justify-center border-2 bg-slate-950"
                  >
                    <span className="-rotate-45 text-base">{p.icone}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="text-sm font-bold tracking-wider text-cyan-200">ESCOLHA A DUNGEON</span>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {NIVEIS.map((n) => {
                const ativo = config.nivel === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setConfig({ ...config, nivel: n.id })}
                    style={ativo ? { borderColor: n.cor, boxShadow: `0 0 16px ${n.cor}88, inset 0 0 18px ${n.cor}33` } : {}}
                    className="rounded border border-cyan-300/30 bg-slate-950/50 p-3 text-left transition hover:bg-slate-900"
                  >
                    <div className="font-impacto text-3xl leading-none" style={{ color: n.cor }}>
                      RANK {n.rank}
                    </div>
                    <div className="mt-1 font-bold leading-tight text-white">{n.nome}</div>
                    <div className="text-xs text-cyan-100/70">{n.descricao}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="text-sm font-bold tracking-wider text-cyan-200">LEIS DESTE MUNDO</span>
            <div className="mt-2 space-y-1.5">
              <label className="flex items-center gap-3">
                <input type="checkbox" className="h-4 w-4 accent-amber-400" {...regra("revolucao")} />
                <span>
                  <b className="text-rose-300">革命</b> Revolução: uma quadra inverte a ordem das cartas
                </span>
              </label>
              <label className="flex items-center gap-3">
                <input type="checkbox" className="h-4 w-4 accent-amber-400" {...regra("coringas")} />
                Coringas: 2 cartas lendárias acima de todas
              </label>
              <label className="flex items-center gap-3">
                <input type="checkbox" className="h-4 w-4 accent-amber-400" {...regra("passou_fica_fora")} />
                Quem passa fica fora até a mesa limpar
              </label>
            </div>
          </div>

          <div>
            <span className="text-sm font-bold tracking-wider text-cyan-200">VELOCIDADE DOS INIMIGOS</span>
            <div className="mt-2 flex gap-2">
              {VELOCIDADES.map((v) => (
                <button
                  key={v.nome}
                  type="button"
                  onClick={() => setConfig({ ...config, atraso: v.atraso })}
                  className={`flex-1 rounded border px-2 py-1.5 text-sm font-bold transition sm:px-3 sm:text-base ${
                    config.atraso === v.atraso
                      ? "border-amber-300 bg-amber-300/15 text-amber-200"
                      : "border-cyan-300/30 hover:bg-slate-900"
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
              className="habilidade w-full bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500 py-3 text-3xl text-slate-950"
            >
              INVOCAR!
            </button>
          ) : (
            <div className="rounded border border-rose-400/60 bg-rose-950/40 p-4">
              {conexao === "conectando" ? (
                <p>Abrindo o portal…</p>
              ) : conexao === "acordando" ? (
                <p className="animate-pulse">
                  ⏳ Despertando o servidor… No plano gratuito ele dorme quando ninguém está jogando e pode levar até 1
                  minuto para acordar.
                </p>
              ) : (
                <>
                  <p className="font-bold text-rose-200">⚠ O portal para o servidor está fechado.</p>
                  <p className="mt-1 text-sm">
                    Confira se ele está rodando:{" "}
                    <code className="text-amber-200">uvicorn presidente.web:app --reload --port 8100</code>
                  </p>
                  <button type="button" onClick={onReconectar} className="mt-3 rounded border border-cyan-300/50 px-3 py-1 hover:bg-slate-900">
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
