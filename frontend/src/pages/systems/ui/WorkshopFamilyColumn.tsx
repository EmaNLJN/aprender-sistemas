import type { ReactNode } from 'react';
import { FAMILY_LABELS } from '../model/catalog-filter';
import type { WorkshopCategory } from '../model/types';

interface WorkshopFamilyColumnProps {
  family: WorkshopCategory;
  children: ReactNode;
}

const WorkshopFamilyColumn = ({ family, children }: WorkshopFamilyColumnProps) => (
  <section className="sys-family" data-family={family} aria-labelledby={`sys-family-${family}`}>
    <h3 id={`sys-family-${family}`}>{FAMILY_LABELS[family]}</h3>
    {children}
  </section>
);

export default WorkshopFamilyColumn;
