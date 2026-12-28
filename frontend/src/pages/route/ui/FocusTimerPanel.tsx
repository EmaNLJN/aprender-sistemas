import { useStore } from 'zustand';
import { displayedSeconds, focusTimer, timerButtonLabel, timerDigits } from '../model/focus-timer';

const DURATIONS = [15, 25, 45] as const;

interface FocusTimerPanelProps {
  minutes: number;
  onToggle: () => void;
  onChooseMinutes: (minutes: number) => void;
}

const FocusTimerPanel = ({ minutes, onToggle, onChooseMinutes }: FocusTimerPanelProps) => {
  const phase = useStore(focusTimer.state, (state) => state.phase);
  const remaining = useStore(focusTimer.state, (state) => state.remaining);
  const seconds = displayedSeconds({ phase, remaining }, minutes);
  return (
    <div className="route-timer">
      <div className="route-timer-inner">
        <div className="route-timer-intro">
          <h2>Un rato para vos</h2>
          <p>El tiempo acompaña. La comprensión marca el ritmo.</p>
        </div>
        <div className="route-durations" role="group" aria-label="Duración de la sesión">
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
        <div className="route-digits" role="timer" aria-label="Tiempo restante">
          {timerDigits(seconds)}
        </div>
        <div className="route-timer-controls">
          <button className="button" onClick={onToggle}>
            {timerButtonLabel(phase, seconds, minutes)}
          </button>
          <button
            className="route-reset"
            aria-label="Reiniciar temporizador"
            onClick={() => focusTimer.reset()}
          >
            Reiniciar
          </button>
        </div>
      </div>
    </div>
  );
};

export default FocusTimerPanel;
