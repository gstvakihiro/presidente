"use client";

import { useState } from "react";
import { PERSONAGENS } from "@/lib/personagens";
import { sons } from "@/lib/sons";
import type { ConfigPartida, Conexao } from "@/lib/tipos";
import { useParametroUrl } from "@/lib/url";
import type { Sala } from "@/lib/useSala";
import { BotaoSom } from "./BotaoSom";
import { Carta } from "./Carta";
import { CirculoMagico } from "./CirculoMagico";
import { Emblema } from "./Emblema";
import { AvisoAcordando, CaixasDeRegras, EscolhaNivel } from "./Opcoes";
import { BotaoTutorial } from "./Tutorial";

// Cartas da arte do menu (só aparência).
const ARTE = [
  { id: "K-♠", valor: 13, nome: "K", naipe: "♠", coringa: false },
  { id: "A-♥", valor: 14, nome: "A", naipe: "♥", coringa: false },
  { id: "2-♣", valor: 15, nome: "2", naipe: "♣", coringa: false },
];

const MODOS = [
  { id: "solo", texto: "CONTRA BOTS", descricao: "Treine contra aventureiros controlados pelo computador." },
  { id: "amigos", texto: "COM AMIGOS", descricao: "Crie uma sala, mande o convite e os bots completam a mesa." },
] as const;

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
    <main className="flex flex-1 items-center justify-center p-4 sm:p-6 lg:relative lg:px-10 lg:baixa:py-3">
      {/* Celular: uma coluna. Telas grandes: arte e modo | configuração | grupo rival. */}
      <div className="w-full max-w-2xl lg:grid lg:max-w-[1400px] lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)_300px] lg:items-center lg:gap-10">
        <div className="mb-4 flex justify-end gap-2 lg:absolute lg:right-8 lg:top-4 lg:z-10 lg:mb-0">
          <BotaoTutorial autoAbrir comTexto />
          <BotaoSom />
        </div>

        <div className="lg:self-stretch lg:flex lg:flex-col lg:justify-center">
        <p className="text-center text-sm tracking-[0.4em] text-cyan-200/80 lg:text-left">— CRÔNICAS DA MESA —</p>
        <h1 className="mt-1 text-center font-fantasia text-4xl font-black sm:text-6xl tracking-wide text-amber-300 [text-shadow:0_0_18px_rgba(251,191,36,.6),0_3px_0_#78350f] lg:text-left lg:baixa:text-5xl">
          PRESIDENTE
        </h1>
        <p className="mx-auto mt-3 max-w-md text-center italic text-cyan-100/80 lg:mx-0 lg:text-left lg:text-lg lg:baixa:mt-2 lg:baixa:text-base">
          Você foi invocado para um mundo onde as cartas decidem quem governa.
        </p>

        {/* Arte: cartas em leque sobre o círculo mágico (só em telas grandes) */}
        <div className="relative my-4 hidden h-60 items-center justify-center lg:flex lg:baixa:my-2 lg:baixa:h-40" aria-hidden>
          <CirculoMagico revolucao={false} />
          <div className="animate-flutua relative flex">
            <div className="-rotate-[16deg] translate-y-3">
              <Carta tamanho="g" />
            </div>
            {ARTE.map((c, k) => (
              <div key={c.id} className="-ml-9" style={{ rotate: `${[-5, 6, 16][k]}deg`, translate: k === 2 ? "0 12px" : undefined }}>
                <Carta carta={c} tamanho="g" />
              </div>
            ))}
          </div>
        </div>

        {/* Modo: abas no celular, cartões grandes nas telas grandes */}
        <span className="mb-2 hidden text-sm font-bold tracking-[0.2em] text-cyan-200 lg:block">ESCOLHA O MODO</span>
        <div className="mt-6 grid grid-cols-2 gap-2 lg:mt-0 lg:grid-cols-1 lg:gap-3" role="tablist">
          {MODOS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={aba === m.id}
              onClick={() => setAba(m.id)}
              className={`rounded-t-lg border border-b-0 py-2 font-impacto text-xl tracking-wider transition lg:rounded-lg lg:border-b lg:px-5 lg:py-4 lg:text-left lg:baixa:py-2.5 ${
                aba === m.id
                  ? "border-amber-300 bg-amber-300/15 text-amber-200 lg:shadow-[0_0_18px_rgba(251,191,36,.3)]"
                  : "border-cyan-300/30 text-cyan-100/70 hover:bg-slate-900"
              }`}
            >
              <span className="lg:text-3xl lg:baixa:text-2xl">{m.texto}</span>
              <span className="mt-1 hidden font-sans text-base font-semibold tracking-normal text-cyan-50/90 lg:block lg:baixa:text-sm">{m.descricao}</span>
            </button>
          ))}
        </div>
        </div>

        <div className="janela space-y-6 rounded-t-none p-5 sm:p-7 lg:rounded-lg lg:baixa:space-y-4 lg:baixa:p-5">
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
              className="space-y-6 lg:baixa:space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                sons.desbloquear();
                onJogar({ ...config, nome });
              }}
            >
              <div className="lg:hidden">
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
                      <Emblema key={p.nome} classe={p.emblema} cor={p.cor} tamanho={38} titulo={`${p.nome} (${p.classe})`} />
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

        {/* 3ª coluna (telas grandes): o grupo rival ou como funciona a sala */}
        <aside className="hidden flex-col gap-3 lg:flex lg:self-stretch lg:justify-center">
          {aba === "solo" ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold tracking-[0.2em] text-cyan-200">GRUPO RIVAL</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Menos adversários"
                    disabled={config.bots <= 2}
                    onClick={() => setConfig({ ...config, bots: config.bots - 1 })}
                    className="h-9 w-9 rounded border border-cyan-300/50 bg-slate-950 text-xl text-cyan-100 enabled:hover:border-amber-300 disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="w-6 text-center font-impacto text-2xl text-amber-200">{config.bots}</span>
                  <button
                    type="button"
                    aria-label="Mais adversários"
                    disabled={config.bots >= 7}
                    onClick={() => setConfig({ ...config, bots: config.bots + 1 })}
                    className="h-9 w-9 rounded border border-cyan-300/50 bg-slate-950 text-xl text-cyan-100 enabled:hover:border-amber-300 disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
              </div>
              {PERSONAGENS.slice(0, config.bots).map((p) => (
                <div
                  key={p.nome}
                  style={{ borderColor: p.cor + "66" }}
                  className="animate-pop flex items-center gap-3 rounded-lg border bg-slate-950/55 px-3 py-2"
                >
                  <Emblema classe={p.emblema} cor={p.cor} tamanho={46} />
                  <div className="leading-tight">
                    <div className="font-fantasia text-lg font-bold text-white">{p.nome}</div>
                    <div className="text-xs tracking-wider text-cyan-200/80">
                      {p.classe.toUpperCase()} · LV.{p.nivel}
                    </div>
                  </div>
                </div>
              ))}
            </>
          ) : (
            <>
              <span className="text-sm font-bold tracking-[0.2em] text-cyan-200">COMO FUNCIONA</span>
              {[
                ["1", "Crie a sala", "Você vira o dono e escolhe as regras."],
                ["2", "Mande o convite", "O link já leva seus amigos direto para a sala."],
                ["3", "Bots completam", "Lugares vazios ficam com aventureiros."],
                ["4", "30 s por jogada", "Quem demora ou cai, o servidor joga por ele."],
              ].map(([n, titulo, texto]) => (
                <div key={n} className="flex gap-3 rounded-lg border border-cyan-300/30 bg-slate-950/55 px-3 py-2.5">
                  <span className="font-impacto text-3xl leading-none text-amber-300">{n}</span>
                  <div className="leading-tight">
                    <div className="font-bold text-white">{titulo}</div>
                    <div className="text-sm text-cyan-100/80">{texto}</div>
                  </div>
                </div>
              ))}
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
