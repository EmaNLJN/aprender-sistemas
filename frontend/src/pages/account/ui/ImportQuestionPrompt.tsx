import type { ImportQuestion } from '../../../features/progress-sync';
import { ANSWER_CONFIRM, ANSWER_NO, ANSWER_YES, questionText } from './local-progress-texts';

interface ImportQuestionPromptProps {
  readonly question: ImportQuestion;
  readonly textId: string;
  onAnswer(yes: boolean): Promise<void>;
}

const ImportQuestionPrompt = ({ question, textId, onAnswer }: ImportQuestionPromptProps) => (
  <>
    <p id={textId}>{questionText(question)}</p>
    <div className="dialog-actions">
      <button type="button" className="button dark" onClick={() => void onAnswer(true)}>
        {question.stage === 'confirm' ? ANSWER_CONFIRM : ANSWER_YES}
      </button>
      <button type="button" className="button secondary" onClick={() => void onAnswer(false)}>
        {ANSWER_NO}
      </button>
    </div>
  </>
);

export default ImportQuestionPrompt;
