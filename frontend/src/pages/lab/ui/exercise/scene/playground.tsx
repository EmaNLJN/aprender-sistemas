import type { ReactElement } from 'react';
import type { Exercise } from '../../../../../entities/exercise';
import Mobile from './balance/Mobile';
import RedBlack from './balance/RedBlack';
import BellLog from './bell/BellLog';
import SavedRegisters from './bell/SavedRegisters';
import EmergencyRoom from './binary/EmergencyRoom';
import OpenFolders from './binary/OpenFolders';
import BitBoard from './bits/BitBoard';
import BlockChain from './blocks/BlockChain';
import SixteenDoors from './blocks/SixteenDoors';
import TortoiseRace from './chain/TortoiseRace';
import TurnAround from './chain/TurnAround';
import Customs from './customs/Customs';
import { GO_CUSTOMS, RUST_CUSTOMS } from './customs/customs';
import PriceRange from './drawers/PriceRange';
import SplitDrawer from './drawers/SplitDrawer';
import CoinFloors from './express/CoinFloors';
import ThreeLines from './express/ThreeLines';
import FloorWalk from './floors/FloorWalk';
import { GO_BUILDING, RUST_BUILDING } from './floors/floor-walk';
import NandBench from './gates/NandBench';
import { GO_GATE, RUST_GATE } from './gates/nand-bench';
import BiggerTable from './hashing/BiggerTable';
import FullestLocker from './hashing/FullestLocker';
import BookedSeats from './lazy/BookedSeats';
import ReadAhead from './lazy/ReadAhead';
import WhoLeaves from './leaving/WhoLeaves';
import { GO_LEAVING, RUST_LEAVING } from './leaving/who-leaves';
import PlacesLine from './line/PlacesLine';
import { GO_LINE, RUST_LINE } from './line/places-line';
import StepMachine from './machine/StepMachine';
import { GO_MACHINE, RUST_MACHINE } from './machine/step-machine';
import Memories from './memories/Memories';
import { GO_ROW, RUST_HOOKS } from './memories/memories';
import CheckPage from './merkle/CheckPage';
import FindChange from './merkle/FindChange';
import WholeMmu from './mmu/WholeMmu';
import { GO_COMPUTER, RUST_COMPUTER } from './mmu/whole-mmu';
import Moneybox from './moneybox/Moneybox';
import NestedMaps from './nested/NestedMaps';
import { GO_NESTED, RUST_NESTED } from './nested/nested-maps';
import OneOwner from './owners/OneOwner';
import TwoCards from './owners/TwoCards';
import TwoMaps from './pages/TwoMaps';
import { GO_MAPS, RUST_MAPS } from './pages/two-maps';
import HotPotato from './queues/HotPotato';
import TwoBaskets from './queues/TwoBaskets';
import KernelCounter from './requests/KernelCounter';
import { GO_MENU, RUST_MENU } from './requests/kernel-counter';
import RingGate from './rings/RingGate';
import { GO_GATE_WORDS, RUST_GATE_WORDS } from './rings/ring-gate';
import MemoryScreen from './screen/MemoryScreen';
import { GO_SCREEN, RUST_SCREEN } from './screen/memory-screen';
import HigherLower from './search/HigherLower';
import SortedAgenda from './search/SortedAgenda';
import BackButton from './stacks/BackButton';
import RussianDolls from './stacks/RussianDolls';
import StreetWalk from './street/StreetWalk';
import { ticketPuzzleOf } from './ticket-puzzle';
import TicketWalk from './TicketWalk';
import PaperTrail from './trail/PaperTrail';
import { GO_TRAIL, RUST_TRAIL } from './trail/paper-trail';
import Rotation from './tree/Rotation';
import WhoRises from './tree/WhoRises';
import Fingerprints from './tricks/Fingerprints';
import KeyLock from './tricks/KeyLock';
import SharedLetters from './tries/SharedLetters';
import Suggestions from './tries/Suggestions';
import TurnsRound from './turns/TurnsRound';
import { GO_ROUND, RUST_ROUND } from './turns/turns-round';
import LastUsed from './windows/LastUsed';

const PLAYGROUNDS: Readonly<Record<string, ReactElement>> = {
  'rust-166': <RussianDolls />,
  'go-164': <BackButton />,
  'rust-171': <HotPotato />,
  'go-172': <TwoBaskets />,
  'rust-176': <BiggerTable />,
  'go-177': <FullestLocker />,
  'rust-182': <EmergencyRoom />,
  'go-181': <OpenFolders />,
  'rust-183': <HigherLower />,
  'go-186': <SortedAgenda />,
  'rust-189': <Mobile />,
  'go-192': <RedBlack />,
  'go-195': <CoinFloors />,
  'rust-196': <ThreeLines />,
  'rust-201': <SplitDrawer />,
  'go-202': <PriceRange />,
  'rust-204': <SharedLetters />,
  'go-206': <Suggestions />,
  'go-211': <CheckPage />,
  'rust-212': <FindChange />,
  'rust-213': <BlockChain />,
  'go-215': <SixteenDoors />,
  'rust-218': <PaperTrail trail={RUST_TRAIL} />,
  'go-218': <PaperTrail trail={GO_TRAIL} />,
  'rust-223': <OneOwner />,
  'go-223': <TwoCards />,
  'rust-231': <TurnAround />,
  'go-232': <TortoiseRace />,
  'rust-237': <Rotation />,
  'go-237': <WhoRises />,
  'rust-239': <Moneybox />,
  'go-241': <LastUsed />,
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
  'rust-283': <BitBoard question="¿Qué le pasa al número cada vez que se corre?" />,
  'go-283': <BitBoard question="Con una mano se llega a 31. ¿Y con ocho cables?" />,
  'go-288': <KeyLock />,
  'rust-292': <Fingerprints />,
  'rust-293': <StreetWalk cell="casa" />,
  'go-293': <StreetWalk cell="casillero" />,
  'rust-299': <FloorWalk building={RUST_BUILDING} />,
  'go-301': <FloorWalk building={GO_BUILDING} />,
  'rust-304': <Memories rule={RUST_HOOKS} />,
  'go-304': <Memories rule={GO_ROW} />,
  'rust-309': <Customs words={RUST_CUSTOMS} />,
  'go-312': <Customs words={GO_CUSTOMS} />,
  'rust-313': <BookedSeats />,
  'go-317': <ReadAhead />,
  'rust-318': <WhoLeaves rule={RUST_LEAVING} />,
  'go-319': <WhoLeaves rule={GO_LEAVING} />,
  'rust-323': <PlacesLine line={RUST_LINE} />,
  'go-324': <PlacesLine line={GO_LINE} />,
  'rust-328': <NestedMaps maps={RUST_NESTED} />,
  'go-329': <NestedMaps maps={GO_NESTED} />,
  'rust-337': <WholeMmu computer={RUST_COMPUTER} />,
  'go-337': <WholeMmu computer={GO_COMPUTER} />,
};

// What can be played with in the scene of an exercise. Most of them only have a picture.
export function playgroundOf(exercise: Exercise): ReactElement | null {
  const puzzle = ticketPuzzleOf(exercise);
  return puzzle ? <TicketWalk puzzle={puzzle} /> : (PLAYGROUNDS[exercise.id] ?? null);
}
