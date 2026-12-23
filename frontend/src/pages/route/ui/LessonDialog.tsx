import type { FunctionComponent } from 'react';
import type { GuideLanguage, GuideResource, GuideStep } from '../../../entities/guide';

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

const LessonDialog: FunctionComponent<LessonDialogProps> = () => {
  throw new Error('not implemented');
};

export default LessonDialog;
