import { Board } from "./components/Board";
import { Notifications } from "./components/Notifications";
import { useBattleship } from "./hooks/useBattleship";

export default function App() {
  const {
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
    canStartBattle,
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
  } = useBattleship();

  return (
    <div className="app">
      <aside className="app-sidebar">
        <Notifications items={notifications} />
        {phase === "battle" && (
          <div className="attempts-summary">
            <div>Suas tentativas: <strong>{playerAttempts}</strong></div>
            <div>Tentativas do inimigo: <strong>{enemyAttempts}</strong></div>
          </div>
        )}
      </aside>
      <main className="app-main">
      <header className="header">
        <h1>Batalha Naval</h1>
        <p className="phase">
          {phase === "setup" ? "Posicione seus navios" : "Batalha"}
        </p>
      </header>

      <div className="score-row">
        <div className="score-box score-you">
          <span className="score-label">Você</span>
          <span className="score-value">{playerScore}</span>
          <span className="score-sunks">{playerSunks} navios destruídos</span>
        </div>
        <div className="score-box score-enemy">
          <span className="score-label">Inimigo</span>
          <span className="score-value">{enemyScore}</span>
          <span className="score-sunks">{enemySunks} navios destruídos</span>
        </div>
      </div>

      {phase === "setup" && (
        <div className="setup-panel">
          <p className="hint">
            Escolha o tamanho do navio (1×1 a 1×4), orientação e clique no
            tabuleiro para posicionar.
          </p>
          <div className="ship-sizes">
            {[1, 2, 3, 4].map((size) => {
              const count = fleetToPlace.filter((s) => s === size).length;
              return (
                <button
                  key={size}
                  type="button"
                  className={`btn btn-size ${currentShipSize === size ? "btn-size--active" : ""}`}
                  onClick={() => setCurrentShipSize(size)}
                  disabled={count === 0}
                >
                  {size}×1
                  {count > 0 && <span className="badge">{count}</span>}
                </button>
              );
            })}
          </div>
          <div className="orientation-row">
            <button
              type="button"
              className={`btn btn-orient ${currentHorizontal ? "btn-orient--active" : ""}`}
              onClick={() => setCurrentHorizontal(true)}
            >
              Horizontal
            </button>
            <button
              type="button"
              className={`btn btn-orient ${!currentHorizontal ? "btn-orient--active" : ""}`}
              onClick={() => setCurrentHorizontal(false)}
            >
              Vertical
            </button>
          </div>
          <div className="actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={removeLastShip}
              disabled={fleetToPlace.length >= 10}
            >
              Desfazer último
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={startBattle}
              disabled={!canStartBattle}
            >
              Iniciar batalha
            </button>
          </div>
        </div>
      )}

      {phase === "battle" && (
        <div className="battle-panel">
          {gameOver && (
            <p className={`game-over game-over--${gameOver}`}>
              {gameOver === "player"
                ? "Você venceu!"
                : "Você perdeu! Todos os seus navios foram destruídos."}
            </p>
          )}
          {!gameOver && (
            <p className="turn-hint">
              {isPlayerTurn ? "Sua vez: ataque o tabuleiro inimigo." : "Inimigo atacando..."}
            </p>
          )}
          <div className="actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => window.location.reload()}
            >
              Novo jogo
            </button>
          </div>
        </div>
      )}

      <div className="boards">
        <Board
          title="Seus navios"
          board={playerBoardDisplay}
          rows={ROWS}
          size={SIZE}
          onCellClick={placeShip}
          disabled={phase !== "setup"}
        />
        <Board
          title="Inimigo"
          board={enemyView}
          rows={ROWS}
          size={SIZE}
          onCellClick={attackEnemy}
          disabled={phase !== "battle" || !isPlayerTurn || !!gameOver}
        />
      </div>
      </main>
    </div>
  );
}
