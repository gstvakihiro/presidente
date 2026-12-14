"use client";

import { Lobby } from "@/components/Lobby";
import { MesaDeJogo } from "@/components/MesaDeJogo";
import { useJogo } from "@/lib/useJogo";

export default function Home() {
  const jogo = useJogo();

  if (!jogo.estado) {
    return <Lobby conexao={jogo.conexao} onJogar={jogo.novaPartida} onReconectar={jogo.reconectar} />;
  }
  return <MesaDeJogo jogo={jogo} />;
}