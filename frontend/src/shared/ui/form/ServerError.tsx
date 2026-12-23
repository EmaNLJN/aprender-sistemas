import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';

interface ServerErrorProps {
  readonly messages: readonly string[];
  readonly takeFocus: boolean;
  readonly children?: ReactNode;
}

const ServerError = ({ messages, takeFocus, children }: ServerErrorProps) => {
  const regionRef = useRef<HTMLDivElement>(null);
  const text = messages.join('\n');
  const focusRegion = useEffectEvent(() => {
    if (takeFocus) regionRef.current?.focus();
  });
  useEffect(() => {
    if (text !== '') focusRegion();
  }, [text]);
  if (messages.length === 0) return null;
  return (
    <div ref={regionRef} className="form-server-error" role="alert" tabIndex={-1}>
      {messages.map((message) => (
        <p key={message}>{message}</p>
      ))}
      {children}
    </div>
  );
};

export default ServerError;
