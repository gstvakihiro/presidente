"use client";

import { useSyncExternalStore } from "react";

// Preferências simples do jogador (som ligado, tutorial já visto...), guardadas no navegador.

const PREFIXO = "presidente:";
const ouvintes = new Set<() => void>();

export function lerPreferencia(chave: string, padrao: boolean): boolean {
  try {
    const v = localStorage.getItem(PREFIXO + chave);
    return v === null ? padrao : v === "1";
  } catch {
    return padrao; // navegador sem localStorage (ou bloqueado): usa o padrão
  }
}

export function salvarPreferencia(chave: string, valor: boolean): void {
  try {
    localStorage.setItem(PREFIXO + chave, valor ? "1" : "0");
  } catch {
    // sem localStorage: a preferência vale só até recarregar a página
  }
  ouvintes.forEach((avisar) => avisar());
}

function inscrever(avisar: () => void) {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
}

/**
 * Lê e altera uma preferência. `noServidor` é o valor usado na renderização do servidor
 * (onde não existe localStorage); o navegador troca pelo valor real logo em seguida.
 */
export function usePreferencia(chave: string, padrao: boolean, noServidor: boolean = padrao) {
  const valor = useSyncExternalStore(
    inscrever,
    () => lerPreferencia(chave, padrao),
    () => noServidor,
  );
  return [valor, (novo: boolean) => salvarPreferencia(chave, novo)] as const;
}
