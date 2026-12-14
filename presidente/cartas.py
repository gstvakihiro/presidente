"""Cartas e baralho do Presidente."""

from __future__ import annotations

from dataclasses import dataclass

NAIPES = ("♣", "♦", "♥", "♠")  # paus, ouros, copas, espadas
VALOR_CORINGA = 16

# Valores internos: 3..14 são 3..A, 15 é o 2 e 16 é o coringa.
NOMES = {
    3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8", 9: "9", 10: "10",
    11: "J", 12: "Q", 13: "K", 14: "A", 15: "2", VALOR_CORINGA: "JK",
}
_VALOR_POR_NOME = {nome: valor for valor, nome in NOMES.items()}


@dataclass(frozen=True)
class Carta:
    valor: int
    naipe: str  # para coringas: "1" ou "2"

    @property
    def e_coringa(self) -> bool:
        return self.valor == VALOR_CORINGA

    def __str__(self) -> str:
        return "JK" if self.e_coringa else f"{NOMES[self.valor]}{self.naipe}"

    def __repr__(self) -> str:
        return f"Carta({self})"


def chave(c: Carta) -> tuple[int, int]:
    """Chave de ordenação para exibir a mão (ordem normal, sem revolução)."""
    return (c.valor, NAIPES.index(c.naipe) if c.naipe in NAIPES else len(NAIPES))


def ordenar(cartas) -> list[Carta]:
    return sorted(cartas, key=chave)


def novo_baralho(coringas: bool = False) -> list[Carta]:
    cartas = [Carta(v, n) for v in range(3, 16) for n in NAIPES]
    if coringas:
        cartas += [Carta(VALOR_CORINGA, "1"), Carta(VALOR_CORINGA, "2")]
    return cartas


def carta(texto: str) -> Carta:
    """Cria uma carta a partir de texto, ex.: "7♣", "10♥", "2♠", "JK1"."""
    texto = texto.strip()
    if texto.upper().startswith("JK"):
        return Carta(VALOR_CORINGA, texto[2:] or "1")
    nome, naipe = texto[:-1].upper(), texto[-1]
    if nome not in _VALOR_POR_NOME or naipe not in NAIPES:
        raise ValueError(f"Carta inválida: {texto!r}")
    return Carta(_VALOR_POR_NOME[nome], naipe)


def cartas(texto: str) -> list[Carta]:
    """Atalho para testes: cartas("3♣ 3♥ 2♠")."""
    return [carta(t) for t in texto.split()]


TRES_DE_PAUS = Carta(3, "♣")
