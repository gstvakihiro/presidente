<div align="center">

![Presidente: Crônicas da Mesa](docs/banner.jpg)

# Presidente: Crônicas da Mesa

**O clássico jogo de cartas Presidente num mundo de fantasia anime, direto no navegador.**

[![CI](https://github.com/gstvakihiro/presidente/actions/workflows/ci.yml/badge.svg)](https://github.com/gstvakihiro/presidente/actions/workflows/ci.yml)

### [▶ Jogar agora](https://president-henna.vercel.app)

<sub>O servidor roda num plano gratuito e "dorme" quando ninguém está jogando: a primeira visita pode levar até 1 minuto para carregar.</sub>

</div>

---

## Sobre

Você foi invocado para um mundo onde as cartas decidem quem governa. O objetivo é se livrar de todas as cartas
primeiro: quem sai antes vira **Presidente (Rank S)**, e quem fica por último vira **Cu (Rank F)**, e na rodada
seguinte é obrigado a entregar suas melhores cartas.

Projeto pessoal construído do zero: motor de regras, três níveis de inteligência artificial, servidor em tempo real e
interface web, com testes automatizados em todas as camadas.

## Destaques

- **Multiplayer com amigos:** crie uma sala, mande o link de convite e joguem juntos. Os lugares vazios ficam com
  bots, cada jogada tem 30 segundos, quem cai da conexão volta para o mesmo lugar (e o servidor joga por ele
  enquanto isso), e dá para provocar os amigos com gritos rápidos (**TOMA ESSA!!**, **NANI?!**, **GG!**…).
- **Regras completas:** pares, trincas e quadras, mesa limpa, títulos, troca de cartas entre rodadas e a
  **Revolução 革命** (uma quadra inverte a ordem das cartas).
- **Três níveis de IA:**
  - **Fácil:** joga ao acaso.
  - **Médio:** heurísticas (guarda os 2, não quebra pares, usa a revolução a seu favor).
  - **Difícil:** simulação **Monte Carlo**. Imagina até 120 distribuições possíveis das cartas escondidas e
    simula o resto da rodada para cada jogada candidata, pensando no máximo ~0,4 s por jogada. Usa só informação
    pública: nunca espia a mão de ninguém.
- **Servidor autoritativo:** o navegador só envia intenções ("quero jogar estas cartas"). Toda validação acontece no
  servidor, e cada jogador recebe só a própria mão (nem as trocas de cartas dos outros vazam).
- **Visual anime:** mesa redonda com círculo mágico, cartas e emblemas de classe desenhados em SVG, animações
  (cartas voando até a mesa, distribuição, tremor da revolução, faixa "SUA VEZ!", ranking revelado do último para o
  primeiro), gritos de mangá, sons sintetizados com a Web Audio API e tutorial interativo.
- **Responsivo:** no computador, mesa redonda e menu em três colunas; no celular, tudo em uma coluna com a mão em
  duas fileiras para tocar com o dedo.
- **Regras configuráveis:** revolução, coringas e "quem passa fica fora" podem ser ligados no menu.

## Telas

| Partida | Ranking da guilda |
| :---: | :---: |
| ![Partida](docs/mesa.jpg) | ![Ranking da guilda](docs/ranking.jpg) |

| Tutorial | Celular |
| :---: | :---: |
| ![Tutorial](docs/tutorial.jpg) | <img src="docs/celular.jpg" alt="Partida no celular" width="260"> |

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Motor do jogo e bots | Python 3.13 (sem dependências) |
| Servidor | FastAPI + WebSocket |
| Interface | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Testes | pytest (52 testes, incluindo partidas inteiras pelo WebSocket) + CI no GitHub Actions |
| Hospedagem | Vercel (interface) e Render (servidor) |

## Arquitetura

```mermaid
flowchart LR
    N1["Navegador<br/>Next.js"] <-- "WebSocket /ws/solo" --> S["Servidor<br/>FastAPI"]
    N2["Navegadores<br/>dos amigos"] <-- "WebSocket /ws/sala" --> S
    S --> SL["Salas<br/>códigos, relógio, reconexão"]
    S --> SS["SessaoMesa<br/>estado da partida"]
    SL --> SS
    SS --> M["Motor<br/>regras puras"]
    SS --> B["Bots<br/>Fácil · Médio · Difícil"]
```

O **motor** não sabe quem está jogando: humano no terminal, bot ou alguém pela internet seguem a mesma interface
(`escolher_jogada`, `escolher_devolucao`). Cada jogador recebe uma `Visao` do jogo que nunca inclui as mãos dos
outros. Foi isso que permitiu o multiplayer sem mexer nas regras: numa sala, alguns assentos são pessoas conectadas
e os demais são bots. Cada jogador recebe o estado "girado", de modo que ele sempre se vê no assento 0.

## Rodando localmente

Requisitos: **Python 3.10+** e **Node.js 20+**.

**Servidor** (na raiz do projeto):

```bash
python -m venv .venv
# Windows: .\.venv\Scripts\Activate.ps1   ·   Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn presidente.web:app --reload --port 8100
```

**Interface** (em outro terminal):

```bash
cd web
npm install
npm run dev
```

Depois, abra **http://localhost:3100**.

**Modo terminal** (sem navegador, só Python):

```bash
python -m presidente --nivel dificil
```

**Testes:**

```bash
pip install pytest httpx2
pytest
```

## Estrutura

```
presidente/          motor do jogo e servidor (Python)
├── cartas.py        cartas e baralho
├── regras.py        variantes de regra configuráveis
├── motor.py         regras puras: Rodada, Partida, trocas e títulos
├── bots.py          bots Fácil e Médio
├── bot_dificil.py   bot Difícil (Monte Carlo)
├── mesa.py          controlador para o modo terminal
├── sessao.py        estado da partida para a web (visão de cada jogador)
├── salas.py         salas multiplayer: códigos, dono, relógio de 30 s, reconexão, gritos
├── web.py           servidor FastAPI + WebSocket (/ws/solo e /ws/sala)
└── cli.py           modo terminal
tests/               testes com pytest
web/                 interface (Next.js)
├── app/             página, layout, tema e imagem de prévia
├── components/      Lobby, SalaEspera, MesaDeJogo, Carta, Tutorial...
└── lib/             conexões (useJogo, useSala), sons, tipos e personagens
```

## Deploy

| Onde | Configuração |
| --- | --- |
| **Render** (servidor) | Build: `pip install -r requirements.txt` · Start: `uvicorn presidente.web:app --host 0.0.0.0 --port $PORT --workers 1` (um processo só: as salas ficam na memória dele) · Variável `ORIGENS_PERMITIDAS` com o endereço da interface |
| **Vercel** (interface) | Root Directory: `web` · Variável `NEXT_PUBLIC_WS_URL` com `wss://<servidor>/ws/solo` (o endereço das salas, `/ws/sala`, é derivado dele) |

As salas ficam na memória do servidor: se ele reiniciar (por exemplo, num novo deploy), as salas abertas somem.

## Próximos passos

- [x] Multiplayer: salas com código para jogar com amigos, com bots completando a mesa
- [ ] Mais regras da casa (ex.: quem começa é quem tem mais cartas baixas)
- [ ] Estatísticas e conquistas (solo e multiplayer)

---

<div align="center">

Feito por **[Gustavo Akihiro](https://github.com/gstvakihiro)**

</div>
