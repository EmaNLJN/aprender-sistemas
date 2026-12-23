import { useStore } from 'zustand';
import { displayedSeconds, focusTimer, timerButtonLabel, timerDigits } from '../model/focus-timer';

const DURATIONS = [15, 25, 45] as const;

interface FocusTimerPanelProps {
  minutes: number;
  notify: (message: string) => void;
  onChooseMinutes: (minutes: number) => void;
}

const FocusTimerPanel = ({ minutes, notify, onChooseMinutes }: FocusTimerPanelProps) => {
  const phase = useStore(focusTimer.state, (state) => state.phase);
  const remaining = useStore(focusTimer.state, (state) => state.remaining);
  const seconds = displayedSeconds({ phase, remaining }, minutes);
  return (
    <div className="focus-timer">
      <span className="small-label">UN RATO PARA VOS</span>
      <div className="timer-options" role="group" aria-label="Duración de la sesión">
        {DURATIONS.map((option) => (
          <button
            key={option}
            aria-pressed={minutes === option}
            onClick={() => onChooseMinutes(option)}
          >
            {`${option} min`}
          </button>
        ))}
      </div>
      <div className="timer-digits" role="timer" aria-label="Tiempo restante">
        {timerDigits(seconds)}
      </div>
      <div className="timer-controls">
        <button
          className="text-button timer-toggle"
          onClick={() => focusTimer.toggle(minutes, notify)}
        >
          {timerButtonLabel(phase, seconds, minutes)}
        </button>
        <button
          className="text-button timer-reset"
          aria-label="Reiniciar temporizador"
          onClick={() => focusTimer.reset()}
        >
          ↺
        </button>
      </div>
      <p className="timer-note">El tiempo acompaña. La comprensión marca el ritmo.</p>
    </div>
  );
};

export default FocusTimerPanel;
