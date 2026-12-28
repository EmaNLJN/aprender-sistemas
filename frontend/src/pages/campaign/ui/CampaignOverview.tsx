import {
  PASS_SCORE,
  campaignCounts,
  type CampaignLanguage,
  type CampaignSummary,
  type DerivedWorld,
} from '../../../entities/campaign';
import { FREE_LAB_HREF } from '../../../shared/config/url-grammar';
import RankPanel from './RankPanel';

interface CampaignOverviewProps {
  language: CampaignLanguage;
  worlds: readonly DerivedWorld[];
  summary: CampaignSummary;
}

const CampaignOverview = ({ language, worlds, summary }: CampaignOverviewProps) => {
  const counts = campaignCounts(worlds);
  return (
    <div className="quest-overview">
      <div className="quest-overview-text">
        <h2 className="section-title">Cuatro mundos</h2>
        <p>
          <strong>El próximo nivel lo construís vos.</strong>
          {` Una expedición por las ideas que hacen especial a ${language === 'rust' ? 'Rust' : 'Go'}. Repará, inventá y defendé tu solución frente a pruebas reales.`}
        </p>
        <ul className="quest-pills">
          <li>
            <span>{`${counts.worlds} mundos`}</span>
          </li>
          <li>
            <span>{`${counts.missions} misiones`}</span>
          </li>
          <li>
            <span>{`${counts.newChallenges} desafíos nuevos`}</span>
          </li>
        </ul>
        <p>
          <strong>Una ruta con propósito.</strong>
          {` Cada mundo abre el siguiente al reunir ${PASS_SCORE} XP, verificar sus seis misiones, resolver la predicción final y superar su checkpoint. Tu `}
          <a href={FREE_LAB_HREF}>laboratorio libre</a> sigue disponible.
        </p>
      </div>
      <RankPanel
        language={language}
        summary={summary}
        completed={worlds.filter((world) => world.completed).length}
        worldCount={counts.worlds}
      />
    </div>
  );
};

export default CampaignOverview;
