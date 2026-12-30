const AGAIN = 'Otra vez';

interface NextButtonProps {
  readonly label: string;
  readonly over: boolean;
  readonly secondary?: boolean;
  readonly onPress: () => void;
}

// The button that goes on, and starts again at the end. It keeps the width of the longest of its
// two texts, so that a second tap in the same place never falls on its neighbour.
const NextButton = ({ label, over, secondary = false, onPress }: NextButtonProps) => (
  <button
    className={`button exercise-next ${secondary ? 'secondary' : ''}`}
    data-longest={label.length > AGAIN.length ? label : AGAIN}
    onClick={onPress}
  >
    {over ? AGAIN : label}
  </button>
);

export default NextButton;
