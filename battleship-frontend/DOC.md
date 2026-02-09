# Documentação — Batalha Naval (Frontend)

Documentação detalhada da lógica, dos componentes e do fluxo de dados do jogo Batalha Naval em React.

---

## Índice

1. [Visão geral do projeto](#1-visão-geral-do-projeto)
2. [Estrutura de arquivos](#2-estrutura-de-arquivos)
3. [Tipos e constantes](#3-tipos-e-constantes)
4. [Hook useBattleship (lógica do jogo)](#4-hook-usebattleship-lógica-do-jogo)
5. [Componentes](#5-componentes)
6. [Fluxo de dados e ciclo de vida](#6-fluxo-de-dados-e-ciclo-de-vida)
7. [Estilos (CSS)](#7-estilos-css)

---

## 1. Visão geral do projeto

O jogo é um **Batalha Naval** para um jogador contra a CPU, com duas fases:

- **Setup:** o jogador posiciona 10 navios (tamanhos 1×1 a 1×4) no próprio tabuleiro.
- **Batalha:** o jogador e a CPU alternam ataques; cada um ataca o tabuleiro do outro sem ver onde estão os navios (o jogador vê apenas “água”, “acerto” ou “erro” no tabuleiro inimigo).

A CPU **não trapaceia**: ela só conhece as células que já atacou e escolhe a próxima alvo de forma aleatória entre as ainda não atacadas.

**Stack:** React 19, TypeScript, Vite. Estado e regras de jogo ficam no hook `useBattleship`; a UI só renderiza e dispara ações.

---

## 2. Estrutura de arquivos

```
battleship-frontend/
├── index.html              # Entry HTML; carrega /src/main.tsx
├── package.json
├── src/
│   ├── main.tsx             # Monta a árvore React em #root
│   ├── App.tsx              # Layout geral: sidebar + área principal + tabuleiros
│   ├── index.css            # Estilos globais e dos componentes
│   ├── vite-env.d.ts        # Tipos do Vite
│   ├── components/
│   │   ├── Board.tsx        # Grade 10×10 com labels A-J e 1-10
│   │   ├── Cell.tsx         # Uma célula do tabuleiro (estado + pixel art)
│   │   └── Notifications.tsx # Painel de notificações com rolagem
│   └── hooks/
│       └── useBattleship.ts # Toda a lógica de estado e regras do jogo
└── DOC.md                   # Esta documentação
```

- **main.tsx:** ponto de entrada; renderiza `<App />` e importa o CSS global.
- **App.tsx:** consome `useBattleship()`, organiza sidebar (notificações + contagem de tentativas) e área principal (header, placar, setup/batalha, dois `Board`).
- **Board / Cell:** apresentam um tabuleiro a partir de uma matriz de `CellState` e repassam cliques como `(x, y)`.
- **Notifications:** exibe a lista de notificações com formatação (coordenada, tentativa, mensagem).
- **useBattleship:** único lugar com estado do jogo, regras de posicionamento, ataque do jogador, ataque da CPU, vitória/derrota e notificações.

---

## 3. Tipos e constantes

Definidos em `useBattleship.ts` (e reexportados onde necessário).

### Constantes

| Nome   | Valor              | Uso                                      |
|--------|--------------------|------------------------------------------|
| `SIZE` | `10`               | Lado do tabuleiro (10×10)                 |
| `ROWS` | `["A","B",…,"J"]`  | Labels das linhas para exibição           |
| `FLEET`| `[4,3,3,2,2,2,1,1,1,1]` | Tamanhos dos 10 navios a posicionar |

Ou seja: 1 navio de 4 células, 2 de 3, 3 de 2 e 4 de 1.

### Tipos principais

**`CellState`** — estado visível de uma célula no tabuleiro:

- `"empty"`: água, ainda não atacada.
- `"ship"`: há um navio (usado só no **seu** tabuleiro; no inimigo o jogador nunca vê "ship").
- `"hit"`: essa célula foi atacada e tinha navio.
- `"miss"`: essa célula foi atacada e era água.

**`Ship`** — representação de um navio:

```ts
type Ship = {
  id: number;       // identificador único
  size: number;     // 1, 2, 3 ou 4
  cells: [number, number][];  // lista de [x, y] que o navio ocupa
};
```

- `cells` é preenchido em sequência horizontal ou vertical (ex.: navio 3 horizontal em (2,1) → `[[2,1],[3,1],[4,1]]`).

**`Notification`** — uma entrada do registro de jogadas:

```ts
type Notification = {
  id: number;
  message: string;
  type: "info" | "success" | "error" | "warning";
  coord?: string;   // ex.: "B8"
  attempt?: number; // número da tentativa
  side?: "player" | "enemy";
};
```

- `coord` e `attempt` são usados para montar linhas como: `Tentativa 5 (Sua): B8 - Não tinha nada.`

---

## 4. Hook useBattleship (lógica do jogo)

O hook concentra **todo** o estado e a lógica do jogo. Abaixo: estado, funções auxiliares e funções expostas.

### 4.1 Estado interno

| Estado             | Tipo                         | Descrição |
|--------------------|------------------------------|-----------|
| `phase`            | `"setup" \| "battle"`        | Fase atual do jogo |
| `playerBoard`      | `(number \| null)[][]`       | Seu tabuleiro: em cada célula, `null` ou o `id` do navio que a ocupa |
| `playerShips`      | `Ship[]`                     | Lista dos seus navios (id, size, cells) |
| `playerHits`       | `Set<string>`                | Chaves `"x-y"` das células que a CPU já atacou no seu tabuleiro |
| `fleetToPlace`     | `number[]`                   | Tamanhos dos navios que ainda faltam colocar (cópia de FLEET que vai sendo consumida) |
| `currentShipSize`  | `number \| null`             | Tamanho do navio que está sendo posicionado (null quando não há mais nenhum) |
| `currentHorizontal` | `boolean`                    | Orientação do próximo navio (true = horizontal) |
| `nextShipId`       | `number`                     | Próximo id a ser atribuído a um navio do jogador |
| `enemyShips`       | `Ship[]`                     | Navios da CPU (preenchido ao iniciar a batalha) |
| `enemyView`        | `CellState[][]`              | O que o jogador vê do tabuleiro inimigo: só `empty` / `hit` / `miss` |
| `enemyBoardRef`    | `{ board, ships }`           | Resultado de `placeShipsRandomly()` guardado uma vez (CPU não “vê” isso na batalha) |
| `notifications`    | `Notification[]`             | Lista de mensagens do registro de jogadas |
| `notifId`          | `number`                     | Contador para id único de notificação |
| `playerScore` / `enemyScore` | `number`            | Pontuação (10 por acerto, 50 por navio destruído) |
| `playerSunks` / `enemySunks` | `number`            | Quantidade de navios destruídos de cada lado |
| `gameOver`         | `"player" \| "enemy" \| null` | Quem venceu (ou null se ainda em jogo) |
| `isPlayerTurn`     | `boolean`                    | Se é a vez do jogador atacar |
| `playerAttempts` / `enemyAttempts` | `number`   | Total de ataques já realizados por cada um |

Coordenadas: `x` e `y` são índices 0-based (coluna e linha). Na UI, viram rótulos como `ROWS[y] + (x + 1)` (ex.: B8).

### 4.2 Funções auxiliares (internas ao hook)

- **`createEmptyBoard()`**  
  Retorna uma matriz 10×10 de `"empty"`. Usada para inicializar `enemyView`.

- **`getRandomInt(max)`**  
  Retorna inteiro em `[0, max)` para sorteio da CPU.

- **`canPlace(board, x, y, size, horizontal)`**  
  Verifica se um navio de `size` células cabe a partir de `(x, y)` na orientação dada, sem sair do tabuleiro e sem sobrepor célula já ocupada (`board[cy][cx] !== null`).

- **`placeShipOnBoard(board, x, y, size, horizontal, shipId)`**  
  Retorna **nova** matriz igual a `board` mas com as `size` células ocupadas por `shipId` (horizontal ou vertical).

- **`placeShipsRandomly()`**  
  Para cada tamanho em `FLEET`, tenta até 200 vezes sortear `(x, y)` e orientação; quando `canPlace` for verdadeiro, coloca o navio e guarda em `ships`. Retorna `{ board, ships }`. Usado uma vez para gerar o tabuleiro da CPU (`enemyBoardRef`).

### 4.3 Funções expostas (retorno do hook)

- **`placeShip(x, y)`**  
  - Só age na fase `"setup"` e se `currentShipSize !== null`.  
  - Verifica `canPlace` no seu tabuleiro; se falhar, adiciona notificação de aviso e retorna.  
  - Atualiza `playerBoard` com `placeShipOnBoard`, adiciona o novo `Ship` em `playerShips`, incrementa `nextShipId`.  
  - Remove **uma** ocorrência do tamanho atual de `fleetToPlace` e define `currentShipSize` para o próximo tamanho da fila (ou `null` se acabou).  
  - Se não restar navio a colocar, notifica que pode iniciar a batalha.

- **`removeLastShip()`**  
  - Só na fase `"setup"` e se existir pelo menos um navio.  
  - Remove o último navio de `playerShips`, limpa suas células em `playerBoard`, devolve o tamanho para `fleetToPlace`, ajusta `currentShipSize` e `nextShipId`, e notifica.

- **`startBattle()`**  
  - Se ainda houver itens em `fleetToPlace`, notifica aviso e retorna.  
  - Copia `enemyBoardRef.ships` para `enemyShips`, seta `phase = "battle"`, `isPlayerTurn = true` e notifica início da batalha.

- **`getPlayerCellState(x, y)`**  
  - Calcula o `CellState` da célula `(x, y)` do **seu** tabuleiro:  
    - Se tem navio e a célula está em `playerHits` → `"hit"`.  
    - Se tem navio e não está em `playerHits` → `"ship"`.  
    - Se não tem navio e está em `playerHits` → `"miss"`.  
    - Caso contrário → `"empty"`.

- **`getEnemyCellState(x, y)`**  
  - Retorna `enemyView[y][x]` (o jogador nunca vê `"ship"` no inimigo).

- **`isShipSunk(ship, hits)`**  
  - Retorna `true` se todas as `ship.cells` estão em `hits` (conjunto de chaves `"x-y"`).

- **`attackEnemy(x, y)`**  
  - Só na fase `"battle"`, com `isPlayerTurn === true` e `gameOver === null`, e se `enemyView[y][x] === "empty"`.  
  - Encontra o navio inimigo que contém `(x, y)` (se existir).  
  - Atualiza `enemyView[y][x]` para `"hit"` ou `"miss"`.  
  - Incrementa `playerAttempts`, monta `coord` (ex.: B8), adiciona notificação com coord/attempt/side.  
  - Se acertou: soma 10 ao score; se com esse acerto o navio fica totalmente atingido, soma 50, incrementa `playerSunks` e notifica navio destruído.  
  - Verifica se todos os navios inimigos estão com todas as células em `enemyView` como `"hit"`; se sim, seta `gameOver = "player"`, notifica vitória e retorna.  
  - Caso contrário: `isPlayerTurn = false` e agenda `cpuAttack()` após 600 ms.

- **`cpuAttack()`**  
  - Monta lista de células `(x, y)` cuja chave `"x-y"` não está em `playerHits`.  
  - Sorteia uma célula, adiciona ao `playerHits`, incrementa `enemyAttempts`, monta `coord`.  
  - Se em `playerBoard[y][x]` há `shipId`, é acerto: soma 10 (e 50 se o navio for totalmente afundado), atualiza `enemySunks`, notifica. Senão, notifica “Não tinha nada.”.  
  - Verifica se todos os seus navios estão afundados (`isShipSunk` para cada um com o novo `playerHits`); se sim, `gameOver = "enemy"`, notifica derrota e retorna.  
  - Senão, `isPlayerTurn = true` (volta a vez ao jogador).

O hook ainda deriva:

- **`playerBoardDisplay`:** matriz 10×10 onde cada célula é `getPlayerCellState(x, y)`, usada para renderizar o tabuleiro “Seus navios”.

Retorno do hook inclui também: `phase`, `playerBoardDisplay`, `enemyView`, `currentShipSize`, `setCurrentShipSize`, `currentHorizontal`, `setCurrentHorizontal`, `fleetToPlace`, `canStartBattle` (`fleetToPlace.length === 0`), `notifications`, `playerScore`, `enemyScore`, `playerSunks`, `enemySunks`, `gameOver`, `isPlayerTurn`, `playerAttempts`, `enemyAttempts`, `ROWS`, `SIZE`.

---

## 5. Componentes

### 5.1 App.tsx

**Responsabilidade:** layout geral e orquestração da UI com o estado do hook.

- Chama `useBattleship()` uma vez e desestrutura todo o retorno necessário.
- Estrutura:
  - **`<aside className="app-sidebar">`**  
    - `<Notifications items={notifications} />`  
    - Na fase `"battle"`, bloco com “Suas tentativas” e “Tentativas do inimigo” (`playerAttempts`, `enemyAttempts`).
  - **`<main className="app-main">`**  
    - Header com título e texto da fase.  
    - Dois cards de placar (Você / Inimigo: score + navios destruídos).  
    - Se `phase === "setup"`: painel de setup (dica, botões de tamanho 1×1 a 1×4, orientação Horizontal/Vertical, “Desfazer último”, “Iniciar batalha”).  
    - Se `phase === "battle"`: mensagem de vitória/derrota (se `gameOver`), dica de vez (“Sua vez” / “Inimigo atacando”), botão “Novo jogo” (reload).  
    - Dois `<Board>`:
      - **Seus navios:** `board={playerBoardDisplay}`, `onCellClick={placeShip}`, `disabled={phase !== "setup"}`.  
      - **Inimigo:** `board={enemyView}`, `onCellClick={attackEnemy}`, `disabled={phase !== "battle" || !isPlayerTurn || !!gameOver}`.

Assim, na setup só o primeiro tabuleiro é clicável (posicionamento); na batalha só o segundo é clicável quando é sua vez e o jogo não acabou.

### 5.2 Board.tsx

**Responsabilidade:** desenhar uma grade 10×10 com labels de linha (A–J) e coluna (1–10) e delegar cada célula ao `Cell`.

**Props:**

- `board`: `CellState[][]` (matriz 10×10).
- `onCellClick`: `(x: number, y: number) => void`.
- `rows`: array de strings (ex.: ROWS = A..J).
- `size`: número de linhas/colunas (10).
- `disabled`: desabilita cliques nas células.
- `title`: título acima do tabuleiro (ex.: “Seus navios”, “Inimigo”).

**Implementação:**

- Monta um array `items` na ordem esperada pelo CSS Grid:
  - 1 elemento “canto” (vazio).
  - `size` labels de coluna (1 a 10).
  - Para cada linha `y`: 1 label de linha (`rows[y]`) + `size` células `<Cell key={x-y} value={board[y][x]} onClick={() => onCellClick(x, y)} disabled={disabled} />`.
- Renderiza um wrapper com `board-title` e uma `div` com `board-grid` e `gridTemplateColumns` / `gridTemplateRows` fixos (24px para labels, 28px para células). Todos os `items` são filhos diretos do grid, formando a grade com cantos e labels.

Assim, cada clique em uma célula resulta em um único `onCellClick(x, y)` com coordenadas 0-based.

### 5.3 Cell.tsx

**Responsabilidade:** exibir uma célula do tabuleiro conforme o `CellState` e disparar `onClick`.

**Props:**

- `value`: `CellState` (`"empty"` | `"ship"` | `"hit"` | `"miss"`).
- `onClick`: callback ao clicar.
- `disabled`: opcional; desabilita o botão e aplica classe de estilo.

**Comportamento:**

- Renderiza um `<button>` com classes `cell`, `cell--${value}` e, se `disabled`, `cell--disabled`.
- Conteúdo conforme `value`:
  - `"ship"`: ícone SVG em estilo pixel art (casca do barco).
  - `"hit"`: símbolo “✕”.
  - `"miss"`: símbolo “·”.
  - `"empty"`: sem conteúdo extra (só o fundo de “água” no CSS).

O componente é “burro”: não sabe nada de jogador/inimigo ou fase; só reflete o estado da célula e repassa o clique.

### 5.4 Notifications.tsx

**Responsabilidade:** mostrar o registro de jogadas em um painel com rolagem e formatação padronizada.

**Props:**

- `items`: array de `Notification` (vindo de `useBattleship`).

**Lógica de formatação:**

- Função interna `formatLine(n)`:
  - Se `n` tem `coord`, `attempt` e `side`: retorna string no formato  
    `Tentativa ${attempt} (Sua|Inimigo): ${coord} - ${message}`.
  - Caso contrário: retorna só `n.message` (ex.: mensagens de setup ou fim de jogo).

**Estrutura:**

- Container com `notifications-panel` (acessibilidade: `role="status"`, `aria-live="polite"`).
- Título fixo “Registro de jogadas”.
- Área com `notifications-scroll` (overflow-y para rolagem) que:
  - Se `items.length === 0`: mostra “Nenhuma jogada ainda.”
  - Senão: para cada item, uma `div` com classe `notification notification--${n.type}` e o texto de `formatLine(n)`.

Assim, todas as jogadas com coordenada e tentativa aparecem no formato pedido (ex.: “B8 - Não tinha nada.”), e a lista rola dentro do painel sem ocupar a área dos tabuleiros.

---

## 6. Fluxo de dados e ciclo de vida

### 6.1 Inicialização

1. `main.tsx` monta `App`.
2. `App` chama `useBattleship()`.
3. No hook:
   - `phase = "setup"`, `playerBoard` vazio (null em todas as células), `playerShips = []`, `fleetToPlace = [4,3,3,2,2,2,1,1,1,1]`, `currentShipSize = 4`, `enemyView` todo `"empty"`.
   - `enemyBoardRef` é preenchido **uma vez** com `placeShipsRandomly()` (tabuleiro e navios da CPU); o jogador não vê isso.

### 6.2 Fase de setup

1. O jogador escolhe tamanho (e opcionalmente orientação) e clica em células do primeiro `Board` (Seus navios).
2. Cada clique chama `placeShip(x, y)`, que valida com `canPlace`, atualiza `playerBoard` e `playerShips`, consome um tamanho de `fleetToPlace` e atualiza `currentShipSize`.
3. O primeiro tabuleiro é renderizado com `playerBoardDisplay`, derivado de `playerBoard` e `playerHits` via `getPlayerCellState` (nessa fase `playerHits` está vazio, então só “ship” ou “empty”).
4. Quando `fleetToPlace` fica vazio, o jogador pode clicar em “Iniciar batalha”, que chama `startBattle()` e muda `phase` para `"battle"`.

### 6.3 Fase de batalha

1. O jogador clica em uma célula do segundo `Board` (Inimigo). Isso chama `attackEnemy(x, y)`.
2. O hook atualiza `enemyView`, `playerAttempts`, notificações e, se for o caso, score e `playerSunks`. Se todos os navios inimigos forem afundados, seta `gameOver = "player"` e para.
3. Se o jogo continuar, o hook seta `isPlayerTurn = false` e agenda `cpuAttack()`.
4. `cpuAttack()` escolhe uma célula não atacada no seu tabuleiro, adiciona a `playerHits`, atualiza `enemyAttempts`, notificações e score; se todos os seus navios forem afundados, seta `gameOver = "enemy"`. Senão, seta `isPlayerTurn = true`.
5. O primeiro tabuleiro (Seus navios) passa a mostrar “hit”/“miss” nas células em `playerHits`, além dos navios intactos (“ship”) e água (“empty”), sempre via `playerBoardDisplay` → `getPlayerCellState`.

Fluxo de dados resumido:

- **Seu tabuleiro:** `playerBoard` + `playerShips` + `playerHits` → `getPlayerCellState` → `playerBoardDisplay` → primeiro `Board`.
- **Tabuleiro inimigo:** `enemyView` → segundo `Board`.
- **Ações:** cliques nos boards chamam `placeShip` ou `attackEnemy`; o hook atualiza estado e notificações; a UI re-renderiza a partir do retorno do hook.

---

## 7. Estilos (CSS)

O arquivo `src/index.css` contém:

- **Reset e variáveis** (`:root`): cores de fundo, bordas, água, navio, acerto, erro, texto, etc.
- **Layout principal:** `.app` (flex), `.app-sidebar` (largura fixa, altura 100vh, borda direita), `.app-main` (flex 1, padding).
- **Painel de notificações:** `.notifications-panel`, `.notifications-scroll` (overflow-y), `.notification` e variantes por tipo (info, success, warning, error), `.attempts-summary`.
- **Header, placar, botões, setup (tamanhos/orientação), batalha (game-over, turn-hint).**
- **Tabuleiros:** `.board-wrapper`, `.board-grid` (grid com colunas/linhas para canto, labels e células), `.board-row-label`, `.board-col-label`, `.cell` e variantes `.cell--empty`, `.cell--ship`, `.cell--hit`, `.cell--miss`, `.cell--disabled`, e estilos do ícone de navio (pixel art) e dos ícones de hit/miss.

Os componentes não possuem arquivos CSS próprios; todos os estilos estão em `index.css`, organizados por seção e por classe dos componentes.

---

## Resumo rápido

| Parte              | Onde está        | Função principal |
|--------------------|------------------|-------------------|
| Estado e regras    | `useBattleship`  | Setup, ataque jogador, ataque CPU, vitória/derrota, notificações e contagens |
| Layout e fluxo UI  | `App.tsx`        | Sidebar (notificações + tentativas) e área principal com dois tabuleiros e botões |
| Grade do jogo      | `Board.tsx`      | Montar grade 10×10 com labels e células |
| Uma célula         | `Cell.tsx`       | Mostrar estado (empty/ship/hit/miss) e repassar clique |
| Registro de jogadas| `Notifications.tsx` | Listar notificações com “Tentativa N (Sua/Inimigo): COORD - mensagem” e rolagem |
| Estilos            | `index.css`      | Layout, cores, tabuleiros, notificações e acessibilidade visual |

Com isso, a lógica do jogo fica isolada no hook, e os componentes limitam-se a exibir estado e chamar as funções expostas pelo hook.
