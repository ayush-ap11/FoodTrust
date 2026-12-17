export type SupabaseHealthState =
  | 'connected'
  | 'invalid_config'
  | 'invalid_credentials'
  | 'timeout'
  | 'offline_or_unreachable';

export interface SupabaseHealthReport {
  ok: boolean;
  state: SupabaseHealthState;
  statusCode: number | null;
  latencyMs: number | null;
  messages: string[];
  errorSummary: string | null;
}
