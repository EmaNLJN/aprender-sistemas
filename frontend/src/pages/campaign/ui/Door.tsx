interface DoorProps {
  open: boolean;
}

const Door = ({ open }: DoorProps) => (
  <svg
    className={open ? 'quest-door is-open' : 'quest-door'}
    viewBox="0 0 26 30"
    aria-hidden="true"
  >
    <path className="quest-door-frame" d="M1 30V13a12 12 0 0 1 24 0v17Z" />
    <path className="quest-door-inside" d="M5 30V14a8 8 0 0 1 16 0v16Z" />
  </svg>
);

export default Door;
