"use client";

import { useState } from "react";
import type { Jogo } from "@/lib/useJogo";
import { HUMANO, type EstadoT, type EventoT, type JogadorT } from "@/lib/tipos";
import { Carta } from "./Carta";

const valorDoId = (id: string) => Number(id.split("-")[0]);
const textoCartas = (e: EventoT) => e.cartas.map((c) => (c.coringa ? "🃏" : c.nome + c.naipe)).join(" ");

function textoEvento(e: EventoT, nomes: string[]): string | null {
  const nome = e.jogador !== null ? nomes[e.jogador] : "";
  const alvo = e.alvo !== null ? nomes[e.alvo] : "";
  const euEnvolvido = e.jogador === HUMANO || e.alvo === HUMANO;
  switch (e.tipo) {
    case "inicio":
      return `— Nova rodada: ${nome} começa —`;
    case "jogou":
      return `${nome} jogou ${textoCartas(e)}`;
    case "passou":
      return `${nome} passou`;
    case "mesa_limpa":
      return `Mesa limpa, ${nome} abre`;
    case "saiu":
      return `★ ${nome} acabou as cartas (${e.posicao}º)`;
    case "revolucao":
      return "⚡ REVOLUÇÃO! O 3 virou a carta mais forte";
    case "contra_revolucao":
      return "⚡ Contra-revolução! Ordem normal de novo";
    case "fim_rodada":
      return `${nome} ficou por último`;
    case "troca_forcada":
      return `${nome} entregou ${euEnvolvido ? textoCartas(e) : `${e.cartas.length} cartas`} para ${alvo}`;
    case "troca_devolucao":
      return `${nome} devolveu ${euEnvolvido ? textoCartas(e) : `${e.cartas.length} cartas`} para ${alvo}`;
    default:
      return null;
  }
}

