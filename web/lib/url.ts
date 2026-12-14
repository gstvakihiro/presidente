"use client";

import { useSyncExternalStore } from "react";

/** Lê um parâmetro do endereço (ex.: ?sala=KRTZ). No servidor, devolve "". */
export function useParametroUrl(nome: string): string {
  return useSyncExternalStore(
    (avisar) => {
      window.addEventListener("popstate", avisar);
      return () => window.removeEventListener("popstate", avisar);
    },
    () => new URLSearchParams(window.location.search).get(nome) ?? "",
    () => "",
  );
}
