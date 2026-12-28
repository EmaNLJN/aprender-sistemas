import {
  worldMapStatus,
  type CampaignMission,
  type DerivedWorld,
} from '../../../entities/campaign';

export function worldStatus(world: DerivedWorld): string {
  return worldMapStatus(world).replace(' →', '');
}

// The first mission that is open and still misses its code or its prediction.
export function nextMission(world: DerivedWorld): CampaignMission | undefined {
  if (!world.unlocked || world.completed) return undefined;
  return world.missions.find(
    (mission) => mission.allowed && (!mission.code || !mission.prediction),
  );
}
