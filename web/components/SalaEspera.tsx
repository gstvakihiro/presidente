"use client";

import { useState } from "react";
import { PERSONAGENS } from "@/lib/personagens";
import type { Sala } from "@/lib/useSala";
import { BotaoSom } from "./BotaoSom";
import { AvisoAcordando, CaixasDeRegras, EscolhaNivel } from "./Opcoes";
import { BotaoTutorial } from "./Tutorial";

const CORES_HEROIS = ["#fbbf24", "#f472b6", "#60a5fa", "#34d399", "#fb923c", "#c084fc", "#f87171", "#2dd4bf"];

/** Sala de espera: quem já entrou, o convite e (para o dono) as configurações da mesa. */
export function SalaEspera({ sala }: { sala: Sala }) {
  const info = sala.sala!;
  const dono = info.voce_dono;
  const { lugares, nivel, regras } = info.config;
  const humanos = info.participantes.length;
  const bots = Math.max(0, lugares - humanos);
  const [copiado, setCopiado] = useState(false);

  const link = typeof window === "undefined" ? "" : `${window.location.origin}/?sala=${info.codigo}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      window.prompt("Copie o convite:", link); // navegadores sem acesso à área de transferência
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl">
        <div className="mb-4 flex justify-end gap-2">
          <BotaoTutorial />
          <BotaoSom />
          <button onClick={sala.sair} className="janela h-9 px-4 text-sm font-bold tracking-widest hover:bg-slate-800">
            SAIR
          </button>
        </div>

        <div className="janela space-y-6 p-5 sm:p-7">
          {/* Código e convite */}
          <div className="text-center">
            <p className="text-xs tracking-[0.4em] text-cyan-200">— SALA DA GUILDA —</p>
            <p className="mt-1 font-impacto text-7xl tracking-[0.3em] text-amber-300 [text-shadow:0_0_18px_rgba(251,191,36,.5)]">
              {info.codigo}
            </p>
            <button
              type="button"
              onClick={copiar}
              className="habilidade mt-3 bg-slate-900 px-6 py-1.5 text-xl text-cyan-100"
            >
              {copiado ? "✔ CONVITE COPIADO!" : "🔗 COPIAR CONVITE"}
            </button>
            <p className="mt-2 text-sm text-cyan-100/70">Mande o link ou o código para os amigos entrarem.</p>
          </div>

          {/* Quem está na sala */}
          <div>
            <span className="text-sm font-bold tracking-wider text-cyan-200">
              GRUPO · {humanos} {humanos === 1 ? "HERÓI" : "HERÓIS"} + {bots} {bots === 1 ? "BOT" : "BOTS"}
            </span>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {info.participantes.map((p, i) => (
                <li
                  key={i}
                  className={`flex items-center gap-3 rounded border bg-slate-950/50 px-3 py-2 ${
                    p.voce ? "border-amber-300/70" : "border-cyan-300/30"
                  }`}
                >
                  <span
                    style={{ borderColor: CORES_HEROIS[i % CORES_HEROIS.length] }}
                    className="flex h-8 w-8 rotate-45 items-center justify-center border-2 bg-slate-950"
                  >
                    <span className="-rotate-45">🌀</span>
                  </span>
                  <span className="flex-1 truncate font-bold text-white">
                    {p.nome} {p.voce && <span className="text-xs font-normal text-cyan-200">(você)</span>}
                  </span>
                  {p.dono && <span title="Dono da sala">👑</span>}
                  {!p.conectado && <span className="text-xs text-rose-300">fora</span>}
                </li>
              ))}
              {PERSONAGENS.slice(0, bots).map((p) => (
                <li key={p.nome} className="flex items-center gap-3 rounded border border-dashed border-cyan-300/20 px-3 py-2 opacity-70">
                  <span style={{ borderColor: p.cor }} className="flex h-8 w-8 rotate-45 items-center justify-center border-2 bg-slate-950">
                    <span className="-rotate-45">{p.icone}</span>
                  </span>
                  <span className="flex-1 truncate">
                    {p.nome} <span className="text-xs text-cyan-200/70">bot · {p.classe}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Configuração (só o dono mexe) */}
          <div>
            <span className="text-sm font-bold tracking-wider text-cyan-200">LUGARES NA MESA · {lugares}</span>
            <input
              type="range"
              min={Math.max(3, humanos)}
              max={8}
              value={lugares}
              disabled={!dono}
              onChange={(e) => sala.configurar({ lugares: Number(e.target.value) })}
              className="mt-2 block w-48 accent-amber-400 disabled:opacity-50"
            />
          </div>

          {bots > 0 && (
            <div>
              <span className="text-sm font-bold tracking-wider text-cyan-200">FORÇA DOS BOTS</span>
              <EscolhaNivel valor={nivel} desabilitado={!dono} onChange={(n) => sala.configurar({ nivel: n })} />
            </div>
          )}

          <div>
            <span className="text-sm font-bold tracking-wider text-cyan-200">LEIS DESTE MUNDO</span>
            <CaixasDeRegras regras={regras} desabilitado={!dono} onChange={(r) => sala.configurar({ regras: r })} />
          </div>

          <div className="rounded border border-cyan-300/30 bg-slate-950/40 px-3 py-2 text-sm text-cyan-100/80">
            ⏱ Cada jogada tem <b className="text-amber-200">30 segundos</b>. Se alguém cair, o servidor joga por ele até
            ele voltar.
          </div>

          {dono ? (
            <button
              type="button"
              onClick={sala.iniciar}
              className="habilidade w-full bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500 py-3 text-3xl text-slate-950"
            >
              COMEÇAR A BATALHA!
            </button>
          ) : (
            <p className="animate-pulse text-center font-bold tracking-wider text-amber-200">
              Aguardando o dono da sala começar…
            </p>
          )}

          {sala.conexao === "acordando" && <AvisoAcordando />}
          {sala.erro && (
            <button onClick={sala.limparErro} className="w-full rounded border border-rose-400 bg-rose-950/70 px-3 py-2 text-rose-100">
              ⚠ {sala.erro} ✕
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
