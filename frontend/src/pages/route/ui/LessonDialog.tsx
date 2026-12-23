import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { GuideLanguage, GuideResource, GuideStep } from '../../../entities/guide';
import { languageName, lessonResources, quizFeedback } from '../model/route-view';

interface LessonDialogProps {
  step: GuideStep;
  language: GuideLanguage;
  resources: readonly GuideResource[];
  answer: number | undefined;
  completed: boolean;
  onAnswer: (answer: number) => void;
  onComplete: () => void;
  onClose: () => void;
}

const LessonDialog = ({
  step,
  language,
  resources,
  answer,
  completed,
  onAnswer,
  onComplete,
  onClose,
}: LessonDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const feedback = quizFeedback(step, answer);

  useLayoutEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const close = () => dialogRef.current?.close();
  const complete = () => {
    onComplete();
    close();
  };

  return createPortal(
    <dialog ref={dialogRef} id="lesson-dialog" aria-labelledby="lesson-title" onClose={onClose}>
      <div className="dialog-content" id="lesson-content">
        <div className="dialog-top">
          <span className="small-label">
            {`${languageName(language).toUpperCase()} · UNA SESIÓN ORIENTATIVA`}
          </span>
          <button className="close-dialog" aria-label="Cerrar sesión" onClick={close}>
            ×
          </button>
        </div>
        <h2 id="lesson-title">{step.title}</h2>
        <p>{step.objective}</p>
        <div className="lesson-block">
          <h3>Tu desafío</h3>
          <p>{step.task}</p>
        </div>
        <div className="done-criteria">
          <span className="small-label">LO LOGRASTE CUANDO</span>
          <p>{step.doneWhen}</p>
        </div>
        <div className="lesson-resources">
          {lessonResources(step, resources).map((resource) => (
            <a key={resource.id} href={resource.url} target="_blank" rel="noopener noreferrer">
              {`${resource.title} ↗`}
            </a>
          ))}
        </div>
        <div className="quiz">
          <h3>{`Antes de seguir: ${step.quiz.question}`}</h3>
          <div className="quiz-options">
            {step.quiz.options.map((option, index) => (
              <button
                key={option}
                className="quiz-option"
                aria-pressed={answer === index}
                onClick={() => onAnswer(index)}
              >
                <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                <span>{option}</span>
              </button>
            ))}
          </div>
          <p
            className={feedback?.correct ? 'quiz-feedback correct' : 'quiz-feedback'}
            id="quiz-feedback"
            role="status"
            aria-live="polite"
            hidden={!feedback}
          >
            {feedback?.text}
          </p>
        </div>
        <div className="dialog-actions">
          <button className="button secondary" onClick={close}>
            Seguir después
          </button>
          <button className="button" onClick={complete}>
            {`${completed ? 'Volver a practicar' : 'Marcar como hecho'} `}
            <span aria-hidden="true">✓</span>
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
};

export default LessonDialog;
