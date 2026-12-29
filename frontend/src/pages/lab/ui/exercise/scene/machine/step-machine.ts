export interface MachineState {
  readonly memory: readonly number[];
  readonly registers: readonly number[];
  readonly place: number;
  readonly story: string;
  readonly stopped: boolean;
}

export interface Machine {
  readonly memory: readonly number[];
  readonly registerNames: readonly string[];
  readonly picture: string;
  readonly cell: string;
  readonly orders: Readonly<Record<number, Order>>;
}

interface Order {
  readonly name: (n: number) => string;
  readonly run: (
    state: MachineState,
    n: number,
  ) => Pick<MachineState, 'story'> & Partial<MachineState>;
}

export const RUST_MACHINE: Machine = {
  memory: [18, 35, 49, 65, 0],
  registerNames: ['r1', 'r2'],
  picture: 'Una persona recorre las órdenes de la memoria, con dos registros detrás',
  cell: 'lugar',
  orders: {
    1: {
      name: (n) => `cargar ${n}`,
      run: ({ registers: [, r2] }, n) => ({ registers: [n, r2], story: `r1 vale ${n}.` }),
    },
    2: {
      name: (n) => `sumar ${n}`,
      run: ({ registers: [r1, r2] }, n) => ({
        registers: [r1, r2 + n],
        story: `r2 vale ${r2 + n}.`,
      }),
    },
    3: {
      name: (n) => `restar ${n}`,
      run: ({ registers: [r1, r2] }, n) => ({
        registers: [r1 - n, r2],
        story: `r1 vale ${r1 - n}.`,
      }),
    },
    4: {
      name: (n) => `saltar al ${n}`,
      run: ({ registers: [r1] }, n) =>
        r1 === 0
          ? { story: 'r1 es 0, así que no salta.' }
          : { place: n, story: `r1 no es 0, así que sigue en el lugar ${n}.` },
    },
  },
};

export const GO_MACHINE: Machine = {
  memory: [21, 38, 55, 0, 0, 8, 5, 0],
  registerNames: ['registro'],
  picture: 'Una persona recorre los casilleros de la memoria, con un registro detrás',
  cell: 'casillero',
  orders: {
    1: {
      name: (n) => `traer ${n}`,
      run: ({ memory }, n) => ({
        registers: [memory[n]],
        story: `el registro vale ${memory[n]}.`,
      }),
    },
    2: {
      name: (n) => `sumar ${n}`,
      run: ({ memory, registers: [register] }, n) => ({
        registers: [register + memory[n]],
        story: `el registro vale ${register + memory[n]}.`,
      }),
    },
    3: {
      name: (n) => `guardar ${n}`,
      run: ({ memory, registers: [register] }, n) => ({
        memory: memory.map((value, cell) => (cell === n ? register : value)),
        story: `el casillero ${n} vale ${register}.`,
      }),
    },
  },
};

export function startOf(machine: Machine): MachineState {
  return {
    memory: machine.memory,
    registers: machine.registerNames.map(() => 0),
    place: 0,
    story: 'La máquina está por empezar.',
    stopped: false,
  };
}

function orderAt(machine: Machine, { memory, place }: MachineState): [Order, number] {
  return [machine.orders[Math.floor(memory[place] / 16)], memory[place] % 16];
}

export function nextOrder(machine: Machine, state: MachineState): string {
  const number = state.memory[state.place];
  const next = `Sigue el ${machine.cell} ${state.place}: un ${number}`;
  if (number === 0) return `${next}, «parar».`;
  const [order, n] = orderAt(machine, state);
  return `${next}, «${order.name(n)}».`;
}

export function obey(machine: Machine, state: MachineState): MachineState {
  if (state.memory[state.place] === 0) {
    const last = machine.registerNames.length - 1;
    const result = `${last === 0 ? 'El registro' : machine.registerNames[last]} vale ${state.registers[last]}.`;
    return { ...state, story: `Encontró un 0, y frenó. ${result}`, stopped: true };
  }
  const [order, n] = orderAt(machine, state);
  const change = order.run(state, n);
  return {
    ...state,
    place: state.place + 1,
    ...change,
    story: `Hizo «${order.name(n)}»: ${change.story}`,
  };
}
