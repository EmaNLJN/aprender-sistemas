import { worldSceneFor } from '../../../../entities/campaign';
import type { Point, Scene } from '../../../../shared/ui/miniature';
import * as blocks from './building-blocks';
import * as steps from './first-steps';
import * as language from './language';
import * as machines from './machines';
import * as memory from './memory';
import * as structures from './structures';

export type Sky = 'rose' | 'blue' | 'sun' | 'lilac' | 'mint' | 'night';

// Every picture is drawn for the same window: 600 by 450.
export interface TopicPicture {
  readonly scene: Scene;
  readonly origin: Point;
  readonly unit: number;
  readonly sky: Sky;
}

export const TOPIC_WINDOW = '0 0 600 450';

const picture = (scene: Scene, sky: Sky, origin: Point = [285, 215], unit = 40): TopicPicture => ({
  scene,
  origin,
  unit,
  sky,
});

const TYPEWRITER = picture(language.typewriter, 'rose', [250, 220], 37);
const CASH_REGISTER = picture(language.cashRegister, 'mint', [255, 225], 36);
const PODIUM = picture(language.podium, 'sun', [255, 225], 36);
const CARD_CABINET = picture(language.cardCabinet, 'lilac', [265, 240], 37);
const ELEVATOR = picture(language.elevator, 'lilac', [260, 285], 34);
const CROSSROADS = picture(language.crossroads, 'mint', [265, 235], 36);
const HEIGHT_GATE = picture(language.heightGate, 'rose', [265, 250], 36);
const RULE_MACHINE = picture(language.ruleMachine, 'sun', [260, 225], 37);
const STATION_BELT = picture(language.stationBelt, 'sun', [265, 220], 37);
const SOCKETS = picture(language.sockets, 'lilac', [260, 225], 37);
const LETTER_DESK = picture(language.letterDesk, 'mint', [260, 235], 37);
const KITCHEN = picture(language.kitchen, 'sun', [265, 225], 37);
const SMALL_SHOP = picture(language.smallShop, 'mint', [260, 255], 36);
// The same mountain for the eight topics of challenges, each one under its own sky.
const summitUnder = (sky: Sky) => picture(structures.summit, sky, [235, 215], 34);
const LISTS = picture(structures.lists, 'rose', [205, 185], 31);
const STACKS = picture(structures.stacks, 'blue', [300, 262], 43);
const QUEUES = picture(structures.queues, 'sun', [205, 165], 37);
const HASHING = picture(structures.hashing, 'lilac', [255, 255], 38);
const TREE = picture(structures.binaryTree, 'mint', [300, 262], 38);
const SEARCH_TREE = picture(structures.searchTree, 'blue', [300, 262], 38);
const SKIP_LIST = picture(structures.skipList, 'lilac', [190, 170], 33);
const B_TREE = picture(structures.bTree, 'sun', [225, 215], 36);
const WHOLE_MACHINE = picture(memory.wholeMachine, 'rose', [265, 235], 30);
const SCREENS = picture(memory.nestedScreens, 'night', [255, 235], 35);
const CAKE = picture(memory.cakeInHalves, 'lilac', [255, 215], 37);
const BAR = picture(memory.fullBar, 'sun', [245, 195], 32);
const STADIUM = picture(memory.emptyStadium, 'mint', [265, 215], 31);
const CUSTOMS = picture(memory.customsGate, 'blue', [245, 200], 33);
const FRIDGE = picture(memory.fridgeNotes, 'mint', [250, 215], 34);
const FOUR_FLOORS = picture(structures.fourFloors, 'sun', [265, 245], 31);
const THEATRE = picture(structures.theatre, 'blue', [265, 185], 33);
const WORKBENCH = picture(structures.workbench, 'mint', [245, 200], 33);
const SWITCHBOARD = picture(structures.switchboard, 'lilac', [225, 185], 33);
const ROUND_OF_TURNS = picture(structures.roundOfTurns, 'blue', [250, 190], 33);
const SERVICE_WINDOW = picture(structures.serviceWindow, 'lilac', [265, 185], 33);
const TWO_WORLDS = picture(structures.twoWorlds, 'blue', [270, 262], 34);
const BELL_TOWER = picture(structures.bellTower, 'rose', [255, 262], 30);
const RING_WALL = picture(structures.ringWall, 'sun', [255, 240], 30);
const CONSOLE = picture(structures.console, 'night', [240, 245], 33);
const TINY_MACHINE = picture(structures.tinyMachine, 'lilac', [250, 235], 33);
const CIRCUIT = picture(structures.circuit, 'blue', [250, 225], 34);
const PLANK = picture(structures.plank, 'night', [215, 215], 33);
const TREE_HOUSES = picture(structures.treeHouses, 'mint', [270, 225], 36);
const TRAIN = picture(structures.train, 'blue', [205, 160], 33);
const SHARED_HOUSE = picture(structures.sharedHouse, 'lilac', [265, 165], 33);
const STREET = picture(structures.street, 'mint', [215, 165], 33);
const BLOCKCHAIN = picture(structures.blockchain, 'sun', [385, 150], 33);
const MERKLE = picture(structures.merkle, 'lilac', [235, 165], 33);
const TRIE = picture(structures.trie, 'mint', [235, 165], 33);
const BALANCE = picture(structures.balance, 'sun', [205, 205], 36);

