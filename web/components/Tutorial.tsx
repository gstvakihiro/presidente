"use client";

import { useState, type ReactNode } from "react";
import { usePreferencia } from "@/lib/preferencias";
import type { CartaT } from "@/lib/tipos";
import { Carta } from "./Carta";

const NOMES: Record<number, string> = { 11: "J", 12: "Q", 13: "K", 14: "A", 15: "2" };
const c = (valor: number, naipe: string): CartaT => ({
  id: `${valor}-${naipe}`,
  valor,
  nome: NOMES[valor] ?? String(valor),
  naipe,
  coringa: false,
});

function Fileira({ cartas, rotulo }: { cartas: CartaT[]; rotulo?: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex -space-x-3">
        {cartas.map((carta) => (
          <Carta key={carta.id} carta={carta} tamanho="p" />
        ))}
      </div>
      {rotulo && <span className="text-xs text-cyan-100/80">{rotulo}</span>}
    </div>
  );
}

const Ok = ({ children }: { children: ReactNode }) => <span className="font-bold text-emerald-300">✔ {children}</span>;
const Nao = ({ children }: { children: ReactNode }) => <span className="font-bold text-rose-300">✘ {children}</span>;

const PAGINAS: { titulo: string; corpo: ReactNode }[] = [
  {
    titulo: "Bem-vindo, herói!",
    corpo: (
      <>
        <p>
          O objetivo é simples: <b className="text-amber-300">se livrar de todas as cartas primeiro</b>.
        </p>
        <p>
          Quem sai primeiro vira <b className="text-amber-300">Presidente (Rank S)</b>. O último a ficar com cartas vira{" "}
          <b className="text-stone-400">Cu (Rank F)</b>, e na próxima rodada vai pagar por isso.
        </p>
      </>
    ),
  },
  {
    titulo: "A força das cartas",
    corpo: (
      <>
        <p>O naipe não importa, só o valor. Do mais fraco ao mais forte:</p>
        <div className="flex justify-center">
          <Fileira
            cartas={[3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((v, k) => c(v, ["♣", "♥", "♠", "♦"][k % 4]))}
            rotulo="3 é a mais fraca · 2 é a mais forte"
          />
        </div>
        <p className="text-sm text-cyan-100/70">Com coringas ativados, eles ficam acima de tudo.</p>
      </>
    ),
  },
  {
    titulo: "Como atacar",
    corpo: (
      <>
        <p>
          Quem abre o campo lança <b>1 a 4 cartas do mesmo valor</b>. Os próximos precisam lançar a{" "}
          <b className="text-amber-300">mesma quantidade</b>, com valor <b className="text-amber-300">maior</b>.
        </p>
        <div className="flex flex-wrap items-end justify-center gap-6">
          <Fileira cartas={[c(7, "♣"), c(7, "♥")]} rotulo="no campo" />
          <div className="flex flex-col items-center gap-1 text-sm">
            <Fileira cartas={[c(9, "♦"), c(9, "♠")]} />
            <Ok>par maior</Ok>
          </div>
          <div className="flex flex-col items-center gap-1 text-sm">
            <Fileira cartas={[c(13, "♠")]} />
            <Nao>só 1 carta</Nao>
          </div>
          <div className="flex flex-col items-center gap-1 text-sm">
            <Fileira cartas={[c(5, "♦"), c(5, "♠")]} />
            <Nao>par menor</Nao>
          </div>
        </div>
      </>
    ),
  },
  {
    titulo: "Recuar e campo limpo",
    corpo: (
      <>
        <p>
          Na sua vez você pode <b>recuar</b> (passar), mesmo tendo jogada. Às vezes vale guardar as cartas fortes!
        </p>
        <p>
          Quando todos recuam, o <b className="text-cyan-300">campo é limpo</b> e quem jogou por último ataca de novo, com
          o que quiser.
        </p>
      </>
    ),
  },
  {
    titulo: "革命 Revolução",
    corpo: (
      <>
        <div className="flex justify-center">
          <Fileira cartas={[c(8, "♣"), c(8, "♦"), c(8, "♥"), c(8, "♠")]} rotulo="uma quadra…" />
        </div>
        <p>
          …<b className="text-rose-400">inverte a ordem do mundo</b>: o 3 vira a carta mais forte e o 2, a mais fraca. A
          partir daí, é preciso jogar cartas <b>menores</b>.
        </p>
        <p className="text-sm text-cyan-100/70">Outra quadra faz a contra-revolução e tudo volta ao normal.</p>
      </>
    ),
  },
  {
    titulo: "Ranks e a troca de cartas",
    corpo: (
      <>
        <p>No começo de cada nova rodada:</p>
        <ul className="list-inside list-disc space-y-1">
          <li>
            O <b className="text-stone-400">Rank F</b> entrega suas <b>2 melhores cartas</b> ao{" "}
            <b className="text-amber-300">Rank S</b>, que devolve 2 cartas à escolha dele.
          </li>
          <li>
            Com 4+ jogadores, o <b>Rank E</b> e o <b className="text-pink-300">Rank A</b> trocam 1 carta do mesmo jeito.
          </li>
          <li>O Rank F começa a rodada.</li>
        </ul>
      </>
    ),
  },
  {
    titulo: "Controles",
    corpo: (
      <ul className="list-inside list-disc space-y-1">
        <li>Clique nas cartas para selecionar (elas brilham e sobem).</li>
        <li>
          <b className="font-impacto tracking-wide text-amber-300">ATACAR!</b> lança as selecionadas.{" "}
          <b className="font-impacto tracking-wide text-cyan-200">RECUAR</b> passa a vez.
        </li>
        <li>Cartas apagadas não podem ser jogadas agora.</li>
        <li>🔊 liga ou desliga os sons. 📖 abre este guia de novo.</li>
      </ul>
    ),
  },
];

/** Botão "📖" que abre o guia. Com `autoAbrir`, o guia aparece sozinho na primeira visita. */
export function BotaoTutorial({ autoAbrir = false, comTexto = false }: { autoAbrir?: boolean; comTexto?: boolean }) {
  const [visto, setVisto] = usePreferencia("tutorial-visto", false, true);
  const [aberto, setAberto] = useState(false);
  const [pagina, setPagina] = useState(0);
  const mostrar = aberto || (autoAbrir && !visto);

  function fechar() {
    setAberto(false);
    setVisto(true);
    setPagina(0);
  }

  const p = PAGINAS[pagina];
  const ultima = pagina === PAGINAS.length - 1;

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        title="Como jogar"
        aria-label="Como jogar"
        className={`janela flex h-9 items-center justify-center gap-2 text-lg hover:bg-slate-800 ${comTexto ? "px-3" : "w-9"}`}
      >
        📖{comTexto && <span className="text-sm font-bold tracking-widest">COMO JOGAR</span>}
      </button>

      {mostrar && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4" onClick={fechar}>
          <div
            role="dialog"
            aria-modal
            aria-label="Como jogar"
            onClick={(e) => e.stopPropagation()}
            className="janela animate-pop w-full max-w-lg p-5 sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-cyan-300/30 pb-2 text-xs tracking-[0.3em] text-cyan-200">
              <span>◆ GUIA DO HERÓI · {pagina + 1}/{PAGINAS.length}</span>
              <button type="button" onClick={fechar} aria-label="Fechar" className="text-lg text-cyan-100 hover:text-white">
                ✕
              </button>
            </div>
            <h2 className="mt-3 font-fantasia text-2xl font-black text-amber-300">{p.titulo}</h2>
            <div className="mt-3 min-h-44 space-y-3 text-cyan-50">{p.corpo}</div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={pagina === 0}
                onClick={() => setPagina(pagina - 1)}
                className="habilidade bg-slate-900 px-4 py-1 text-lg text-cyan-100"
              >
                VOLTAR
              </button>
              <div className="flex gap-1.5">
                {PAGINAS.map((_, k) => (
                  <span key={k} className={`h-2 w-2 rotate-45 ${k === pagina ? "bg-amber-300" : "bg-cyan-300/30"}`} />
                ))}
              </div>
              <button
                type="button"
                onClick={() => (ultima ? fechar() : setPagina(pagina + 1))}
                className="habilidade bg-gradient-to-r from-amber-500 to-amber-300 px-4 py-1 text-lg text-slate-950"
              >
                {ultima ? "ENTENDI!" : "PRÓXIMO"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
