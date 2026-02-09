import type { CellState } from "../hooks/useBattleship";

type Props = {
  value: CellState;
  onClick: () => void;
  disabled?: boolean;
};

export function Cell({ value, onClick, disabled }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`cell cell--${value} ${disabled ? "cell--disabled" : ""}`}
      disabled={disabled}
      aria-label={`Célula ${value}`}
    >
      {value === "ship" && (
        <span className="cell-ship-pixel" aria-hidden>
          <ShipPixelArt />
        </span>
      )}
      {value === "hit" && (
        <span className="cell-hit-icon" aria-hidden>
          ✕
        </span>
      )}
      {value === "miss" && (
        <span className="cell-miss-icon" aria-hidden>
          ·
        </span>
      )}
    </button>
  );
}

function ShipPixelArt() {
  return (
    <svg
      className="ship-pixel-art"
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      {/* Barco em pixel art: casco */}
      <rect x="2" y="8" width="12" height="4" fill="currentColor" />
      <rect x="4" y="6" width="8" height="2" fill="currentColor" />
      <rect x="5" y="4" width="6" height="2" fill="currentColor" />
      <rect x="6" y="2" width="4" height="2" fill="currentColor" />
    </svg>
  );
}
