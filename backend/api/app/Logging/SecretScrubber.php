<?php

namespace App\Logging;

use App\Auth\EmailFingerprint;
use Illuminate\Database\QueryException;
use Monolog\LogRecord;
use Monolog\Processor\ProcessorInterface;
use Throwable;

/** FR-045: exceptions are flattened before they are formatted, so none of them reaches a record with what it quotes. */
final class SecretScrubber implements ProcessorInterface
{
    private const REDACTED = '[redactado]';

    private const SENSITIVE_KEYS = ['password', 'token', 'secret', 'authorization', 'cookie'];

    private const EMAIL_PATTERN = '/[\p{L}\p{N}._%+\-]+@[\p{L}\p{N}.\-]+\.\p{L}{2,}/u';

    private const LINK_FRAGMENT_PATTERN = '/(invitacion|restablecer|verificar)=[^\s"\']*/';

    public function __invoke(LogRecord $record): LogRecord
    {
        $context = $this->scrubArray($record->context);
        $extra = $this->scrubArray($record->extra);
        $message = $this->messageWithoutQueryValues($record->message, $record->context['exception'] ?? null);

        return $record->with(message: $this->scrubString($message), context: $context, extra: $extra);
    }

    /** The framework logs an exception with its message as the message of the record. */
    private function messageWithoutQueryValues(string $message, mixed $error): string
    {
        return $error instanceof QueryException ? str_replace($error->getMessage(), $this->messageOf($error), $message) : $message;
    }

    /** A QueryException quotes the values in its SQL and the driver's message can quote them too: keep neither. */
    private function messageOf(Throwable $error): string
    {
        return $error instanceof QueryException ? "SQLSTATE[{$error->getCode()}]: {$error->getSql()}" : $error->getMessage();
    }

    /**
     * @param  array<array-key, mixed>  $values
     * @return array<array-key, mixed>
     */
    private function scrubArray(array $values): array
    {
        $scrubbed = [];
        foreach ($values as $key => $value) {
            $scrubbed[$key] = $this->isSensitive($key) ? self::REDACTED : $this->scrubValue($value);
        }

        return $scrubbed;
    }

    private function scrubValue(mixed $value): mixed
    {
        return match (true) {
            is_string($value) => $this->scrubString($value),
            is_array($value) => $this->scrubArray($value),
            $value instanceof Throwable => $this->scrubArray($this->describe($value)),
            default => $value,
        };
    }

    private function isSensitive(int|string $key): bool
    {
        $name = strtolower((string) $key);
        foreach (self::SENSITIVE_KEYS as $sensitive) {
            if (str_contains($name, $sensitive)) {
                return true;
            }
        }

        return false;
    }

    private function scrubString(string $text): string
    {
        $sessionId = $this->currentSessionId();
        if ($sessionId !== '') {
            $text = str_replace($sessionId, self::REDACTED, $text);
        }
        $text = (string) preg_replace(self::LINK_FRAGMENT_PATTERN, '$1='.self::REDACTED, $text);

        return (string) preg_replace_callback(
            self::EMAIL_PATTERN,
            fn (array $match) => 'email:'.EmailFingerprint::of($match[0]),
            $text,
        );
    }

    private function currentSessionId(): string
    {
        $request = request();

        return $request->hasSession() ? $request->session()->getId() : '';
    }

    /** @return array{class: class-string<Throwable>, message: string, code: int|string, file: string} */
    private function describe(Throwable $error): array
    {
        return [
            'class' => $error::class,
            'message' => $this->messageOf($error),
            'code' => $error->getCode(),
            'file' => $error->getFile().':'.$error->getLine(),
        ];
    }
}
