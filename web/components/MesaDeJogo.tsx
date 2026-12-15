"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { personagem, RANKS, type Personagem } from "@/lib/personagens";
import { sons } from "@/lib/sons";
import { useSonsDoJogo } from "@/lib/useSons";
import { GRITOS, HUMANO, type EstadoT, type EventoT, type ExtrasSala, type JogadorT, type JogoMesa } from "@/lib/tipos";
import { Carta } from "./Carta";
import { BotaoSom } from "./BotaoSom";
import { CirculoMagico } from "./CirculoMagico";
import { Emblema } from "./Emblema";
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

function EmblemaDe({ p, tamanho = 52, brilho, className }: { p: Personagem; tamanho?: number; brilho?: boolean; className?: string }) {
  return (
    <Emblema classe={p.emblema} cor={p.cor} tamanho={tamanho} brilho={brilho} titulo={`${p.nome}, ${p.classe}`} className={className} />
  );
}

/** Geometria da mesa redonda (telas grandes): altura da área, centro e tamanho da mesa, e o raio dos lugares. */
function geometriaMesa(adversarios: number) {
  return adversarios > 4
    ? { altura: "lg:h-[540px] lg:baixa:h-[420px]", centro: 66, mesa: "lg:top-[66%] lg:h-[54%]", raioX: 42, raioY: 55, largura: "lg:w-36", compacto: true }
    : { altura: "lg:h-[440px] lg:baixa:h-[330px]", centro: 65, mesa: "lg:top-[65%] lg:h-[60%]", raioX: 39, raioY: 50, largura: "lg:w-48 xl:w-52", compacto: false };
}

/** Onde cada adversário senta em volta da mesa redonda (telas grandes): da esquerda, por cima, até a direita. */
function lugarNaMesa(k: number, total: number) {
  const grau = total === 1 ? 90 : 180 - (k * 180) / (total - 1);
  const a = (grau * Math.PI) / 180;
  return { cos: Math.cos(a), sen: Math.sin(a) };
}

/** De onde as cartas jogadas por cada assento saem voando (celular e telas grandes). */
function origemDoVoo(i: number, total: number): CSSProperties {
  if (i === HUMANO) return { "--dxm": "0px", "--dym": "260px", "--dxl": "0px", "--dyl": "330px" } as CSSProperties;
  const k = i - 1;
  const { cos, sen } = lugarNaMesa(k, total - 1);
  return {
    "--dxm": `${((k % 3) - 1) * 110}px`,
    "--dym": "-190px",
    "--dxl": `${Math.round(cos * 400)}px`,
    "--dyl": `${Math.round(-sen * 200)}px`,
  } as CSSProperties;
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

/** Janela "tem certeza?" antes de abandonar a partida. */
function ConfirmarSaida({ naSala, onFicar, onSair }: { naSala: boolean; onFicar: () => void; onSair: () => void }) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4"
      onClick={onFicar}
      onKeyDown={(e) => e.key === "Escape" && onFicar()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="titulo-sair"
        aria-describedby="texto-sair"
        onClick={(e) => e.stopPropagation()}
        className="janela animate-pop w-full max-w-md p-5 sm:p-6"
      >
        <p className="text-xs tracking-[0.4em] text-cyan-200">— ATENÇÃO, HERÓI —</p>
        <h2 id="titulo-sair" className="impacto mt-1 text-4xl text-amber-300">
          {naSala ? "SAIR DA SALA?" : "ABANDONAR A BATALHA?"}
        </h2>
        <p id="texto-sair" className="mt-3 text-cyan-50/90">
          {naSala
            ? "A partida continua sem você: o servidor passa a jogar no seu lugar, e você não volta para esta sala."
            : "A partida atual vai ser perdida, junto com o XP desta mesa."}
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            autoFocus
            onClick={onFicar}
            className="habilidade flex-1 bg-gradient-to-r from-amber-500 to-amber-300 py-2 text-xl text-slate-950"
          >
            CONTINUAR<span className="hidden sm:inline"> JOGANDO</span>
          </button>
          <button
            type="button"
            onClick={onSair}
            className="habilidade flex-1 border-rose-400 bg-rose-950/80 py-2 text-xl text-rose-100"
          >
            SAIR
          </button>
        </div>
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
  i, jogadores, daVez, posicao, lugarFinal, ultimoEvento, grito, prazo, agora, compacto,
}: {
  i: number;
  jogadores: JogadorT[];
  daVez: boolean;
  posicao?: number; // em que lugar saiu (só quem terminou as cartas)
  lugarFinal?: number; // colocação no fim da rodada (inclui o último)
  ultimoEvento?: EventoT;
  grito?: { texto: string; id: number; em: number };
  prazo?: number | null;
  agora: number;
  compacto?: boolean; // mesa cheia (telas grandes): cartão menor, sem a linha da classe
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
      className={`janela flex min-w-0 flex-col gap-2 px-2 pb-3 pt-4 transition sm:min-w-44 sm:px-4 lg:min-w-0 ${compacto ? "lg:gap-1.5 lg:px-3 lg:pb-2 lg:pt-3" : "lg:baixa:gap-1.5 lg:baixa:pb-2 lg:baixa:pt-3"} ${!jogador.ativo ? "opacity-60" : ""}`}
    >
      {fala && <Grito key={`${fala.texto}-${grito?.id ?? 0}`} texto={fala.texto} cor={fala.cor} />}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className={daVez ? "animate-flutua" : ""}>
          <EmblemaDe p={p} brilho={daVez} className={`h-10 w-10 sm:h-13 sm:w-13 ${compacto ? "lg:h-10 lg:w-10" : "lg:baixa:h-10 lg:baixa:w-10"}`} />
        </div>
        <div className="leading-tight">
          <div className="truncate font-fantasia text-base font-bold text-white sm:text-lg">{p.nome}</div>
          <div className={`hidden text-xs tracking-wider text-cyan-200/80 sm:block ${compacto ? "lg:hidden" : "lg:baixa:hidden"}`}>
            {p.classe.toUpperCase()} · LV.{p.nivel}
          </div>
          {fora && <div className="text-xs font-bold text-rose-300">📡 fora · servidor joga</div>}
        </div>
      </div>
      <Rank titulo={jogador.titulo} />
      {prazo != null && <BarraTempo prazo={prazo} agora={agora} />}
      {jogador.ativo ? (
        <div className="flex items-center gap-2">
          <div className="hidden -space-x-4 sm:flex lg:hidden">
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
        <span className="text-sm font-bold tracking-wider text-amber-300 sm:text-base">★ {posicao ?? lugarFinal}º LUGAR</span>
      )}
    </div>
  );
}

