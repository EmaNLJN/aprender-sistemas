interface FieldMessagesProps {
  readonly id?: string;
  readonly messages: readonly string[];
}

const FieldMessages = ({ id, messages }: FieldMessagesProps) =>
  messages.length === 0 ? null : (
    <ul id={id} className="form-errors">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );

export default FieldMessages;
