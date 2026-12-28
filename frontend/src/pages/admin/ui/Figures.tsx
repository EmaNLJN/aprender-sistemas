export interface FigureItem {
  readonly label: string;
  readonly value: string;
  readonly source?: string;
}

interface FiguresProps {
  readonly title: string;
  readonly items: readonly FigureItem[];
}

const Figures = ({ title, items }: FiguresProps) => (
  <div className="usage-block">
    <h4>{title}</h4>
    <dl className="usage-figures">
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd>
            {item.value}
            {item.source === undefined ? null : <span className="usage-source">{item.source}</span>}
          </dd>
        </div>
      ))}
    </dl>
  </div>
);

export default Figures;