function Selo({ titulo }: { titulo: string | null }) {
  if (!titulo || titulo === "Neutro") return null;
  const cor =
    titulo === "Presidente"
      ? "bg-amber-400 text-slate-900"
      : titulo === "Vice-Presidente"
        ? "bg-amber-200 text-slate-900"
        : titulo === "Cu"
          ? "bg-stone-700 text-white"
          : "bg-stone-500 text-white";
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cor}`}>{titulo}</span>;
}

function Adversario({ jogador, daVez, posicao }: { jogador: JogadorT; daVez: boolean; posicao?: number }) {
  return (
    <div
      className={`flex min-w-36 flex-col items-center gap-2 rounded-xl border p-3 transition ${
        daVez ? "border-amber-400 bg-amber-400/10 shadow-[0_0_24px_rgba(251,191,36,.35)]" : "border-white/10 bg-black/25"
      } ${!jogador.ativo ? "opacity-60" : ""}`}
    >
      <div className="flex items-center gap-2">
        <span className="font-bold">{jogador.nome}</span>
        <Selo titulo={jogador.titulo} />
      </div>
      <div className="flex h-10 items-center">
        {jogador.ativo ? (
          <>
            <div className="flex -space-x-5">
              {Array.from({ length: Math.min(jogador.cartas, 8) }).map((_, i) => (
                <Carta key={i} tamanho="p" />
              ))}
            </div>
            <span className="ml-2 text-sm text-white/80">{jogador.cartas}</span>
          </>
        ) : (
          <span className="text-sm font-semibold text-amber-300">★ Saiu em {posicao}º</span>
        )}
      </div>
      <div className="h-4 text-xs text-white/60">
        {daVez ? <span className="animate-pulse text-amber-300">pensando…</span> : jogador.passou ? "passou" : ""}
      </div>
    </div>
  );
}

export function MesaDeJogo({ jogo }: { jogo: Jogo }) {
  const estado = jogo.estado as EstadoT;
  const [selecao, setSelecao] = useState<string[]>([]);

  const nomes = estado.jogadores.map((j) => j.nome);
  const eu = estado.jogadores[HUMANO];
  const minhaVez = estado.fase === "jogando" && estado.vez === HUMANO;
  const devolvendo = estado.fase === "devolucao";

  // Só vale a seleção de cartas que ainda estão na mão (depois de jogar, ela some sozinha).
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

  function clicarCarta(id: string) {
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
      // Clicar numa carta de outro valor troca a seleção.
      if (atual.length && valorDoId(atual[0]) !== valor) return [id];
      const limite = estado.mesa ? estado.mesa.cartas.length : 4;
      return [...atual, id].slice(-limite);
    });
  }

  const textos = jogo.log
    .map((e) => textoEvento(e, nomes))
    .filter((t): t is string => t !== null)
    .slice(-11);

  let dica = "";
  if (devolvendo) dica = `Você é ${eu.titulo}: escolha ${estado.devolucao} carta(s) para devolver.`;
  else if (minhaVez && estado.jogadas_validas.length === 0) dica = "Você não tem jogada que supere a mesa. Passe a vez.";
  else if (minhaVez && !estado.mesa) dica = "Sua vez de abrir: jogue 1 a 4 cartas do mesmo valor.";
  else if (minhaVez && estado.mesa)
    dica = `Sua vez: jogue ${estado.mesa.cartas.length} carta(s) ${estado.revolucao ? "menores" : "maiores"} que a mesa, ou passe.`;
  else if (estado.fase === "jogando" && estado.vez !== null) dica = `Vez de ${nomes[estado.vez]}…`;
  else if (estado.fase === "jogando" && !eu.ativo) dica = "Você já saiu! Aguarde o fim da rodada.";

  return (
    <main className="flex flex-1 flex-col gap-4 p-4">
      {/* Barra superior */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xl font-black">
            <span className="text-amber-400">♠</span> Presidente
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm">Rodada {estado.rodada}</span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm capitalize">
            {{ facil: "Fácil", medio: "Médio", dificil: "Difícil" }[estado.nivel]}
          </span>
          {estado.revolucao && (
            <span className="animate-pulse rounded-full bg-violet-600 px-3 py-1 text-sm font-bold">⚡ Revolução</span>
          )}
        </div>
        <button onClick={jogo.sair} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20">
          Sair
        </button>
      </header>

      {/* Adversários */}
      <section className="flex flex-wrap justify-center gap-3">
        {estado.jogadores.map((j, i) =>
          i === HUMANO ? null : (
            <Adversario key={i} jogador={j} daVez={estado.vez === i} posicao={colocacoes.get(i)} />
          ),
        )}
      </section>

      {/* Mesa + histórico */}
      <section className="flex flex-1 gap-4">
        <div
          className={`flex flex-1 flex-col items-center justify-center rounded-[48px] border-8 p-6 shadow-inner ${
            estado.revolucao ? "border-violet-900/80 bg-violet-950/40" : "border-amber-950/70 bg-emerald-800/60"
          }`}
        >
          {estado.mesa ? (
            <>
              <div className="flex gap-2">
                {estado.mesa.cartas.map((c) => (
                  <Carta key={c.id} carta={c} tamanho="g" />
                ))}
              </div>
              <p className="mt-3 text-sm text-white/70">jogado por {nomes[estado.mesa.jogador]}</p>
            </>
          ) : (
            <p className="text-white/40">{estado.fase === "jogando" ? "Mesa vazia" : ""}</p>
          )}
        </div>
        <aside className="hidden w-72 flex-col overflow-hidden rounded-xl bg-black/30 p-3 text-sm md:flex">
          <h2 className="mb-2 font-bold text-white/80">Histórico</h2>
          <ol className="flex flex-1 flex-col justify-end gap-1 text-white/75">
            {textos.map((t, i) => (
              <li key={i} className={i === textos.length - 1 ? "font-semibold text-white" : ""}>
                {t}
              </li>
            ))}
          </ol>
        </aside>
      </section>

      {/* Minha área */}
      <section
        className={`rounded-2xl border p-4 transition ${
          minhaVez || devolvendo ? "border-amber-400 bg-amber-400/10" : "border-white/10 bg-black/30"
        }`}
      >
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <span className="font-bold">{eu.nome}</span>
          <Selo titulo={eu.titulo} />
          <span className="text-sm text-white/60">{eu.pontos} pts</span>
          <span className="flex-1 text-sm text-amber-200">{dica}</span>
          {jogo.erro && (
            <button onClick={jogo.limparErro} className="rounded-lg bg-red-600/80 px-3 py-1 text-sm">
              {jogo.erro} ✕
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-end justify-center gap-1 pt-4">
          {estado.mao.map((c) => {
            const clicavel = devolvendo || (minhaVez && valoresJogaveis.has(c.valor));
            return (
              <Carta
                key={c.id}
                carta={c}
                selecionada={selecionadas.includes(c.id)}
                desabilitada={minhaVez && !valoresJogaveis.has(c.valor)}
                onClick={clicavel ? () => clicarCarta(c.id) : undefined}
              />
            );
          })}
          {estado.mao.length === 0 && <p className="py-6 text-white/50">Sem cartas na mão.</p>}
        </div>

        <div className="mt-4 flex justify-center gap-3">
          {devolvendo ? (
            <button
              disabled={selecionadas.length !== estado.devolucao}
              onClick={() => jogo.devolver(selecionadas)}
              className="rounded-xl bg-amber-400 px-6 py-2 font-bold text-slate-900 disabled:opacity-40"
            >
              Devolver {estado.devolucao} carta(s)
            </button>
          ) : (
            <>
              <button
                disabled={!minhaVez || !selecaoValida}
                onClick={() => jogo.jogar(selecionadas)}
                className="rounded-xl bg-amber-400 px-6 py-2 font-bold text-slate-900 transition hover:bg-amber-300 disabled:opacity-40"
              >
                Jogar {selecionadas.length > 0 ? `(${selecionadas.length})` : ""}
              </button>
              <button
                disabled={!estado.pode_passar}
                onClick={jogo.passar}
                className="rounded-xl bg-white/15 px-6 py-2 font-bold transition hover:bg-white/25 disabled:opacity-40"
              >
                Passar
              </button>
            </>
          )}
        </div>
      </section>

      {/* Fim de rodada */}
      {estado.fase === "fim_rodada" && estado.resultado && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-center text-2xl font-black">Fim da rodada {estado.rodada}</h2>
            <ol className="mt-5 space-y-2">
              {estado.resultado.map((r, pos) => (
                <li
                  key={r.jogador}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 ${
                    r.jogador === HUMANO ? "bg-amber-400/15 ring-1 ring-amber-400" : "bg-white/5"
                  }`}
                >
                  <span className="w-6 font-bold text-white/60">{pos + 1}º</span>
                  <span className="flex-1 font-semibold">{nomes[r.jogador]}</span>
                  <Selo titulo={r.titulo} />
                  <span className="w-14 text-right text-sm text-white/70">{estado.jogadores[r.jogador].pontos} pts</span>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex gap-3">
              <button onClick={jogo.sair} className="flex-1 rounded-xl bg-white/10 py-2 font-semibold hover:bg-white/20">
                Menu
              </button>
              <button
                onClick={jogo.proximaRodada}
                className="flex-1 rounded-xl bg-amber-400 py-2 font-black text-slate-900 hover:bg-amber-300"
              >
                Próxima rodada
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
