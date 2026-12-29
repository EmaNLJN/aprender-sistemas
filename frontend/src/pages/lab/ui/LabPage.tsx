import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useStore } from 'zustand';
import { campaignEngine, missionTypeLabel } from '../../../entities/campaign';
import {
  labStore,
  type Exercise,
  type ExerciseCatalog,
  type ExerciseLanguage,
} from '../../../entities/exercise';
import { systemsEngine } from '../../../entities/systems-workshop';
import type { ApiRunProgress, ExerciseRunner, RunState } from '../../../features/run-exercise';
import type { HarnessHolder } from '../../../shared/api/content';
import type { ExercisePhase } from '../../../shared/config/url-grammar';
import { navigateTo } from '../lib/browser';
import { showExercise } from '../model/enter-lab';
import { choosePhase, openExerciseSession, showMap, type LabSession } from '../model/lab-session';
import { replaceLabUrl } from '../model/lab-url';
import {
  backLabel,
  campaignLock,
  finishHref,
  missionContext,
  navigationList,
} from '../model/mission-bridges';
import { saveLab } from '../model/mission-engines';
import type { LabWorkshop } from '../model/types';
import CampaignLock from './CampaignLock';
import CodePhase from './exercise/CodePhase';
import ExerciseView from './exercise/ExerciseView';
import LearnPhase from './exercise/LearnPhase';
import ReflectPhase from './exercise/ReflectPhase';
import usePlaygrounds from './exercise/scene/use-playgrounds';
import LabMap from './map/LabMap';

export interface LabPageProps {
  language: ExerciseLanguage;
  catalog: ExerciseCatalog;
  workshops: readonly LabWorkshop[];
  runner: ExerciseRunner<ApiRunProgress>;
  harness: Pick<HarnessHolder, 'current' | 'subscribe'>;
  initialSession: LabSession;
  notify: (message: string) => void;
  scrollToTop: () => void;
  onSessionChange: (session: LabSession) => void;
}

const selectRevision = (state: { revision: number }) => state.revision;
const selectRunningId = (state: RunState<ApiRunProgress>) =>
  state.status === 'running' ? state.exerciseId : null;
const EMPTY_RECORD = Object.freeze({});

const LabPage = ({
  language,
  catalog,
  workshops,
  runner,
  harness,
  initialSession,
  notify,
  scrollToTop,
  onSessionChange,
}: LabPageProps) => {
  const [session, setSession] = useState(initialSession);
  const latestSessionRef = useRef(initialSession);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const tabButtonsRef = useRef<Partial<Record<ExercisePhase, HTMLButtonElement | null>>>({});
  useStore(labStore.changes, selectRevision);
  useStore(campaignEngine.changes, selectRevision);
  useStore(systemsEngine.changes, selectRevision);
  const runningId = useStore(runner.state, selectRunningId);
  // Asked for since the map, so that they are here when an exercise opens.
  usePlaygrounds();

  useEffect(() => {
    replaceLabUrl(session.mode, session.selectedId, session.phase);
  }, [session.mode, session.selectedId, session.phase]);

  const update = (change: (current: LabSession) => LabSession) => {
    const next = change(latestSessionRef.current);
    latestSessionRef.current = next;
    onSessionChange(next);
    setSession(next);
  };

  const exercise: Exercise | undefined =
    session.mode === 'exercise' && session.selectedId
      ? catalog.byId.get(session.selectedId)
      : undefined;

  const openExercise = (id: string) => {
    const target = catalog.byId.get(id);
    if (!target || target.language !== language) return;
    runner.abort();
    labStore.getProgress().selected[language] = id;
    saveLab();
    showExercise(target, latestSessionRef.current.link);
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the exercise heading has to exist before it takes the focus
    flushSync(() => update((current) => openExerciseSession(current, id)));
    scrollToTop();
    headingRef.current?.focus();
  };

  const finishNavigation = () => {
    const href = finishHref(latestSessionRef.current.link, language);
    if (href) {
      navigateTo(href);
      return;
    }
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the map has to be drawn before the page scrolls to the top
    flushSync(() => update(showMap));
  };

  const changePhase = (phase: ExercisePhase) => {
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the selected tab has to be drawn before it takes the focus
    flushSync(() => update((current) => choosePhase(current, phase)));
    tabButtonsRef.current[phase]?.focus({ preventScroll: true });
  };

  if (!exercise) {
    return (
      <LabMap
        language={language}
        catalog={catalog.exercises}
        filters={session.filters}
        selectedId={session.selectedId}
        notify={notify}
        onSessionChange={update}
        onOpen={openExercise}
      />
    );
  }

  const lock = campaignLock(campaignEngine, session.link, exercise);
  if (lock) return <CampaignLock access={lock} />;

  const record = labStore.getProgress().records[exercise.id] ?? EMPTY_RECORD;
  const items = navigationList(
    catalog.exercises,
    catalog.byId,
    { workshops, campaign: campaignEngine },
    session.link,
    language,
    exercise.id,
  );
  const index = items.findIndex((item) => item.id === exercise.id);
  const step = (offset: 1 | -1) => {
    const target = items[index + offset];
    if (target) openExercise(target.id);
    else finishNavigation();
  };

  return (
    <ExerciseView
      key={exercise.id}
      exercise={exercise}
      context={missionContext(
        { workshops, progress: systemsEngine, campaign: campaignEngine },
        session.link,
        exercise,
      )}
      typeLabel={missionTypeLabel(exercise.challengeType)}
      backLabel={backLabel(session.link)}
      position={index + 1}
      total={items.length}
      phase={session.phase}
      headingRef={headingRef}
      tabButtonsRef={tabButtonsRef}
      onBack={() => {
        runner.abort();
        finishNavigation();
        scrollToTop();
      }}
      onStep={step}
      onPhase={changePhase}
    >
      {session.phase === 'learn' && (
        <LearnPhase
          exercise={exercise}
          record={record}
          session={session}
          notify={notify}
          onSessionChange={update}
          onPhase={changePhase}
        />
      )}
      {session.phase === 'code' && (
        <CodePhase
          exercise={exercise}
          record={record}
          runner={runner}
          running={runningId !== null}
          runningHere={runningId === exercise.id}
          harness={harness}
          notify={notify}
          onPhase={changePhase}
        />
      )}
      {session.phase === 'reflect' && (
        <ReflectPhase
          exercise={exercise}
          record={record}
          isLast={index === items.length - 1}
          lastLabel={backLabel(session.link)}
          notify={notify}
          onPhase={changePhase}
          onNext={() => step(1)}
        />
      )}
    </ExerciseView>
  );
};

export default LabPage;
