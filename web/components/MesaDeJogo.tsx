"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { personagem, RANKS, type Personagem } from "@/lib/personagens";
import { sons } from "@/lib/sons";
import { useSonsDoJogo } from "@/lib/useSons";
import { GRITOS, HUMANO, type EstadoT, type EventoT, type ExtrasSala, type JogadorT, type JogoMesa } from "@/lib/tipos";
import { Carta } from "./Carta";
import { BotaoSom } from "./BotaoSom";
import { CirculoMagico } from "./CirculoMagico";
import { BotaoTutorial } from "./Tutorial";

const valorDoId = (id: string) => Number(id.split("-")[0]);
const textoCartas = (e: EventoT) => e.cartas.map((c) => (c.coringa ? "🃏" : c.nome + c.naipe)).join(" ");
const GIROS = [-6, 4, -2, 7];

// Balão "explosão" de mangá, feito com clip-path.
const EXPLOSAO = (() => {
  const pontos: string[] = [];
  for (let k = 0; k < 28; k++) {
    const a = (Math.PI * 2 * k) / 28;
    const r = k % 2 ? 50 : 38;
    pontos.push(`${(50 + r * Math.cos(a)).toFixed(1)}% ${(50 + r * Math.sin(a)).toFixed(1)}%`);
  }
  return `polygon(${pontos.join(",")})`;
})();

function textoEvento(e: EventoT, nomes: string[]): string | null {
  const nome = e.jogador !== null ? nomes[e.jogador] : "";
  const alvo = e.alvo !== null ? nomes[e.alvo] : "";
  const euEnvolvido = e.jogador === HUMANO || e.alvo === HUMANO;
  switch (e.tipo) {
    case "inicio":
      return `▶ Nova batalha! ${nome} toma a iniciativa`;
    case "jogou":
      return `${nome} lançou ${textoCartas(e)}`;
    case "passou":
      return `${nome} recuou`;
    case "mesa_limpa":
      return `◇ Campo limpo. ${nome} ataca primeiro`;
    case "saiu":
      return `★ ${nome} concluiu a missão em ${e.posicao}º!`;
    case "revolucao":
      return "革命 REVOLUÇÃO! A ordem do mundo se inverteu";
    case "contra_revolucao":
      return "革命 Contra-revolução! A ordem foi restaurada";
    case "fim_rodada":
      return `${nome} ficou por último`;
    case "troca_forcada":
      return `⇄ ${nome} entregou ${euEnvolvido ? textoCartas(e) : `${e.quantidade ?? e.cartas.length} cartas`} a ${alvo}`;
    case "troca_devolucao":
      return `⇄ ${nome} devolveu ${euEnvolvido ? textoCartas(e) : `${e.quantidade ?? e.cartas.length} cartas`} a ${alvo}`;
    default:
      return null;
  }
}

function Rank({ titulo, grande }: { titulo: string | null; grande?: boolean }) {
  if (!titulo) return null;
  const r = RANKS[titulo] ?? RANKS.Neutro;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        style={{ color: r.cor, borderColor: r.cor, textShadow: `0 0 8px ${r.cor}` }}
        className={`border-2 font-impacto leading-none ${grande ? "px-2 py-0.5 text-2xl" : "px-1 text-sm"}`}
      >
        {r.rank}
      </span>
      <span className={`text-xs font-bold uppercase tracking-wider text-cyan-100/80 ${grande ? "" : "hidden sm:inline"}`}>{titulo}</span>
    </span>
  );
}

function Emblema({ p, grande, brilho }: { p: Personagem; grande?: boolean; brilho?: boolean }) {
  return (
    <span
      style={{ borderColor: p.cor, boxShadow: `0 0 ${brilho ? 22 : 10}px ${p.cor}` }}
      className={`flex shrink-0 rotate-45 items-center justify-center border-2 bg-slate-950 ${grande ? "h-12 w-12" : "h-11 w-11"}`}
    >
      <span className={`-rotate-45 ${grande ? "text-2xl" : "text-xl"}`}>{p.icone}</span>
    </span>
  );
}

