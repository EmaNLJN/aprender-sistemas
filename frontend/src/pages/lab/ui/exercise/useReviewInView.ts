import { useEffect, useRef, type RefObject } from 'react';

// The review is below the editor: when a run ends, it comes into view and the focus stays put.
const useReviewInView = (running: boolean): RefObject<HTMLDivElement | null> => {
  const reviewRef = useRef<HTMLDivElement>(null);
  const wasRunning = useRef(running);

  useEffect(() => {
    if (wasRunning.current && !running) reviewRef.current?.scrollIntoView({ block: 'nearest' });
    wasRunning.current = running;
  }, [running]);

  return reviewRef;
};

export default useReviewInView;
