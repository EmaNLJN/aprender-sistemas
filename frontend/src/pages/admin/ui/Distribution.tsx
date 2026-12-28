import type { OptionOwner } from '../model/content-titles';
import { NO_DATA, countNoun, formatCount, showsDistribution } from '../model/usage-format';
import { FEW_ANSWERS, NO_DATA_NAME } from '../model/usage-labels';
import type { OptionSpread } from '../model/usage-types';
import { useContentTitles } from './content-titles-context';

interface DistributionProps {
  readonly owner: OptionOwner;
  readonly ownerId: string;
  readonly spread: OptionSpread;
  readonly label: string;
}

const Distribution = ({ owner, ownerId, spread, label }: DistributionProps) => {
  const titles = useContentTitles();
  // C5 also counts as answered a right answer whose option it does not have.
  const known = spread.options.reduce((sum, { students }) => sum + students, 0);
  if (known === 0) {
    return (
      <span role="img" aria-label={NO_DATA_NAME}>
        {NO_DATA}
      </span>
    );
  }
  if (!showsDistribution(known)) {
    return (
      <p className="usage-note">{`${countNoun(known, 'respuesta', 'respuestas')}. ${FEW_ANSWERS}`}</p>
    );
  }
  return (
    <ul className="usage-distribution" aria-label={label}>
      {spread.options.map(({ option, students }) => {
        const text = titles.option(owner, ownerId, option);
        const share = `${formatCount(students)} de ${formatCount(known)}`;
        return (
          <li key={option}>
            <span>{text}</span>{' '}
            <meter min={0} max={known} value={students} aria-label={`${text}: ${share}`} />{' '}
            <span>{share}</span>
          </li>
        );
      })}
    </ul>
  );
};

export default Distribution;
