import type { ReactElement } from 'react';
import type { Exercise } from '../../../../../entities/exercise';
import BellLog from './bell/BellLog';
import SavedRegisters from './bell/SavedRegisters';
import NandBench from './gates/NandBench';
import { GO_GATE, RUST_GATE } from './gates/nand-bench';
import StepMachine from './machine/StepMachine';
import { GO_MACHINE, RUST_MACHINE } from './machine/step-machine';
import TwoMaps from './pages/TwoMaps';
import { GO_MAPS, RUST_MAPS } from './pages/two-maps';
import KernelCounter from './requests/KernelCounter';
import { GO_MENU, RUST_MENU } from './requests/kernel-counter';
import RingGate from './rings/RingGate';
import { GO_GATE_WORDS, RUST_GATE_WORDS } from './rings/ring-gate';
import MemoryScreen from './screen/MemoryScreen';
import { GO_SCREEN, RUST_SCREEN } from './screen/memory-screen';
import TicketWalk from './TicketWalk';
import { ticketPuzzleOf } from './ticket-puzzle';
import TurnsRound from './turns/TurnsRound';
import { GO_ROUND, RUST_ROUND } from './turns/turns-round';

const PLAYGROUNDS: Readonly<Record<string, ReactElement>> = {
  'rust-243': <NandBench words={RUST_GATE} />,
  'go-243': <NandBench words={GO_GATE} />,
  'rust-252': <StepMachine machine={RUST_MACHINE} />,
  'go-252': <StepMachine machine={GO_MACHINE} />,
  'rust-253': <MemoryScreen words={RUST_SCREEN} />,
  'go-253': <MemoryScreen words={GO_SCREEN} />,
  'rust-258': <RingGate words={RUST_GATE_WORDS} />,
  'go-258': <RingGate words={GO_GATE_WORDS} />,
  'rust-264': <SavedRegisters />,
  'go-264': <BellLog />,
  'rust-268': <TwoMaps maps={RUST_MAPS} />,
  'go-268': <TwoMaps maps={GO_MAPS} />,
  'rust-273': <KernelCounter menu={RUST_MENU} />,
  'go-273': <KernelCounter menu={GO_MENU} />,
  'rust-279': <TurnsRound words={RUST_ROUND} />,
  'go-278': <TurnsRound words={GO_ROUND} />,
};

// What can be played with in the scene of an exercise. Most of them only have a picture.
export function playgroundOf(exercise: Exercise): ReactElement | null {
  const puzzle = ticketPuzzleOf(exercise);
  return puzzle ? <TicketWalk puzzle={puzzle} /> : (PLAYGROUNDS[exercise.id] ?? null);
}
