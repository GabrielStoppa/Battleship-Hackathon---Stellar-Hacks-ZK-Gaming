import { useState, useCallback } from "react";

const SIZE = 10;
const ROWS = "ABCDEFGHIJ".split("");

// Frota clássica: 1 de 4, 2 de 3, 3 de 2, 4 de 1
export const FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1] as const;

export type CellState = "empty" | "ship" | "hit" | "miss";

export type Ship = {
  id: number;
  size: number;
  cells: [number, number][];
};

export type NotificationType = "info" | "success" | "error" | "warning";

export type Notification = {
  id: number;
  message: string;
  type: NotificationType;
  /** Coordenada no formato "B8" */
  coord?: string;
  /** Número da tentativa (jogador ou inimigo) */
  attempt?: number;
  /** Quem fez a jogada */
  side?: "player" | "enemy";
};

function createEmptyBoard(): CellState[][] {
  return Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => "empty")
  );
}

function getRandomInt(max: number) {
  return Math.floor(Math.random() * max);
}

function canPlace(
  board: (number | null)[][],
  x: number,
  y: number,
  size: number,
  horizontal: boolean
): boolean {
  if (horizontal) {
    if (x + size > SIZE) return false;
    for (let i = 0; i < size; i++) {
      if (board[y][x + i] !== null) return false;
    }
  } else {
    if (y + size > SIZE) return false;
    for (let i = 0; i < size; i++) {
      if (board[y + i][x] !== null) return false;
    }
  }
  return true;
}

function placeShipOnBoard(
  board: (number | null)[][],
  x: number,
  y: number,
  size: number,
  horizontal: boolean,
  shipId: number
): (number | null)[][] {
  const next = board.map((row) => [...row]);
  if (horizontal) {
    for (let i = 0; i < size; i++) next[y][x + i] = shipId;
  } else {
    for (let i = 0; i < size; i++) next[y + i][x] = shipId;
  }
  return next;
}

function placeShipsRandomly(): { board: (number | null)[][]; ships: Ship[] } {
  let board: (number | null)[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => null)
  );
  const ships: Ship[] = [];
  let id = 0;
  for (const size of FLEET) {
    let placed = false;
    for (let attempt = 0; attempt < 200 && !placed; attempt++) {
      const x = getRandomInt(SIZE);
      const y = getRandomInt(SIZE);
      const horizontal = Math.random() < 0.5;
      if (canPlace(board, x, y, size, horizontal)) {
        const cells: [number, number][] = [];
        if (horizontal) {
          for (let i = 0; i < size; i++) cells.push([x + i, y]);
        } else {
          for (let i = 0; i < size; i++) cells.push([x, y + i]);
        }
        ships.push({ id, size, cells });
        board = placeShipOnBoard(board, x, y, size, horizontal, id);
        id++;
        placed = true;
      }
    }
  }
  return { board, ships };
}

