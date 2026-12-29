export interface LockState {
  readonly message: number;
  readonly key: number;
  readonly story: string;
}

export const FIRST_LOCK: LockState = {
  message: 72,
  key: 20,
  story: 'El mensaje es 72, y la llave, 20.',
};

export function passThroughKey({ message, key }: LockState): LockState {
  const locked = message ^ key;
  return {
    message: locked,
    key,
    story: `El ${message} pasó por la llave ${key}, y quedó ${locked}.`,
  };
}

export function changeKey({ message, key }: LockState, weight: number): LockState {
  const next = key ^ weight;
  return {
    message,
    key: next,
    story: `La llave ahora es ${next}. El mensaje sigue en ${message}.`,
  };
}
