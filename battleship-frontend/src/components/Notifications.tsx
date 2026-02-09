import type { Notification as NotifType } from "../hooks/useBattleship";

type Props = {
  items: NotifType[];
};

function formatLine(n: NotifType): string {
  if (n.coord != null && n.attempt != null && n.side) {
    const tent = n.side === "player" ? "Sua" : "Inimigo";
    return `Tentativa ${n.attempt} (${tent}): ${n.coord} - ${n.message}`;
  }
  return n.message;
}

export function Notifications({ items }: Props) {
  return (
    <div className="notifications-panel" role="status" aria-live="polite">
      <div className="notifications-panel-title">Registro de jogadas</div>
      <div className="notifications-scroll">
        {items.length === 0 ? (
          <p className="notifications-empty">Nenhuma jogada ainda.</p>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`notification notification--${n.type}`}
            >
              {formatLine(n)}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
