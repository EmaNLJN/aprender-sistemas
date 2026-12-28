import type { ReactNode } from 'react';
import { RETIRED_MARK } from '../model/usage-labels';

export function named(title: string, id: string, retired = false): ReactNode {
  return (
    <>
      {title}
      {title === id ? null : (
        <>
          {' '}
          <span className="usage-id">({id})</span>
        </>
      )}
      {retired ? (
        <>
          {' '}
          <span className="admin-mark">{RETIRED_MARK}</span>
        </>
      ) : null}
    </>
  );
}
