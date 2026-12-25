import { Fragment } from 'react';
import { useStore } from 'zustand';
import { toastState } from './toast';

const ToastRegion = () => {
  const message = useStore(toastState, (state) => state.message);
  const visible = useStore(toastState, (state) => state.visible);
  const count = useStore(toastState, (state) => state.count);
  return (
    <div id="toast" role="status" aria-live="polite" className={visible ? 'visible' : undefined}>
      {/* A new node for every notice: React leaves an equal text alone, and it goes unannounced. */}
      {count > 0 && <Fragment key={count}>{message}</Fragment>}
    </div>
  );
};

export default ToastRegion;
