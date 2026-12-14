"use client";

import type { ConfigPartida, Nivel } from "@/lib/tipos";

// Opções de partida usadas no modo solo e na sala com amigos.

export const NIVEIS: { id: Nivel; rank: string; nome: string; descricao: string; cor: string }[] = [
  { id: "facil", rank: "C", nome: "Planícies dos Slimes", descricao: "Inimigos jogam ao acaso", cor: "#4ade80" },
  { id: "medio", rank: "A", nome: "Fortaleza dos Cavaleiros", descricao: "Guardam os 2, não quebram pares", cor: "#f472b6" },
  { id: "dificil", rank: "S", nome: "Castelo do Rei Demônio", descricao: "Prevêem milhares de futuros", cor: "#f43f5e" },
];

export function EscolhaNivel({
  valor, onChange, desabilitado,
}: { valor: Nivel; onChange: (n: Nivel) => void; desabilitado?: boolean }) {
  return (
    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
      {NIVEIS.map((n) => {
        const ativo = valor === n.id;
        return (
          <button
            key={n.id}
            type="button"
            disabled={desabilitado}
            onClick={() => onChange(n.id)}
            style={ativo ? { borderColor: n.cor, boxShadow: `0 0 16px ${n.cor}88, inset 0 0 18px ${n.cor}33` } : {}}
            className={`rounded border border-cyan-300/30 bg-slate-950/50 p-3 text-left transition enabled:hover:bg-slate-900 ${
              desabilitado && !ativo ? "opacity-40" : ""
            }`}
          >
            <div className="font-impacto text-3xl leading-none" style={{ color: n.cor }}>
              RANK {n.rank}
            </div>
            <div className="mt-1 font-bold leading-tight text-white">{n.nome}</div>
            <div className="text-xs text-cyan-100/70">{n.descricao}</div>
          </button>
        );
      })}
    </div>
  );
}

type Regras = ConfigPartida["regras"];

export function CaixasDeRegras({
  regras, onChange, desabilitado,
}: { regras: Regras; onChange: (r: Regras) => void; desabilitado?: boolean }) {
  const caixa = (chave: keyof Regras) => ({
    type: "checkbox" as const,
    className: "h-4 w-4 accent-amber-400",
    checked: regras[chave],
    disabled: desabilitado,
    onChange: () => onChange({ ...regras, [chave]: !regras[chave] }),
  });
  return (
    <div className="mt-2 space-y-1.5">
      <label className="flex items-center gap-3">
        <input {...caixa("revolucao")} />
        <span>
          <b className="text-rose-300">革命</b> Revolução: uma quadra inverte a ordem das cartas
        </span>
      </label>
      <label className="flex items-center gap-3">
        <input {...caixa("coringas")} />
        Coringas: 2 cartas lendárias acima de todas
      </label>
      <label className="flex items-center gap-3">
        <input {...caixa("passou_fica_fora")} />
        Quem passa fica fora até a mesa limpar
      </label>
    </div>
  );
}

/** Aviso sobre o servidor gratuito acordando. */
export function AvisoAcordando() {
  return (
    <p className="animate-pulse">
      ⏳ Despertando o servidor… No plano gratuito ele dorme quando ninguém está jogando e pode levar até 1 minuto
      para acordar.
    </p>
  );
}
