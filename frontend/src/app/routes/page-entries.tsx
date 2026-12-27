import type { ReactElement } from 'react';
import type { GuideLanguage } from '../../entities/guide';
import { isAdmin, sessionStore } from '../../entities/session';
import {
  AtlasPage,
  createAtlasSession,
  type AtlasLanguage,
  type AtlasSession,
} from '../../pages/atlas';
import {
  CampaignPage,
  createCampaignSession,
  openCampaignSession,
  type CampaignSession,
  type MissionContent,
} from '../../pages/campaign';
import { LabPage, enterLab, type LabWorkshop } from '../../pages/lab';
import { LibraryPage } from '../../pages/library';
import { MethodPage } from '../../pages/method';
import { ProjectPage } from '../../pages/project';
import { RoutePage } from '../../pages/route';
import { SystemsPage } from '../../pages/systems';
import { ADMIN_VIEW, readLinkQuery, type Route } from '../../shared/config/url-grammar';
import { stop } from '../../shared/lib/celebration';
import { reloadDocument } from '../../shared/lib/reload-document';
import AdminRoute from '../account/AdminRoute';
import { getContent } from '../content/content';
import {
  announceWith,
  currentLabSession,
  keepLabSession,
  labApi,
  labCatalog,
  labRunner,
} from '../lab/lab-api';
import { labHarness } from '../lab/server-execution';
import { appProgressBackup } from '../progress-backup/app-progress-backup';
import { allWorkshops, refreshCampaign, refreshSystems, systemsModels } from './page-engines';
import { createProjectKit } from './project-kit';

export interface PageContext {
  readonly language: GuideLanguage;
  notify(message: string): void;
  // What Método does when its «Borrar todo» ends with another view on screen.
  redraw(): void;
  closeAdministration(): void;
}

type PageEntry = (context: PageContext) => ReactElement;

const atlasSessions: Record<AtlasLanguage, AtlasSession> = {
  rust: createAtlasSession(),
  go: createAtlasSession(),
};
let campaignSession: CampaignSession = createCampaignSession();
const projectKit = createProjectKit(labApi);

function scrollMainToTop(): void {
  document.getElementById('main')?.scrollIntoView({ block: 'start' });
}

function missionsOf(language: GuideLanguage): Map<string, MissionContent> {
  const { lab, quests } = getContent();
  return new Map(
    [...lab[language], ...quests[language]].map(({ id, title, objective, challengeType }) => [
      id,
      { title, objective, challengeType },
    ]),
  );
}

const enterCampaign: PageEntry = ({ language, notify }) => {
  refreshCampaign();
  const { world } = readLinkQuery(location.search);
  campaignSession = openCampaignSession(campaignSession, language, world);
  return (
    <CampaignPage
      language={language}
      missions={missionsOf(language)}
      initialSession={campaignSession}
      notify={notify}
      onSessionChange={(next) => {
        campaignSession = next;
      }}
    />
  );
};

const enterSystems: PageEntry = ({ language, notify }) => {
  refreshSystems();
  return (
    <SystemsPage
      language={language}
      models={systemsModels}
      exercises={labApi.getExercises()}
      notify={notify}
      downloadKit={(workshop) => projectKit.download(workshop, language)}
      scrollToTop={scrollMainToTop}
    />
  );
};

const enterLaboratory: PageEntry = ({ language, notify }) => {
  announceWith(notify);
  void labHarness.refresh();
  const query = readLinkQuery(location.search);
  const session = enterLab(currentLabSession(), language, query, labCatalog);
  keepLabSession(session);
  return (
    <LabPage
      language={language}
      catalog={labCatalog}
      workshops={allWorkshops(getContent()) as unknown as LabWorkshop[]}
      runner={labRunner}
      harness={labHarness}
      initialSession={session}
      notify={notify}
      scrollToTop={scrollMainToTop}
      onSessionChange={keepLabSession}
    />
  );
};

const enterRoute: PageEntry = ({ language, notify }) => (
  <RoutePage guide={getContent().guide} language={language} notify={notify} />
);

const ENTRIES: Readonly<Record<Route, PageEntry>> = {
  administracion: (context) => (
    <AdminRoute onClose={context.closeAdministration} withoutRole={enterRoute(context)} />
  ),
  recorrido: enterRoute,
  campana: enterCampaign,
  sistemas: enterSystems,
  atlas: ({ language }) => (
    <AtlasPage
      entries={getContent().atlas[language]}
      initialSession={atlasSessions[language]}
      language={language}
      onSessionChange={(session) => {
        atlasSessions[language] = session;
      }}
    />
  ),
  laboratorio: enterLaboratory,
  biblioteca: () => <LibraryPage resources={getContent().guide.resources} />,
  proyecto: ({ language }) => <ProjectPage language={language} />,
  metodo: ({ notify, redraw }) => (
    <MethodPage
      sources={getContent().guide.sources}
      progressBackup={appProgressBackup()}
      notify={notify}
      reloadDocument={reloadDocument}
      redraw={redraw}
    />
  ),
};

const PAGE_NAMES: Readonly<Record<Route, string>> = {
  administracion: 'la administración',
  recorrido: 'el recorrido',
  campana: 'la campaña',
  sistemas: 'Sistemas',
  atlas: 'el Atlas',
  laboratorio: 'el laboratorio',
  biblioteca: 'la Biblioteca',
  proyecto: 'el proyecto',
  metodo: 'Método',
};

// What the console says when the page of a view cannot be drawn.
export function pageFailureMessage(view: Route): string {
  return `No se pudo mostrar ${PAGE_NAMES[view]}.`;
}

// The server is the authority: without the role the address shows the route, and asks for nothing.
export function resolveRoute(route: Route): Route {
  if (route !== ADMIN_VIEW) return route;
  return isAdmin(sessionStore.getState().user) ? route : 'recorrido';
}

export function enterPage(view: Route, context: PageContext): ReactElement {
  return ENTRIES[view](context);
}

export function leavePages(): void {
  labRunner.abort();
  stop();
}
