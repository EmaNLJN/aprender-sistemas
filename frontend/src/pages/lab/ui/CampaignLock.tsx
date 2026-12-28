import type { CampaignLinkAccess } from '../../../entities/campaign/bridge';
import { worldHref } from '../../../shared/config/url-grammar';

const CampaignLock = ({ access }: { access: CampaignLinkAccess }) => (
  <section className="page-body lab-map-lock">
    <p className="lab-map-kicker">Campaña · acceso a la misión</p>
    <h1>Primero, las piezas que te preparan.</h1>
    <p>Esta misión todavía no está disponible en tu campaña.</p>
    <ul>
      {access.reasons.map((reason) => (
        <li key={reason}>{reason}</li>
      ))}
    </ul>
    <a className="button" href={access.worldId ? worldHref(access.worldId) : '#campana'}>
      Ver mi mapa
    </a>
  </section>
);

export default CampaignLock;
