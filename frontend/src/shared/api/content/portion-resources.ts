import type { PortionName } from './portions';

export const PORTION_RESOURCES: Readonly<Record<PortionName, string>> = {
  'lab.rust': '/api/exercises?catalog=lab&language=rust',
  'lab.go': '/api/exercises?catalog=lab&language=go',
  'quests.rust': '/api/exercises?catalog=quests&language=rust',
  'quests.go': '/api/exercises?catalog=quests&language=go',
  'cores.lowlevel': '/api/exercises?catalog=cores&domain=lowlevel',
  'cores.infra': '/api/exercises?catalog=cores&domain=infra',
  'cores.play': '/api/exercises?catalog=cores&domain=play',
  'cores.pc': '/api/exercises?catalog=cores&domain=pc',
  'campaign.rust': '/api/worlds?language=rust',
  'campaign.go': '/api/worlds?language=go',
  'workshops.lowlevel': '/api/workshops?domain=lowlevel',
  'workshops.infra': '/api/workshops?domain=infra',
  'workshops.play': '/api/workshops?domain=play',
  'workshops.pc': '/api/workshops?domain=pc',
  'atlas.rust': '/api/atlas?language=rust',
  'atlas.go': '/api/atlas?language=go',
  guide: '/api/guide',
  'essentials.rust': '/api/exercises?catalog=essentials&language=rust',
  'essentials.go': '/api/exercises?catalog=essentials&language=go',
};
