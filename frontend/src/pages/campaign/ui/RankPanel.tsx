import {
  rankName,
  rankSymbol,
  type CampaignLanguage,
  type CampaignSummary,
} from '../../../entities/campaign';

interface RankPanelProps {
  language: CampaignLanguage;
  summary: CampaignSummary;
  completed: number;
  worldCount: number;
}

const RankPanel = ({ language, summary, completed, worldCount }: RankPanelProps) => (
  <div className="quest-rank">
    <span className="rank-symbol" aria-hidden="true">
      {rankSymbol(completed)}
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
