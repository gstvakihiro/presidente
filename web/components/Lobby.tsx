"use client";

import { useState } from "react";
import { PERSONAGENS } from "@/lib/personagens";
import { sons } from "@/lib/sons";
import type { ConfigPartida, Conexao } from "@/lib/tipos";
import { useParametroUrl } from "@/lib/url";
import type { Sala } from "@/lib/useSala";
import { BotaoSom } from "./BotaoSom";
import { AvisoAcordando, CaixasDeRegras, EscolhaNivel } from "./Opcoes";
import { BotaoTutorial } from "./Tutorial";

const VELOCIDADES = [
  { nome: "Agilidade MAX", atraso: 0.3 },
  { nome: "Normal", atraso: 0.8 },
  { nome: "Câmera lenta", atraso: 1.5 },
];

type Props = {
  conexao: Conexao;
  onJogar: (config: ConfigPartida) => void;
  onReconectar: () => void;
  sala: Sala;
};

function AvisoServidor({ conexao, onReconectar }: { conexao: Conexao; onReconectar: () => void }) {
  return (
    <div className="rounded border border-rose-400/60 bg-rose-950/40 p-4">
      {conexao === "conectando" ? (
        <p>Abrindo o portal…</p>
      ) : conexao === "acordando" ? (
        <AvisoAcordando />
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
  );
}

export function Lobby({ conexao, onJogar, onReconectar, sala }: Props) {
  const codigoConvite = useParametroUrl("sala").toUpperCase();
  const [abaEscolhida, setAba] = useState<"solo" | "amigos" | null>(null);
  const aba = abaEscolhida ?? (codigoConvite ? "amigos" : "solo");
  const [codigoDigitado, setCodigo] = useState<string | null>(null);
  const codigo = codigoDigitado ?? codigoConvite;

  const [config, setConfig] = useState<ConfigPartida>({
    nome: "Você",
    bots: 3,
    nivel: "medio",
    atraso: 0.8,
    regras: { coringas: false, revolucao: true, passou_fica_fora: false },
  });
  const nome = config.nome.trim() || (aba === "amigos" ? "Herói" : "Você");
  const conectandoSala = sala.conexao === "conectando" || sala.conexao === "acordando";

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

        {/* Abas: contra bots ou com amigos */}
        <div className="mt-6 grid grid-cols-2 gap-2" role="tablist">
          {([
            ["solo", "⚔️ CONTRA BOTS"],
            ["amigos", "🤝 COM AMIGOS"],
          ] as const).map(([id, texto]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={aba === id}
              onClick={() => setAba(id)}
              className={`rounded-t-lg border border-b-0 py-2 font-impacto text-xl tracking-wider transition ${
                aba === id
                  ? "border-amber-300 bg-amber-300/15 text-amber-200"
                  : "border-cyan-300/30 text-cyan-100/70 hover:bg-slate-900"
              }`}
            >
              {texto}
            </button>
          ))}
        </div>

        <div className="janela space-y-6 rounded-t-none p-5 sm:p-7">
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

          {aba === "solo" ? (
            <form
              className="space-y-6"
              onSubmit={(e) => {
                e.preventDefault();
                sons.desbloquear();
                onJogar({ ...config, nome });
              }}
            >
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
                <EscolhaNivel valor={config.nivel} onChange={(nivel) => setConfig({ ...config, nivel })} />
              </div>

              <div>
                <span className="text-sm font-bold tracking-wider text-cyan-200">LEIS DESTE MUNDO</span>
                <CaixasDeRegras regras={config.regras} onChange={(regras) => setConfig({ ...config, regras })} />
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
                <AvisoServidor conexao={conexao} onReconectar={onReconectar} />
              )}
            </form>
          ) : (
            <div className="space-y-5">
              <p className="text-cyan-50/90">
                Crie uma sala e mande o convite para os amigos. Os lugares que sobrarem na mesa ficam com bots.
              </p>
              <button
                type="button"
                disabled={conectandoSala}
                onClick={() => {
                  sons.desbloquear();
                  sala.criar(nome);
                }}
                className="habilidade w-full bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500 py-3 text-3xl text-slate-950"
              >
                CRIAR SALA
              </button>

              <div className="flex items-center gap-3 text-xs tracking-[0.3em] text-cyan-200/70">
                <span className="h-px flex-1 bg-cyan-300/30" /> OU ENTRE COM UM CÓDIGO <span className="h-px flex-1 bg-cyan-300/30" />
              </div>

              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  sons.desbloquear();
                  if (codigo.length === 4) sala.entrar(codigo, nome);
                }}
              >
                <input
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
                  placeholder="KRTZ"
                  aria-label="Código da sala"
                  className="w-full rounded border border-cyan-300/50 bg-slate-950/60 px-3 py-2 text-center font-impacto text-3xl tracking-[0.4em] text-amber-200 outline-none placeholder:text-cyan-100/20 focus:border-amber-300"
                />
                <button
                  type="submit"
                  disabled={codigo.length !== 4 || conectandoSala}
                  className="habilidade bg-slate-900 px-6 text-2xl text-cyan-100"
                >
                  ENTRAR
                </button>
              </form>

              {sala.conexao === "acordando" && <AvisoAcordando />}
              {sala.conexao === "conectando" && <p className="text-cyan-100/80">Abrindo o portal…</p>}
              {sala.erro && (
                <button onClick={sala.limparErro} className="w-full rounded border border-rose-400 bg-rose-950/70 px-3 py-2 text-rose-100">
                  ⚠ {sala.erro} ✕
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
