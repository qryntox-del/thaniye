// Presentation hint only. Firestore security rules remain the source of truth.
export const SUPPORT_COOLDOWN_MS = 10_000;

export function guardCooldownUntil(lastRequestAtMs: number, nowMs = Date.now()): number {
  if (!Number.isFinite(lastRequestAtMs) || lastRequestAtMs <= 0 || !Number.isFinite(nowMs)) return 0;
  const until = lastRequestAtMs + SUPPORT_COOLDOWN_MS;
  return until > nowMs ? Math.min(until, nowMs + SUPPORT_COOLDOWN_MS) : 0;
}

export function cooldownSeconds(until: number, nowMs = Date.now()): number {
  if (!Number.isFinite(until) || !Number.isFinite(nowMs)) return 0;
  return Math.max(0, Math.min(SUPPORT_COOLDOWN_MS / 1000, Math.ceil((until - nowMs) / 1000)));
}

export class SupportRequestCooldownError extends Error {
  constructor(readonly until: number) {
    super('Support request cooldown');
    this.name = 'SupportRequestCooldownError';
  }
}
