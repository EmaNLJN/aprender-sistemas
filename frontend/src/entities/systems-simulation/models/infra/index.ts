import { backpressureModel } from './backpressure';
import { balancingModel } from './balancing';
import { clocksModel } from './clocks';
import { lsmModel } from './lsm';
import { networkModel } from './network';
import { quorumModel } from './quorum';
import { shardingModel } from './sharding';
import { walModel } from './wal';

export const infraModels = {
  wal: walModel,
  lsm: lsmModel,
  quorum: quorumModel,
  clocks: clocksModel,
  network: networkModel,
  backpressure: backpressureModel,
  balancing: balancingModel,
  sharding: shardingModel,
};
