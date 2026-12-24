export type ApiRunPhase =
  | { readonly kind: 'queued'; readonly position: number }
  | { readonly kind: 'running' }
  | { readonly kind: 'waiting-turn'; readonly retryInSeconds: number };

export interface ApiRunProgress {
  readonly phase: ApiRunPhase;
  readonly delayed: boolean;
}