function Grito({ texto, cor = "#fff" }: { texto: string; cor?: string }) {
  return (
    <div
      style={{ clipPath: EXPLOSAO, background: "#000" }}
      className="animate-grito absolute -top-12 left-1/2 z-10 -ml-[58px] flex h-[58px] w-[116px] items-center justify-center"
    >
      <div
        style={{ clipPath: EXPLOSAO, background: cor }}
        className="flex h-[52px] w-[108px] items-center justify-center font-impacto text-[15px] tracking-wide text-black"
      >
        {texto}
      </div>
    </div>
  );
}

const TEMPO_TURNO_MS = 30_000;
const DURACAO_GRITO_MS = 2500;

/** Barra que esvazia durante os 30 s da jogada (multiplayer). */
function BarraTempo({ prazo, agora }: { prazo: number; agora: number }) {
  const restante = Math.max(0, prazo - agora);
  const fracao = Math.min(1, restante / TEMPO_TURNO_MS);
  const urgente = restante < 10_000;
  return (
    <div className="flex items-center gap-2" aria-label={`${Math.ceil(restante / 1000)} segundos restantes`}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full transition-[width] duration-200 ${urgente ? "bg-rose-500" : "bg-cyan-300"}`}
          style={{ width: `${fracao * 100}%` }}
        />
      </div>
      <span className={`w-7 text-right text-xs font-bold tabular-nums ${urgente ? "animate-pulse text-rose-300" : "text-cyan-100"}`}>
        {Math.ceil(restante / 1000)}s
      </span>
    </div>
  );
}

function Adversario({
  i, jogadores, daVez, posicao, ultimoEvento, grito, prazo, agora,
}: {
  i: number;
  jogadores: JogadorT[];
  daVez: boolean;
  posicao?: number;
  ultimoEvento?: EventoT;
  grito?: { texto: string; id: number; em: number };
  prazo?: number | null;
  agora: number;
}) {
  const jogador = jogadores[i];
  const p = personagem(jogadores, i);
  const fora = jogador.humano && jogador.conectado === false;
  let fala: { texto: string; cor?: string } | null = null;
  if (grito && agora - grito.em < DURACAO_GRITO_MS) fala = { texto: grito.texto, cor: "#fef08a" };
  else if (!jogador.ativo && posicao) fala = { texto: "VITÓRIA!", cor: "#fde68a" };
  else if (daVez) fala = { texto: "……!", cor: "#e0f2fe" };
  else if (ultimoEvento?.jogador === i && ultimoEvento.tipo === "jogou") fala = { texto: "TOMA ESSA!!", cor: "#fecaca" };
  else if (jogador.passou) fala = { texto: "PASSO!", cor: "#fff" };

  return (
    <div
      style={daVez ? { borderColor: p.cor, boxShadow: `0 0 20px ${p.cor}aa` } : {}}
      className={`janela flex min-w-0 flex-col gap-2 px-2 pb-3 pt-4 transition sm:min-w-44 sm:px-4 ${!jogador.ativo ? "opacity-60" : ""}`}
    >
      {fala && <Grito key={`${fala.texto}-${grito?.id ?? 0}`} texto={fala.texto} cor={fala.cor} />}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className={daVez ? "animate-flutua" : ""}>
          <Emblema p={p} brilho={daVez} />
        </div>
        <div className="leading-tight">
          <div className="truncate font-fantasia text-base font-bold text-white sm:text-lg">{p.nome}</div>
          <div className="hidden text-xs tracking-wider text-cyan-200/80 sm:block">
            {p.classe.toUpperCase()} · LV.{p.nivel}
          </div>
          {fora && <div className="text-xs font-bold text-rose-300">📡 fora · servidor joga</div>}
        </div>
      </div>
      <Rank titulo={jogador.titulo} />
      {prazo != null && <BarraTempo prazo={prazo} agora={agora} />}
      {jogador.ativo ? (
        <div className="flex items-center gap-2">
          <div className="hidden -space-x-4 sm:flex">
            {Array.from({ length: Math.min(jogador.cartas, 7) }).map((_, k) => (
              <Carta key={k} tamanho="p" giro={(k - 3) * 3} />
            ))}
          </div>
          {/* "Barra de HP" = cartas na mão */}
          <div className="flex-1">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-gradient-to-r from-rose-500 to-amber-400" style={{ width: `${Math.min(100, (jogador.cartas / 13) * 100)}%` }} />
            </div>
            <div className="mt-0.5 text-right text-xs text-cyan-100/80">{jogador.cartas} cartas</div>
          </div>
        </div>
      ) : (
        <span className="text-sm font-bold tracking-wider text-amber-300 sm:text-base">★ {posicao}º LUGAR</span>
      )}
    </div>
  );
}

export function MesaDeJogo({ jogo, extras }: { jogo: JogoMesa; extras?: ExtrasSala | null }) {
  const estado = jogo.estado as EstadoT;
  const [selecao, setSelecao] = useState<string[]>([]);
  useSonsDoJogo(jogo);

  // Relógio da tela (para a barra de tempo e os gritos), só no multiplayer.
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!extras) return;
    const id = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(id);
  }, [extras]);

  const eu = estado.jogadores[HUMANO];
  const nomes = estado.jogadores.map((_, i) => personagem(estado.jogadores, i).nome);
  const euP = personagem(estado.jogadores, HUMANO);
  const minhaVez = estado.fase === "jogando" && estado.vez === HUMANO;
  const devolvendo = estado.devolucao != null;
  const aguardandoTrocas = estado.fase === "devolucao" && !devolvendo;
  const prazoDe = (i: number) =>
    extras?.prazo != null && (estado.vez === i || (estado.fase === "devolucao" && estado.jogadores[i].devolvendo))
      ? extras.prazo
      : null;
  const meuGrito = extras?.gritos[HUMANO];

  const idsMao = new Set(estado.mao.map((c) => c.id));
  const selecionadas = selecao.filter((id) => idsMao.has(id));

  const validas = new Set(estado.jogadas_validas.map((j) => `${valorDoId(j[0])}:${j.length}`));
  const valoresJogaveis = new Set(estado.jogadas_validas.map((j) => valorDoId(j[0])));
  const valorSel = selecionadas.length ? valorDoId(selecionadas[0]) : null;
  const selecaoValida =
    selecionadas.length > 0 &&
    selecionadas.every((id) => valorDoId(id) === valorSel) &&
    validas.has(`${valorSel}:${selecionadas.length}`);

  const colocacoes = new Map<number, number>();
  {
    let pos = 1;
    for (const e of jogo.log) {
      if (e.tipo === "inicio") pos = 1;
      if (e.tipo === "saiu" && e.jogador !== null) colocacoes.set(e.jogador, pos++);
    }
  }
  const ultimoEvento = [...jogo.log].reverse().find((e) => e.tipo === "jogou" || e.tipo === "passou");

  function clicarCarta(id: string) {
    sons.selecionar();
    if (devolvendo) {
      const limite = estado.devolucao ?? 0;
      setSelecao((s) =>
        s.includes(id) ? s.filter((x) => x !== id) : [...s.filter((x) => idsMao.has(x)), id].slice(-limite),
      );
      return;
    }
    if (!minhaVez) return;
    const valor = valorDoId(id);
    setSelecao((s) => {
      const atual = s.filter((x) => idsMao.has(x));
      if (atual.includes(id)) return atual.filter((x) => x !== id);
      if (atual.length && valorDoId(atual[0]) !== valor) return [id];
      const limite = estado.mesa ? estado.mesa.cartas.length : 4;
      return [...atual, id].slice(-limite);
    });
  }

  const textos = jogo.log
    .map((e) => textoEvento(e, nomes))
    .filter((t): t is string => t !== null)
    .slice(-9);

  let dica = "";
  if (aguardandoTrocas) dica = "Aguardando as trocas de cartas…";
  else if (devolvendo) dica = `Como Rank ${RANKS[eu.titulo ?? "Neutro"]?.rank}, escolha ${estado.devolucao} carta(s) para devolver.`;
  else if (minhaVez && estado.jogadas_validas.length === 0) dica = "Nenhuma habilidade supera o campo. Recue!";
  else if (minhaVez && !estado.mesa) dica = "Você ataca primeiro: lance de 1 a 4 cartas do mesmo valor.";
  else if (minhaVez && estado.mesa)
    dica = `Lance ${estado.mesa.cartas.length} carta(s) ${estado.revolucao ? "MENORES" : "maiores"} que o campo, ou recue.`;
  else if (estado.fase === "jogando" && !eu.ativo) dica = "Missão cumprida! Observando o resto da batalha.";
  else if (estado.fase === "jogando" && estado.vez !== null) dica = `Turno de ${nomes[estado.vez]}…`;

  const n = estado.mao.length;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-3 p-2 sm:gap-4 sm:p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-4">
          <span className="hidden font-fantasia text-xl font-black sm:inline sm:text-2xl tracking-wide text-amber-300 [text-shadow:0_0_12px_rgba(251,191,36,.5)]">
            PRESIDENTE
          </span>
          <span className="janela whitespace-nowrap px-3 py-0.5 text-sm font-bold tracking-widest">RODADA {estado.rodada}</span>
          {extras && (
            <span className="janela whitespace-nowrap px-3 py-0.5 text-sm font-bold tracking-widest text-amber-200">
              SALA {extras.codigo}
            </span>
          )}
          <span className="janela hidden px-3 py-0.5 text-sm font-bold tracking-widest sm:inline">
            {{ facil: "DUNGEON RANK C", medio: "DUNGEON RANK A", dificil: "DUNGEON RANK S" }[estado.nivel]}
          </span>
        </div>
        <div className="flex gap-2">
          <BotaoTutorial />
          <BotaoSom />
          <button onClick={jogo.sair} className="janela h-9 px-3 text-sm font-bold tracking-widest hover:bg-slate-800 sm:px-4">
            SAIR
          </button>
        </div>
      </header>

      <section className="grid grid-cols-3 gap-2 pt-10 sm:flex sm:flex-wrap sm:justify-center sm:gap-4">
        {estado.jogadores.map((j, i) =>
          i === HUMANO ? null : (
            <Adversario
              key={i}
              i={i}
              jogadores={estado.jogadores}
              daVez={estado.vez === i}
              posicao={colocacoes.get(i)}
              ultimoEvento={ultimoEvento}
              grito={extras?.gritos[i]}
              prazo={prazoDe(i)}
              agora={agora}
            />
          ),
        )}
      </section>

      {/* Campo de batalha */}
      <section className="flex min-h-52 flex-1 gap-4 sm:min-h-64">
        <div
          className={`relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-xl border p-6 transition-colors duration-700 ${
            estado.revolucao
              ? "border-rose-500/70 bg-[radial-gradient(ellipse_at_center,rgba(190,18,60,.45),rgba(15,23,42,.85)_70%)]"
              : "border-cyan-300/40 bg-[radial-gradient(ellipse_at_center,rgba(14,116,144,.35),rgba(15,23,42,.8)_70%)]"
          }`}
        >
          <CirculoMagico revolucao={estado.revolucao} />
          {estado.revolucao && (
            <>
              <div className="velocidade pointer-events-none absolute inset-[-50%] opacity-40" />
              <span className="impacto absolute left-3 top-3 -rotate-6 text-3xl text-rose-500 sm:left-6 sm:top-4 sm:text-5xl">
                革命 REVOLUÇÃO!!
              </span>
            </>
          )}
          {estado.mesa ? (
            <>
              <div key={`${estado.mesa.jogador}-${estado.mesa.cartas.map((c) => c.id).join()}`} className="relative flex -space-x-4">
                {estado.mesa.cartas.map((c, k) => (
                  <Carta key={c.id} carta={c} tamanho="g" animar giro={GIROS[k % GIROS.length]} />
                ))}
              </div>
              <p className="relative mt-4 rounded border border-cyan-300/40 bg-slate-950/70 px-3 text-sm font-bold tracking-wider">
                {personagem(estado.jogadores, estado.mesa.jogador).icone} {nomes[estado.mesa.jogador]}
              </p>
            </>
          ) : (
            <p className="relative font-fantasia text-xl tracking-[0.3em] text-cyan-100/60">
              {estado.fase === "jogando" ? "CAMPO VAZIO" : ""}
            </p>
          )}
          {textos.length > 0 && (
            <p className="absolute bottom-2 left-2 right-2 truncate text-center text-xs text-amber-200 md:hidden">
              {textos[textos.length - 1]}
            </p>
          )}
        </div>
        <aside className="janela hidden w-72 flex-col overflow-hidden p-4 text-sm md:flex">
          <h2 className="mb-2 border-b border-cyan-300/30 pb-1 text-xs font-bold tracking-[0.3em] text-cyan-200">◆ REGISTRO DE BATALHA</h2>
          <ol className="flex flex-1 flex-col justify-end gap-1">
            {textos.map((t, k) => (
              <li key={k} className={k === textos.length - 1 ? "font-bold text-amber-300" : "text-cyan-50/70"}>
                {t}
              </li>
            ))}
          </ol>
        </aside>
      </section>

      {/* Herói */}
      <section
        className={`janela p-4 transition ${minhaVez || devolvendo ? "border-amber-300 shadow-[0_0_24px_rgba(251,191,36,.35)]" : ""}`}
      >
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="relative">
            {meuGrito && agora - meuGrito.em < DURACAO_GRITO_MS && (
              <Grito key={meuGrito.id} texto={meuGrito.texto} cor="#fef08a" />
            )}
            <Emblema p={euP} grande brilho={minhaVez} />
          </div>
          <div className="leading-tight">
            <div className="font-fantasia text-xl font-bold text-white">{eu.nome}</div>
            <div className="text-xs tracking-wider text-cyan-200/80">INVOCADO · LV.{euP.nivel} · {eu.pontos} XP</div>
          </div>
          <Rank titulo={eu.titulo} grande />
          {minhaVez && <span className="impacto -rotate-3 text-2xl text-amber-300 sm:text-3xl">SUA VEZ!</span>}
          {dica && <span className="basis-full text-sm text-cyan-50 sm:flex-1 sm:basis-0 sm:text-base">{dica}</span>}
          {jogo.erro && (
            <button onClick={jogo.limparErro} className="rounded border border-rose-400 bg-rose-950/70 px-3 py-1 text-sm text-rose-100">
              ⚠ {jogo.erro} ✕
            </button>
          )}
        </div>

        {prazoDe(HUMANO) != null && (
          <div className="mt-3">
            <BarraTempo prazo={prazoDe(HUMANO)!} agora={agora} />
          </div>
        )}

        <div className="flex min-h-36 flex-wrap items-start justify-center gap-1.5 pt-6 sm:flex-nowrap sm:gap-0 sm:pt-8">
          {estado.mao.map((c, k) => {
            const meio = (n - 1) / 2;
            const giro = n > 1 ? (k - meio) * Math.min(3.5, 36 / n) : 0;
            const arco = Math.abs(k - meio) ** 2 * Math.min(0.8, 11 / n);
            const clicavel = devolvendo || (minhaVez && valoresJogaveis.has(c.valor));
            return (
              <div
                key={c.id}
                style={{ "--arco": `${arco}px` } as CSSProperties}
                className={`sm:mt-(--arco) ${k > 0 ? "sm:-ml-4" : ""}`}
              >
                <Carta
                  carta={c}
                  giro={giro}
                  soNoDesktop
                  selecionada={selecionadas.includes(c.id)}
                  desabilitada={minhaVez && !valoresJogaveis.has(c.valor)}
                  onClick={clicavel ? () => clicarCarta(c.id) : undefined}
                />
              </div>
            );
          })}
          {n === 0 && <p className="py-8 font-fantasia tracking-widest text-cyan-100/50">SEM CARTAS NA MÃO</p>}
        </div>

        <div className="mt-3 flex justify-center gap-4">
          {devolvendo ? (
            <button
              disabled={selecionadas.length !== estado.devolucao}
              onClick={() => jogo.devolver(selecionadas)}
              className="habilidade bg-gradient-to-r from-amber-500 to-amber-300 px-8 py-2 text-2xl text-slate-950"
            >
              DEVOLVER {estado.devolucao} CARTA(S)
            </button>
          ) : (
            <>
              <button
                disabled={!minhaVez || !selecaoValida}
                onClick={() => jogo.jogar(selecionadas)}
                className="habilidade bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500 px-7 py-2 text-2xl text-slate-950 sm:px-12 sm:text-3xl"
              >
                ATACAR!
              </button>
              <button
                disabled={!estado.pode_passar}
                onClick={jogo.passar}
                className="habilidade bg-slate-900 px-6 py-2 text-2xl text-cyan-100 sm:px-10 sm:text-3xl"
              >
                RECUAR
              </button>
            </>
          )}
        </div>

        {extras && (
          <div className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Gritos rápidos">
            {GRITOS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => extras.gritar(g.id)}
                className="rounded border border-cyan-300/40 bg-slate-950/60 px-2.5 py-1 font-impacto text-sm tracking-wide text-cyan-100 transition hover:border-amber-300 hover:text-amber-200"
              >
                {g.texto}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Resultado: ranking da guilda */}
      {estado.fase === "fim_rodada" && estado.resultado && (
        <div className="fixed inset-0 z-20 flex items-center justify-center overflow-hidden bg-slate-950/75 p-4">
          <div className="velocidade pointer-events-none absolute inset-[-50%] opacity-25" />
          <div className="janela animate-pop relative w-full max-w-lg p-4 sm:p-6">
            <p className="text-center text-xs tracking-[0.4em] text-cyan-200">— MISSÃO CONCLUÍDA —</p>
            <h2 className="impacto mt-1 text-center text-4xl text-amber-300 sm:text-5xl">RANKING DA GUILDA</h2>
            <ol className="mt-5 space-y-2">
              {estado.resultado.map((r, pos) => {
                const p = personagem(estado.jogadores, r.jogador);
                const rank = RANKS[r.titulo] ?? RANKS.Neutro;
                return (
                  <li
                    key={r.jogador}
                    style={{ borderColor: rank.cor + "99" }}
                    className={`flex items-center gap-3 rounded border bg-slate-950/60 px-3 py-2 ${
                      r.jogador === HUMANO ? "shadow-[0_0_14px_rgba(251,191,36,.5)]" : ""
                    }`}
                  >
                    <span className="w-14 font-impacto text-4xl leading-none" style={{ color: rank.cor, textShadow: `0 0 10px ${rank.cor}` }}>
                      {rank.rank}
                    </span>
                    <span className="text-xl">{p.icone}</span>
                    <span className="flex-1">
                      <span className="block font-fantasia font-bold text-white">{nomes[r.jogador]}</span>
                      <span className="text-xs uppercase tracking-wider text-cyan-100/70">
                        {pos + 1}º · {r.titulo}
                      </span>
                    </span>
                    <span className="font-bold text-amber-200">{estado.jogadores[r.jogador].pontos} XP</span>
                  </li>
                );
              })}
            </ol>
            <div className="mt-6 flex gap-3">
              <button onClick={jogo.sair} className="habilidade flex-1 bg-slate-900 py-2 text-lg text-cyan-100 sm:text-xl">
                VOLTAR À GUILDA
              </button>
              {extras && !extras.voceDono ? (
                <p className="flex flex-1 items-center justify-center text-center text-sm font-bold tracking-wider text-amber-200">
                  Aguardando o dono da sala…
                </p>
              ) : (
                <button
                  onClick={jogo.proximaRodada}
                  className="habilidade flex-1 bg-gradient-to-r from-amber-500 to-amber-300 py-2 text-lg text-slate-950 sm:text-xl"
                >
                  PRÓXIMA BATALHA!
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
