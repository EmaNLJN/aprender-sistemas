import { Miniature, type Point } from '../../../shared/ui/miniature';
import { trophyScene } from './trophy-scene';
import { rankName, type CampaignLanguage, type CampaignSummary } from '../../../entities/campaign';

interface RankPanelProps {
  language: CampaignLanguage;
  summary: CampaignSummary;
  completed: number;
  worldCount: number;
}

const ORIGIN: Point = [60, 62];
const EARNED = trophyScene(true);
const PENDING = trophyScene(false);

const RankPanel = ({ language, summary, completed, worldCount }: RankPanelProps) => (
  <div className="quest-rank">
    <span className="rank-emblem">
      <Miniature
        scene={completed > 0 ? EARNED : PENDING}
        origin={ORIGIN}
        unit={30}
        viewBox="0 0 120 130"
      />
    </span>
    <div>
      <span className="quest-rank-label">{`Campaña de ${language === 'rust' ? 'Rust' : 'Go'}`}</span>
      <span className="quest-rank-label">Tu rango</span>
      <strong>{rankName(completed)}</strong>
    </div>
    <div className="quest-rank-score">
      <span>{`${summary.score} / ${summary.maxScore} XP de campaña`}</span>
      <span>{`${completed} de ${worldCount} insignias`}</span>
    </div>
    <progress value={summary.score} max={summary.maxScore} aria-label="Experiencia de campaña" />
  </div>
);

export default RankPanel;
