import type { CellState } from "../hooks/useBattleship";
import { Cell } from "./Cell";

type Props = {
  board: CellState[][];
  onCellClick: (x: number, y: number) => void;
  rows: string[];
  size: number;
  disabled?: boolean;
  title: string;
};

const CELL_SIZE = 28;

export function Board({ board, onCellClick, rows, size, disabled, title }: Props) {
  const items: React.ReactNode[] = [];
  items.push(<div key="corner" className="board-corner" aria-hidden />);
  for (let i = 0; i < size; i++) {
    items.push(
      <div key={`col-${i}`} className="board-col-label">
        {i + 1}
      </div>
    );
  }
  for (let y = 0; y < size; y++) {
    items.push(
      <div key={`label-${y}`} className="board-row-label">
        {rows[y]}
      </div>
    );
    for (let x = 0; x < size; x++) {
      items.push(
        <Cell
          key={`${x}-${y}`}
          value={board[y][x]}
          onClick={() => onCellClick(x, y)}
          disabled={disabled}
        />
      );
    }
  }

  return (
    <div className="board-wrapper">
      <h3 className="board-title">{title}</h3>
      <div
        className="board-grid"
        style={{
          gridTemplateColumns: `24px repeat(${size}, ${CELL_SIZE}px)`,
          gridTemplateRows: `24px repeat(${size}, ${CELL_SIZE}px)`,
        }}
      >
        {items}
      </div>
    </div>
  );
}
