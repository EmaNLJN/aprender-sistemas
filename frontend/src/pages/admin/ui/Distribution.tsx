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
  if (spread.answered === 0) {
    return (
      <span role="img" aria-label={NO_DATA_NAME}>
        {NO_DATA}
      </span>
    );
  }
  if (!showsDistribution(spread.answered)) {
    return (
      <p className="usage-note">{`${countNoun(spread.answered, 'respuesta', 'respuestas')}. ${FEW_ANSWERS}`}</p>
    );
  }
  return (
    <ul className="usage-distribution" aria-label={label}>
      {spread.options.map(({ option, students }) => {
        const text = titles.option(owner, ownerId, option);
        const share = `${formatCount(students)} de ${formatCount(spread.answered)}`;
        return (
          <li key={option}>
            <span>{text}</span>{' '}
            <meter
              min={0}
              max={spread.answered}
              value={students}
              aria-label={`${text}: ${share}`}
            />{' '}
            <span>{share}</span>
          </li>
        );
      })}
    </ul>
  );
};

export default Distribution;