export function MesaDeJogo({ jogo, extras }: { jogo: JogoMesa; extras?: ExtrasSala | null }) {
  const estado = jogo.estado as EstadoT;
  const [selecao, setSelecao] = useState<string[]>([]);
  const [confirmandoSaida, setConfirmandoSaida] = useState(false);
  useSonsDoJogo(jogo);

  // Relógio da tela (para a barra de tempo e os gritos), só no multiplayer.
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!extras) return;
    const id = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(id);
  }, [extras]);

  // Revolução: a tela treme e pisca em vermelho.
  const telaRef = useRef<HTMLElement>(null);
  const claraoRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const virou = jogo.ultimos.eventos.some((e) => e.tipo === "revolucao" || e.tipo === "contra_revolucao");
    if (!virou || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    telaRef.current?.animate(
      [
        { transform: "none" },
        { transform: "translate(-9px, 4px)" },
        { transform: "translate(8px, -5px)" },
        { transform: "translate(-6px, 3px)" },
        { transform: "translate(4px, -2px)" },
        { transform: "none" },
      ],
      { duration: 550 },
    );
    claraoRef.current?.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 800, easing: "ease-out" });
  }, [jogo.ultimos]);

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
  const total = estado.jogadores.length;
  const adversarios = total - 1;
  const geo = geometriaMesa(adversarios);

  return (
    <main ref={telaRef} className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-3 p-2 sm:gap-4 sm:p-4 lg:baixa:gap-2 lg:baixa:pt-1 lg:baixa:pb-1">
      {/* Clarão vermelho da revolução */}
      <div ref={claraoRef} className="pointer-events-none fixed inset-0 z-30 bg-[radial-gradient(circle_at_50%_45%,rgba(244,63,94,.85),rgba(127,29,29,.4)_45%,transparent_75%)] opacity-0" />
      {/* Faixa "SUA VEZ!": só quando você abre o campo (início da rodada ou mesa limpa), para não cansar */}
      {minhaVez && !estado.mesa && (
        <div key={jogo.ultimos.seq} className="pointer-events-none fixed inset-x-0 top-[38%] z-30 flex justify-center overflow-hidden py-6">
          <div className="animate-faixa border-y-[3px] border-black bg-gradient-to-r from-amber-500 via-amber-200 to-amber-500 px-16 py-1 shadow-[0_0_40px_rgba(251,191,36,.6)] sm:px-28">
            <span className="block skew-x-[14deg] font-impacto text-6xl tracking-wider text-slate-900 sm:text-8xl">SUA VEZ!</span>
          </div>
        </div>
      )}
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
          <button
            onClick={() => setConfirmandoSaida(true)}
            className="janela h-9 px-3 text-sm font-bold tracking-widest hover:bg-slate-800 sm:px-4"
          >
            SAIR
          </button>
        </div>
      </header>

      <div className="flex flex-1 gap-4">
      <section
        className={`grid flex-1 grid-cols-3 gap-2 pt-10 sm:flex sm:flex-wrap sm:justify-center sm:gap-4 lg:relative lg:block lg:pt-0 ${
          geo.altura
        }`}
      >
        {estado.jogadores.map((j, i) => {
          if (i === HUMANO) return null;
          const { cos, sen } = lugarNaMesa(i - 1, adversarios);
          const lugar = { "--x": `${50 + geo.raioX * cos}%`, "--y": `${geo.centro - geo.raioY * sen}%` } as CSSProperties;
          return (
            <div
              key={i}
              style={lugar}
              className={`min-w-0 lg:absolute lg:left-(--x) lg:top-(--y) lg:z-10 lg:-translate-x-1/2 lg:-translate-y-1/2 ${geo.largura}`}
            >
            <Adversario
              key={i}
              i={i}
              jogadores={estado.jogadores}
              daVez={estado.vez === i}
              posicao={colocacoes.get(i)}
              lugarFinal={(estado.resultado?.findIndex((r) => r.jogador === i) ?? -1) + 1 || undefined}
              ultimoEvento={ultimoEvento}
              grito={extras?.gritos[i]}
              prazo={prazoDe(i)}
              agora={agora}
              compacto={geo.compacto}
            />
            </div>
          );
        })}

        {/* Campo de batalha: retângulo no celular, mesa redonda nas telas grandes */}
        <div
          className={`relative col-span-3 flex min-h-52 basis-full flex-col items-center justify-center overflow-hidden rounded-xl border p-6 transition-colors duration-700 sm:min-h-64 lg:absolute lg:left-1/2 ${geo.mesa} lg:min-h-0 lg:w-[56%] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[50%] lg:border-2 lg:p-3 ${
            estado.revolucao
              ? "lg:pt-20 lg:baixa:pt-12 border-rose-500/70 bg-[radial-gradient(ellipse_at_center,rgba(190,18,60,.45),rgba(15,23,42,.85)_70%)]"
              : "border-cyan-300/40 bg-[radial-gradient(ellipse_at_center,rgba(14,116,144,.35),rgba(15,23,42,.8)_70%)]"
          }`}
        >
          <CirculoMagico revolucao={estado.revolucao} />
          {estado.revolucao && (
            <>
              <div className="velocidade pointer-events-none absolute inset-[-50%] opacity-40" />
              <span className="impacto absolute left-3 top-3 z-10 -rotate-6 text-3xl text-rose-500 sm:left-6 sm:top-4 sm:text-5xl lg:left-1/2 lg:top-[8%] lg:-translate-x-1/2 lg:whitespace-nowrap lg:text-3xl lg:baixa:top-[5%] lg:baixa:text-2xl">
                革命 REVOLUÇÃO!!
              </span>
            </>
          )}
          {estado.mesa ? (
            <>
              <div
                key={`${estado.mesa.jogador}-${estado.mesa.cartas.map((c) => c.id).join()}`}
                style={origemDoVoo(estado.mesa.jogador, total)}
                className="relative flex -space-x-4 [--dx:var(--dxm)] [--dy:var(--dym)] lg:[--dx:var(--dxl)] lg:[--dy:var(--dyl)]"
              >
                {estado.mesa.cartas.map((c, k) => (
                  <div key={c.id} className="animate-voar" style={{ animationDelay: `${k * 70}ms` }}>
                    <Carta carta={c} tamanho="g" giro={GIROS[k % GIROS.length]} />
                  </div>
                ))}
              </div>
              <p className="relative mt-4 flex items-center gap-1.5 rounded border border-cyan-300/40 bg-slate-950/70 px-2 text-sm font-bold tracking-wider">
                <EmblemaDe p={personagem(estado.jogadores, estado.mesa.jogador)} tamanho={18} /> {nomes[estado.mesa.jogador]}
              </p>
            </>
          ) : (
            <p className="relative font-fantasia text-xl tracking-[0.3em] text-cyan-100/60">
              {estado.fase === "jogando" ? "CAMPO VAZIO" : ""}
            </p>
          )}
          {textos.length > 0 && (
            <p className="absolute bottom-2 left-2 right-2 truncate text-center text-xs text-amber-200 lg:bottom-5 lg:left-[18%] lg:right-[18%] xl:hidden">
              {textos[textos.length - 1]}
            </p>
          )}
        </div>
        </section>
        <aside className="janela hidden w-72 shrink-0 flex-col overflow-hidden p-4 text-sm xl:flex">
          <h2 className="mb-2 border-b border-cyan-300/30 pb-1 text-xs font-bold tracking-[0.3em] text-cyan-200">◆ REGISTRO DE BATALHA</h2>
          <ol className="flex flex-1 flex-col justify-end gap-1">
            {textos.map((t, k) => (
              <li key={k} className={k === textos.length - 1 ? "font-bold text-amber-300" : "text-cyan-50/70"}>
                {t}
              </li>
            ))}
          </ol>
        </aside>
      </div>

      {/* Herói */}
      <section
        className={`janela p-4 transition lg:baixa:p-3 ${minhaVez || devolvendo ? "border-amber-300 shadow-[0_0_24px_rgba(251,191,36,.35)]" : ""}`}
      >
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="relative">
            {meuGrito && agora - meuGrito.em < DURACAO_GRITO_MS && (
              <Grito key={meuGrito.id} texto={meuGrito.texto} cor="#fef08a" />
            )}
            <EmblemaDe p={euP} tamanho={60} brilho={minhaVez} />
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
          <div className="mt-3 lg:baixa:mt-1">
            <BarraTempo prazo={prazoDe(HUMANO)!} agora={agora} />
          </div>
        )}

        <div key={estado.rodada} className="flex min-h-36 flex-wrap items-start justify-center gap-1.5 pt-6 sm:flex-nowrap sm:gap-0 sm:pt-8 lg:baixa:pt-3">
          {estado.mao.map((c, k) => {
            const meio = (n - 1) / 2;
            const giro = n > 1 ? (k - meio) * Math.min(3.5, 36 / n) : 0;
            const arco = Math.abs(k - meio) ** 2 * Math.min(0.8, 11 / n);
            const clicavel = devolvendo || (minhaVez && valoresJogaveis.has(c.valor));
            return (
              <div
                key={c.id}
                style={{ "--arco": `${arco}px`, "--dx": `${(meio - k) * 28}px`, animationDelay: `${k * 45}ms` } as CSSProperties}
                className={`animate-dar sm:mt-(--arco) ${k > 0 ? "sm:-ml-4" : ""}`}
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

        <div className="mt-3 flex justify-center gap-4 lg:baixa:mt-1">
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
                className="habilidade bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500 px-7 py-2 text-2xl text-slate-950 sm:px-12 sm:text-3xl lg:baixa:py-1.5 lg:baixa:text-2xl"
              >
                ATACAR!
              </button>
              <button
                disabled={!estado.pode_passar}
                onClick={jogo.passar}
                className="habilidade bg-slate-900 px-6 py-2 text-2xl text-cyan-100 sm:px-10 sm:text-3xl lg:baixa:py-1.5 lg:baixa:text-2xl"
              >
                RECUAR
              </button>
            </>
          )}
        </div>

        {extras && (
          <div
            className="mt-4 flex flex-wrap justify-center gap-2 lg:absolute lg:bottom-3 lg:right-3 lg:mt-0 lg:w-56 lg:justify-end"
            aria-label="Gritos rápidos"
          >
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

      {confirmandoSaida && (
        <ConfirmarSaida naSala={!!extras} onFicar={() => setConfirmandoSaida(false)} onSair={jogo.sair} />
      )}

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
                    style={{ borderColor: rank.cor + "99", animationDelay: `${0.3 + (estado.resultado!.length - 1 - pos) * 0.45}s` }}
                    className={`animate-revelar flex items-center gap-3 rounded border bg-slate-950/60 py-2 pl-2 pr-4 sm:gap-4 ${
                      r.jogador === HUMANO ? "shadow-[0_0_14px_rgba(251,191,36,.5)]" : ""
                    }`}
                  >
                    <span
                      className="animate-carimbo w-12 shrink-0 text-center font-impacto text-4xl leading-none"
                      style={{
                        color: rank.cor,
                        textShadow: `0 0 10px ${rank.cor}`,
                        animationDelay: `${0.5 + (estado.resultado!.length - 1 - pos) * 0.45}s`,
                      }}
                    >
                      {rank.rank}
                    </span>
                    <EmblemaDe p={p} tamanho={36} />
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
