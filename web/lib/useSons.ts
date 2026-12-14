"use client";

import { useEffect, useRef } from "react";
import { sons } from "./sons";
import { HUMANO } from "./tipos";
import type { JogoMesa } from "./tipos";

/** Toca os efeitos sonoros conforme os eventos que chegam do servidor. */
export function useSonsDoJogo(jogo: JogoMesa) {
  const { ultimos, estado, erroSeq } = jogo;
  const minhaVezAntes = useRef(false);

  // Eventos novos: um som por mensagem, o mais importante primeiro.
  useEffect(() => {
    const tipos = new Set(ultimos.eventos.map((e) => e.tipo));
    if (tipos.has("revolucao") || tipos.has("contra_revolucao")) sons.revolucao();
    else if (tipos.has("jogou")) sons.carta();
    else if (tipos.has("passou")) sons.passar();

    if (ultimos.eventos.some((e) => e.tipo === "saiu" && e.jogador === HUMANO)) sons.vitoria();
    if (tipos.has("fim_rodada") && estado?.resultado) {
      const meu = estado.resultado.find((r) => r.jogador === HUMANO)?.titulo;
      if (meu === "Cu") sons.derrota();
    }
    // Só deve rodar quando chega uma mensagem nova (ultimos.seq).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimos.seq]);

  // Aviso de "sua vez" (inclusive quando é hora de devolver cartas).
  const minhaVez = !!estado && ((estado.fase === "jogando" && estado.vez === HUMANO) || estado.fase === "devolucao");
  useEffect(() => {
    if (minhaVez && !minhaVezAntes.current) sons.suaVez();
    minhaVezAntes.current = minhaVez;
  }, [minhaVez]);

  useEffect(() => {
    if (erroSeq) sons.erro();
  }, [erroSeq]);
}