export function useBattleship() {
  const [phase, setPhase] = useState<"setup" | "battle">("setup");
  const [playerBoard, setPlayerBoard] = useState<(number | null)[][]>(() =>
    Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => null))
  );
  const [playerShips, setPlayerShips] = useState<Ship[]>([]);
  const [playerHits, setPlayerHits] = useState<Set<string>>(new Set());
  const [fleetToPlace, setFleetToPlace] = useState<number[]>([...FLEET]);
  const [currentShipSize, setCurrentShipSize] = useState<number | null>(() => FLEET[0]);
  const [currentHorizontal, setCurrentHorizontal] = useState(true);
  const [nextShipId, setNextShipId] = useState(0);

  const [enemyShips, setEnemyShips] = useState<Ship[]>([]);
  const [enemyView, setEnemyView] = useState<CellState[][]>(createEmptyBoard);
  const [enemyBoardRef] = useState(() => placeShipsRandomly());

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notifId, setNotifId] = useState(0);
  const [playerScore, setPlayerScore] = useState(0);
  const [enemyScore, setEnemyScore] = useState(0);
  const [playerSunks, setPlayerSunks] = useState(0);
  const [enemySunks, setEnemySunks] = useState(0);
  const [gameOver, setGameOver] = useState<"player" | "enemy" | null>(null);
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [playerAttempts, setPlayerAttempts] = useState(0);
  const [enemyAttempts, setEnemyAttempts] = useState(0);

  const coordStr = useCallback((x: number, y: number) => ROWS[y] + (x + 1), []);

  const addNotification = useCallback(
    (
      message: string,
      type: NotificationType = "info",
      opts?: { coord?: string; attempt?: number; side?: "player" | "enemy" }
    ) => {
      const id = notifId + 1;
      setNotifId(id);
      setNotifications((prev) => [...prev, { id, message, type, ...opts }]);
    },
    [notifId]
  );

  const placeShip = useCallback(
    (x: number, y: number) => {
      if (phase !== "setup" || currentShipSize === null) return;
      const size = currentShipSize;
      const horizontal = currentHorizontal;
      if (!canPlace(playerBoard, x, y, size, horizontal)) {
        addNotification("Não cabe aqui ou há sobreposição.", "warning");
        return;
      }
      const cells: [number, number][] = [];
      if (horizontal) {
        for (let i = 0; i < size; i++) cells.push([x + i, y]);
      } else {
        for (let i = 0; i < size; i++) cells.push([x, y + i]);
      }
      const id = nextShipId;
      setPlayerBoard((prev) =>
        placeShipOnBoard(prev, x, y, size, horizontal, id)
      );
      setPlayerShips((prev) => [...prev, { id, size, cells }]);
      setNextShipId((n) => n + 1);
      const nextFleet = [...fleetToPlace];
      const idx = nextFleet.indexOf(size);
      if (idx !== -1) nextFleet.splice(idx, 1);
      setFleetToPlace(nextFleet);
      setCurrentShipSize(nextFleet[0] ?? null);
      if (nextFleet.length === 0) {
        addNotification("Todos os navios posicionados! Inicie a batalha.", "success");
      }
    },
    [
      phase,
      currentShipSize,
      currentHorizontal,
      playerBoard,
      nextShipId,
      fleetToPlace,
      addNotification,
    ]
  );

  const removeLastShip = useCallback(() => {
    if (phase !== "setup" || playerShips.length === 0) return;
    const last = playerShips[playerShips.length - 1];
    setPlayerBoard((prev) => {
      const next = prev.map((row) => [...row]);
      for (const [cx, cy] of last.cells) next[cy][cx] = null;
      return next;
    });
    setPlayerShips((prev) => prev.slice(0, -1));
    setFleetToPlace((prev) => [...prev, last.size].sort((a, b) => b - a));
    setCurrentShipSize(last.size);
    setNextShipId((n) => n - 1);
    addNotification("Último navio removido. Reposicione.", "info");
  }, [phase, playerShips, addNotification]);

  const startBattle = useCallback(() => {
    if (fleetToPlace.length > 0) {
      addNotification("Posicione todos os navios antes de iniciar.", "warning");
      return;
    }
    setEnemyShips(enemyBoardRef.ships);
    setPhase("battle");
    setIsPlayerTurn(true);
    addNotification("Batalha iniciada! É sua vez de atacar.", "success");
  }, [fleetToPlace.length, enemyBoardRef.ships, addNotification]);

  const getPlayerCellState = useCallback(
    (x: number, y: number): CellState => {
      const key = `${x}-${y}`;
      const shipId = playerBoard[y][x];
      if (shipId !== null && playerHits.has(key)) return "hit";
      if (shipId !== null) return "ship";
      if (playerHits.has(key)) return "miss";
      return "empty";
    },
    [playerBoard, playerHits]
  );

  const getEnemyCellState = useCallback(
    (x: number, y: number): CellState => {
      return enemyView[y][x];
    },
    [enemyView]
  );

  const isShipSunk = useCallback(
    (ship: Ship, hits: Set<string>): boolean => {
      return ship.cells.every(([cx, cy]) => hits.has(`${cx}-${cy}`));
    },
    []
  );

  const attackEnemy = useCallback(
    (x: number, y: number) => {
      if (phase !== "battle" || !isPlayerTurn || gameOver) return;
      if (enemyView[y][x] !== "empty") return;

      const shipAt = enemyShips.find((s) =>
        s.cells.some(([cx, cy]) => cx === x && cy === y)
      );
      const isHit = !!shipAt;

      setEnemyView((prev) => {
        const next = prev.map((row) => [...row]);
        next[y][x] = isHit ? "hit" : "miss";
        return next;
      });

      const attempt = playerAttempts + 1;
      setPlayerAttempts(attempt);
      const coord = coordStr(x, y);

      if (isHit && shipAt) {
        const alreadyHit = shipAt.cells.filter(([cx, cy]) =>
          enemyView[cy][cx] === "hit"
        ).length;
        const willBeFullyHit = alreadyHit + 1 === shipAt.cells.length;
        setPlayerScore((s) => s + 10);
        addNotification("Acertou!", "success", { coord, attempt, side: "player" });
        if (willBeFullyHit) {
          setPlayerSunks((n) => n + 1);
          setPlayerScore((s) => s + 50);
          addNotification(
            `Navio inimigo de tamanho ${shipAt.size} destruído!`,
            "success",
            { coord, attempt, side: "player" }
          );
        }
      } else {
        addNotification("Não tinha nada.", "info", { coord, attempt, side: "player" });
      }

      const enemyViewAfter = enemyView.map((row) => [...row]);
      if (isHit) enemyViewAfter[y][x] = "hit";
      const allEnemySunk = enemyShips.every((s) =>
        s.cells.every(([cx, cy]) => enemyViewAfter[cy][cx] === "hit")
      );
      if (allEnemySunk) {
        setGameOver("player");
        addNotification(
          `Você venceu em ${attempt} tentativas! Todos os navios inimigos destruídos.`,
          "success"
        );
        return;
      }

      setIsPlayerTurn(false);
      setTimeout(() => cpuAttack(), 600);
    },
    [
      phase,
      isPlayerTurn,
      gameOver,
      enemyView,
      enemyShips,
      playerAttempts,
      coordStr,
      addNotification,
    ]
  );

  const cpuAttack = useCallback(() => {
    const available: [number, number][] = [];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (!playerHits.has(`${x}-${y}`)) available.push([x, y]);
      }
    }
    if (available.length === 0) return;
    const [x, y] = available[getRandomInt(available.length)];
    const shipId = playerBoard[y][x];
    const key = `${x}-${y}`;
    setPlayerHits((prev) => new Set(prev).add(key));

    const attempt = enemyAttempts + 1;
    setEnemyAttempts(attempt);
    const coord = coordStr(x, y);

    const isHit = shipId !== null;
    if (isHit) {
      setEnemyScore((s) => s + 10);
      const ship = playerShips.find((s) => s.id === shipId)!;
      const hitsSoFar = new Set([...playerHits, key]);
      const sunk = isShipSunk(ship, hitsSoFar);
      addNotification("Acertou seu navio!", "error", { coord, attempt, side: "enemy" });
      if (sunk) {
        setEnemySunks((n) => n + 1);
        setEnemyScore((s) => s + 50);
        addNotification(
          `Seu navio de tamanho ${ship.size} foi destruído!`,
          "error",
          { coord, attempt, side: "enemy" }
        );
      }
    } else {
      addNotification("Não tinha nada.", "info", { coord, attempt, side: "enemy" });
    }

    const hitsAfter = new Set([...playerHits, key]);
    const allPlayerSunk = playerShips.every((s) => isShipSunk(s, hitsAfter));
    if (allPlayerSunk) {
      setGameOver("enemy");
      addNotification(
        `Você perdeu! Inimigo venceu em ${attempt} tentativas.`,
        "error"
      );
      setIsPlayerTurn(true);
      return;
    }

    setIsPlayerTurn(true);
  }, [playerBoard, playerShips, playerHits, enemyAttempts, coordStr, isShipSunk, addNotification]);

  const playerBoardDisplay: CellState[][] = Array.from({ length: SIZE }, (_, y) =>
    Array.from({ length: SIZE }, (_, x) => getPlayerCellState(x, y))
  );

  return {
    phase,
    placeShip,
    removeLastShip,
    startBattle,
    attackEnemy,
    playerBoardDisplay,
    enemyView,
    currentShipSize,
    setCurrentShipSize,
    currentHorizontal,
    setCurrentHorizontal,
    fleetToPlace,
    canStartBattle: fleetToPlace.length === 0,
    notifications,
    playerScore,
    enemyScore,
    playerSunks,
    enemySunks,
    gameOver,
    isPlayerTurn,
    playerAttempts,
    enemyAttempts,
    ROWS,
    SIZE,
  };
}
