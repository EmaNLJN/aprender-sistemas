import { useRef, useState } from 'react';
import { useStore } from 'zustand';
import {
  countCompletedSteps,
  nextPendingStep,
  routeStore,
  trackSteps,
  type GuideData,
  type GuideLanguage,
  type RouteStore,
} from '../../../entities/guide';
import { focusTimer } from '../model/focus-timer';
import { answerQuiz, chooseMinutes, toggleStep } from '../model/route-actions';
import {
  findStep,
  LESSON_COMPLETED_NOTICE,
  LESSON_REOPENED_NOTICE,
  nextStepLabel,
} from '../model/route-view';
import FocusCard from './FocusCard';
import FocusTimerPanel from './FocusTimerPanel';
import LessonDialog from './LessonDialog';
import RouteHero from './RouteHero';
import RouteModules from './RouteModules';
import RouteRecommendation from './RouteRecommendation';

interface RoutePageProps {
  guide: GuideData;
  language: GuideLanguage;
  notify: (message: string) => void;
  store?: RouteStore;
}

interface OpenLesson {
  stepId: string;
  opener: HTMLElement;
}

const COMPLETION_BANNER =
  'Completaste tu recorrido inicial. Elegí un proyecto, repetí un desafío con otra condición o volvé a un tema que quieras afianzar.';

const RoutePage = ({ guide, language, notify, store = routeStore }: RoutePageProps) => {
  useStore(store.changes, (state) => state.revision);
  const [lesson, setLesson] = useState<OpenLesson | null>(null);
  const cardActionRef = useRef<HTMLElement | null>(null);
  const progress = store.getProgress();
  const track = guide.tracks[language];
  const steps = trackSteps(track);
  const next = nextPendingStep(steps, progress.completed);
  const lessonStep = lesson ? findStep(guide, lesson.stepId) : undefined;

  const openLesson = (stepId: string, opener: HTMLElement) => setLesson({ stepId, opener });

  const closeLesson = () => {
    const target = lesson?.opener.isConnected ? lesson.opener : cardActionRef.current;
    setLesson(null);
    target?.focus({ preventScroll: true });
  };

  const completeLesson = (stepId: string) => {
    const wasComplete = store.getProgress().completed.includes(stepId);
    toggleStep(store, stepId);
    notify(wasComplete ? LESSON_REOPENED_NOTICE : LESSON_COMPLETED_NOTICE);
  };

  const chooseDuration = (minutes: number) => {
    chooseMinutes(store, minutes);
    focusTimer.reset();
  };

  return (
    <>
      <RouteHero language={language} moduleCount={track.modules.length} stepCount={steps.length} />
      {next ? null : <div className="completion-banner">{COMPLETION_BANNER}</div>}
      <FocusCard
        next={next}
        label={nextStepLabel(steps, next)}
        keepAction={(element) => {
          cardActionRef.current = element;
        }}
        onOpenLesson={openLesson}
      >
        <FocusTimerPanel
          minutes={progress.minutes}
          onToggle={() => focusTimer.toggle(store.getProgress().minutes, notify)}
          onChooseMinutes={chooseDuration}
        />
      </FocusCard>
      <RouteModules
        track={track}
        completed={progress.completed}
        completedCount={countCompletedSteps(steps, progress.completed)}
        stepCount={steps.length}
        onToggleStep={(stepId) => toggleStep(store, stepId)}
        onOpenLesson={openLesson}
      />
      <RouteRecommendation language={language} />
      {lessonStep ? (
        <LessonDialog
          step={lessonStep}
          language={language}
          resources={guide.resources}
          answer={progress.quizAnswers[lessonStep.id]}
          completed={progress.completed.includes(lessonStep.id)}
          onAnswer={(answer) => answerQuiz(store, lessonStep.id, answer)}
          onComplete={() => completeLesson(lessonStep.id)}
          onClose={closeLesson}
        />
      ) : null}
    </>
  );
};

export default RoutePage;
