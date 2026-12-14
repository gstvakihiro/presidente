"use client";

import { Lobby } from "@/components/Lobby";
import { MesaDeJogo } from "@/components/MesaDeJogo";
import { SalaEspera } from "@/components/SalaEspera";
import { useJogo } from "@/lib/useJogo";
import { useSala } from "@/lib/useSala";

export default function Home() {
  const solo = useJogo();
  const sala = useSala();

  // Numa sala com amigos: sala de espera ou a mesa.
  if (sala.sala) {
    if (sala.jogo.estado) return <MesaDeJogo key="sala" jogo={sala.jogo} extras={sala.extras} />;
    return <SalaEspera sala={sala} />;
  }
  if (solo.estado) return <MesaDeJogo key="solo" jogo={solo} />;
  return <Lobby conexao={solo.conexao} onJogar={solo.novaPartida} onReconectar={solo.reconectar} sala={sala} />;
}
