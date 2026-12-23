import type { CampaignLinkAccess } from '../../../entities/campaign/bridge';
import { worldHref } from '../../../shared/config/url-grammar';

const CampaignLock = ({ access }: { access: CampaignLinkAccess }) => (
  <section className="quest-direct-lock">
    <div className="eyebrow">CAMPAÑA · ACCESO A LA MISIÓN</div>
    <h1>
      Primero, las piezas
      <br />
      <em>que te preparan.</em>
    </h1>
    <p>Esta misión todavía no está disponible en tu campaña.</p>
    <ul>
      {access.reasons.map((reason) => (
        <li key={reason}>{reason}</li>
      ))}
    </ul>
    <a className="button" href={access.worldId ? worldHref(access.worldId) : '#campana'}>
      Ver mi mapa →
    </a>
  </section>
);

export default CampaignLock;
