import type { CampaignMission, DerivedWorld } from '../../../entities/campaign';

// The first mission that is open and still misses its code or its prediction.
export function nextMission(world: DerivedWorld): CampaignMission | undefined {
  if (!world.unlocked || world.completed) return undefined;
  return world.missions.find(
    (mission) => mission.allowed && (!mission.code || !mission.prediction),
  );
}
