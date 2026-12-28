import { worldSceneFor, type DerivedWorld } from '../../../entities/campaign';
import { campaignMissionHref } from '../../../shared/config/url-grammar';
import { Miniature } from '../../../shared/ui/miniature';
import { PageHero } from '../../../shared/ui/page-hero';
import { nextMission } from './world-status';

interface CampaignHeroProps {
  world: DerivedWorld;
  index: number;
}

const CampaignHero = ({ world, index }: CampaignHeroProps) => {
  const building = worldSceneFor(index);
  const next = nextMission(world);
  return (
    <div className="quest-hero">
      <PageHero
        title={world.title}
        lead={world.story}
        picture={
          <Miniature
            scene={world.unlocked ? building.scene : building.lockedScene}
            origin={building.origin}
            unit={building.unit}
            viewBox="0 0 600 450"
            label={`El edificio de «${world.title}»${world.unlocked ? '' : ', todavía cerrado'}`}
          />
        }
      >
        {next ? (
          <a className="button" href={campaignMissionHref(world.id, next.id)}>
            Seguir la misión
          </a>
        ) : undefined}
      </PageHero>
    </div>
  );
};

export default CampaignHero;
