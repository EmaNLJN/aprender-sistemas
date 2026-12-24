import type { ImportReport } from '../../../features/progress-sync';
import {
  CONFLICTS_HEADING,
  IMPORT_DONE,
  OMITTED_HEADING,
  REPLACED_HEADING,
  reasonText,
  writtenText,
} from './local-progress-texts';

interface ImportReportSummaryProps {
  readonly report: ImportReport;
}

const ImportReportSummary = ({ report }: ImportReportSummaryProps) => {
  const sections = [
    { heading: OMITTED_HEADING, entries: report.omitted },
    { heading: REPLACED_HEADING, entries: report.replaced },
    { heading: CONFLICTS_HEADING, entries: report.conflicts },
  ].filter((section) => section.entries.length > 0);
  return (
    <>
      <p>{IMPORT_DONE}</p>
      <p>{writtenText(report.written, sections.length > 0)}</p>
      {sections.map((section) => (
        <div key={section.heading}>
          <p>{section.heading}</p>
          <ul className="import-report-list">
            {section.entries.map((entry) => (
              <li key={`${entry.path} ${entry.reason}`}>
                <code>{entry.path}</code>: {reasonText(entry.reason)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
};

export default ImportReportSummary;