const BOOK = picture(steps.openBook, 'sun', [290, 170], 42);
const PEDESTALS = picture(steps.pedestals, 'blue');
const DOORS = picture(steps.twoDoors, 'rose');
const CAROUSEL = picture(steps.carousel, 'lilac', [285, 225], 38);
const CHESTS = picture(steps.chests, 'mint');
const FACTORY = picture(steps.factory, 'rose', [285, 225], 38);
const LETTERS = picture(steps.letterBlocks, 'sun', [285, 210], 40);

const HOUSE = picture(blocks.houseAndKey, 'blue');
const ROOMS = picture(blocks.dollHouse, 'lilac', [285, 215], 38);
const BRIDGE = picture(blocks.brokenBridge, 'blue', [215, 180], 36);
const WAREHOUSE = picture(blocks.warehouse, 'mint', [285, 240], 36);
const CONVEYOR = picture(blocks.conveyor, 'rose', [205, 165], 36);
const MOULD = picture(blocks.sameMould, 'sun', [285, 215], 38);
const LANES = picture(blocks.lanes, 'mint', [240, 180], 34);
const LINKED = picture(blocks.linkedTowers, 'sun', [220, 200], 36);
const VILLAGE = picture(blocks.village, 'rose', [295, 160], 36);
const CLOCK = picture(blocks.clockTower, 'blue', [300, 295], 38);
const VAULT = picture(blocks.vault, 'night', [285, 215], 38);

const ABACUS = picture(machines.abacus, 'mint', [285, 225], 38);
const COLUMNS = picture(machines.growingColumns, 'blue', [225, 200], 36);
const GATE = picture(machines.sortingGate, 'lilac', [250, 170], 34);
const LEDGER = picture(machines.ledger, 'sun', [285, 195], 40);
const ANTENNA = picture(machines.antenna, 'lilac', [300, 255], 40);
const ISLETS = picture(machines.archipelago, 'blue', [300, 165], 38);
const BOARD = picture(machines.board, 'rose', [300, 140], 42);
const BEACON = picture(machines.beacon, 'night', [240, 225], 38);
const PARKING = picture(machines.parkingLot, 'mint', [260, 140], 38);
const COMPUTER = picture(machines.computer, 'lilac');

// The missions of the campaign happen in its worlds.
const world = (index: number, sky: Sky): TopicPicture => {
  const { scene, origin, unit } = worldSceneFor(index);
  return picture(scene, sky, origin, unit);
};
const STATION = world(0, 'rose');
const HARBOUR = world(1, 'lilac');
const ARCHIVE = world(2, 'mint');
const CORE = world(3, 'night');

const PLAY = {
  'play-transforms': MOULD,
  'play-raster': BOARD,
  'play-raycast': BEACON,
  'play-pathfinding': ISLETS,
  'play-physics': BEACON,
  'play-life': BOARD,
  'play-algebra': ABACUS,
  'play-minimax': BOARD,
};

