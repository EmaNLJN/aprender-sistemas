export const SYNC_FORMAT = 2;
export const MAX_BATCH_OPERATIONS = 200;
export const MAX_BATCH_BYTES = 1_572_864;
export const MAX_KEEPALIVE_BYTES = 61_440;
export const ENVELOPE_OVERHEAD_BYTES = 512;
export const REQUESTS_PER_MINUTE = 60;
// What another tab queued is sent from this one only as a backup, once that tab has been quiet for
// longer than it takes to send its own.
export const BACKUP_SEND_MS = 15_000;
// Notices from another tab this close together are looked at once.
export const NOTICE_BURST_MS = 100;
export const MINUTE_MS = 60_000;
export const CHANGE_DELAY_MS = 2_000;
export const CHANGE_MAX_DELAY_MS = 10_000;
export const RETRY_DELAYS_MS: readonly number[] = [5_000, 15_000, 30_000, 60_000];
// The longest a batch or a photo may travel: it is given up then, and dating what was typed
// meanwhile relies on it (queue.ts). Nginx's default fastcgi_read_timeout is the same, but it only
// counts the silence of PHP, not the upload.
export const REQUEST_TIMEOUT_MS = 60_000;
// An import uploads up to 24 MiB.
export const IMPORT_TIMEOUT_MS = 300_000;
export const PHOTO_WAIT_WITH_COPY_MS = 3_000;
export const PHOTO_WAIT_WITHOUT_COPY_MS = 10_000;
export const SPACE_LIFETIME_MS = 2_592_000_000;
export const CLOCK_SKEW_WARNING_MS = 120_000;
// How many more requests «Salir» makes for what keeps being typed after it was pressed.
export const SIGN_OUT_EXTRA_REQUESTS = 5;
