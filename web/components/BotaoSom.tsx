"use client";

import { usePreferencia } from "@/lib/preferencias";
import { sons } from "@/lib/sons";

/** Liga/desliga os efeitos sonoros. A escolha fica salva no navegador. */
export function BotaoSom() {
  const [ligado, setLigado] = usePreferencia("som", true);
  return (
    <button
      type="button"
      onClick={() => {
        setLigado(!ligado);
        if (!ligado) setTimeout(() => sons.suaVez(), 0); // toca uma amostra ao ligar
      }}
      title={ligado ? "Desligar som" : "Ligar som"}
      aria-label={ligado ? "Desligar som" : "Ligar som"}
      className="janela flex h-9 w-9 items-center justify-center text-lg hover:bg-slate-800"
    >
      {ligado ? "🔊" : "🔇"}
    </button>
  );
}