// The same idea has the same building in both languages: these ids follow the name of the language.
const SHARED = {
  'essentials-reading': BOOK,
  'essentials-values': PEDESTALS,
  'essentials-decisions': DOORS,
  'essentials-loops': CAROUSEL,
  'essentials-texts': TYPEWRITER,
  'essentials-numbers': CASH_REGISTER,
  'essentials-list-tools': PODIUM,
  'essentials-maps': CARD_CABINET,
  'essentials-own-types': ELEVATOR,
  'essentials-choices': CROSSROADS,
  'essentials-errors': HEIGHT_GATE,
  'essentials-functions': RULE_MACHINE,
  'essentials-iterators': STATION_BELT,
  'essentials-contracts': SOCKETS,
  'essentials-input-output': LETTER_DESK,
  'essentials-concurrency': KITCHEN,
  'essentials-whole-program': SMALL_SHOP,
  'essentials-diy-challenges-structures': summitUnder('rose'),
  'essentials-diy-challenges-trees': summitUnder('mint'),
  'essentials-diy-challenges-letters': summitUnder('sun'),
  'essentials-diy-challenges-pointers': summitUnder('lilac'),
  'essentials-diy-challenges-kernel': summitUnder('night'),
  'essentials-diy-challenges-bits': summitUnder('blue'),
  'essentials-diy-challenges-mmu': summitUnder('sun'),
  'essentials-diy-challenges-memory': summitUnder('rose'),
  'essentials-diy-lists': LISTS,
  'essentials-diy-stacks': STACKS,
  'essentials-diy-queues': QUEUES,
  'essentials-diy-hashing': HASHING,
  'essentials-diy-binary-tree': TREE,
  'essentials-diy-search-tree': SEARCH_TREE,
  'essentials-diy-balanced-trees': BALANCE,
  'essentials-diy-skip-list': SKIP_LIST,
  'essentials-diy-b-tree': B_TREE,
  'essentials-diy-tries': TRIE,
  'essentials-diy-merkle': MERKLE,
  'essentials-diy-blockchain-trees': BLOCKCHAIN,
  'essentials-diy-addresses': STREET,
  'essentials-diy-sharing': SHARED_HOUSE,
  'essentials-diy-linked-list': TRAIN,
  'essentials-diy-pointer-tree': TREE_HOUSES,
  'essentials-diy-shared-pointers': PLANK,
  'essentials-diy-gates': CIRCUIT,
  'essentials-diy-tiny-machine': TINY_MACHINE,
  'essentials-diy-screen-and-keys': CONSOLE,
  'essentials-diy-rings': RING_WALL,
  'essentials-diy-interrupts': BELL_TOWER,
  'essentials-diy-paging': TWO_WORLDS,
  'essentials-diy-system-calls': SERVICE_WINDOW,
  'essentials-diy-scheduling': ROUND_OF_TURNS,
  'essentials-diy-bits': SWITCHBOARD,
  'essentials-diy-bit-tricks': WORKBENCH,
  'essentials-diy-address-translation': THEATRE,
  'essentials-diy-page-levels': FOUR_FLOORS,
  'essentials-diy-tlb': FRIDGE,
  'essentials-diy-page-faults': CUSTOMS,
  'essentials-diy-virtual-memory': STADIUM,
  'essentials-diy-page-replacement': BAR,
  'essentials-diy-memory-allocation': CAKE,
  'essentials-diy-virtual-machines': SCREENS,
  'essentials-diy-complete-mmu': WHOLE_MACHINE,
  'systems-cache': HASHING,
  'systems-heap': PARKING,
  'systems-mmu': VILLAGE,
  'systems-tlb': HOUSE,
  'systems-vm': COMPUTER,
  'systems-stack': STACKS,
  'systems-scheduler': LANES,
  'systems-interrupts': CLOCK,
  'systems-wal': LEDGER,
  'systems-lsm': WAREHOUSE,
  'systems-quorum': ISLETS,
  'systems-clocks': CLOCK,
  'systems-network': ANTENNA,
  'systems-backpressure': CONVEYOR,
  'systems-balancing': GATE,
  'systems-sharding': CAROUSEL,
  'systems-pc': COMPUTER,
};

const RUST = {
  'rust-basics': CHESTS,
  'rust-control': FACTORY,
  'rust-ownership': HOUSE,
  'rust-text': LETTERS,
  'rust-models': ROOMS,
  'rust-errors': BRIDGE,
  'rust-collections': WAREHOUSE,
  'rust-iterators': CONVEYOR,
  'rust-generics': MOULD,
  'rust-systems': LANES,
  'rust-pointers': LINKED,
  'rust-advanced-traits': GATE,
  'rust-modules': VILLAGE,
  'rust-async': CLOCK,
  'rust-contracts': VAULT,
  'rust-rule-puzzles': ABACUS,
  'rust-text-puzzles': LETTERS,
  'rust-sequence-puzzles': COLUMNS,
  'rust-parsing-puzzles': GATE,
  'rust-system-puzzles': LEDGER,
  'rust-quest-robot': STATION,
  'rust-quest-signal': HARBOUR,
  'rust-quest-routes': ARCHIVE,
  'rust-quest-machine': CORE,
};

const GO = {
  'go-basics': CHESTS,
  'go-flow': FACTORY,
  'go-slices': PARKING,
  'go-collections': WAREHOUSE,
  'go-structs': ROOMS,
  'go-errors': BRIDGE,
  'go-interfaces': GATE,
  'go-defer': HOUSE,
  'go-concurrency': LANES,
  'go-project': LEDGER,
  'go-generics': MOULD,
  'go-pointers': LINKED,
  'go-coordination': CLOCK,
  'go-io': ANTENNA,
  'go-tooling': VILLAGE,
  'go-numeric-puzzles': ABACUS,
  'go-text-puzzles': LETTERS,
  'go-data-puzzles': COLUMNS,
  'go-state-machines': GATE,
  'go-streaming': CONVEYOR,
  'go-rover-quests': STATION,
  'go-packet-quests': HARBOUR,
  'go-graph-quests': ARCHIVE,
  'go-resilience-quests': CORE,
};

const PICTURES: Readonly<Record<string, TopicPicture>> = { ...PLAY, ...SHARED, ...RUST, ...GO };

// A topic without a building of its own gets the vault: it is closed until someone draws it.
export function topicPicture(topicId: string): TopicPicture {
  return PICTURES[topicId] ?? PICTURES[topicId.replace(/^(rust|go)-/, '')] ?? VAULT;
}
