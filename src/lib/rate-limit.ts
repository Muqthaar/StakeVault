const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

type AttemptWindow = {
  attempts: number;
  expiresAt: number;
};

const attemptsByEmailAndIp = new Map<string, AttemptWindow>();

function keyFor(email: string, ip: string) {
  return `${email.trim().toLowerCase()}\u0000${ip}`;
}

function currentWindow(key: string, now: number) {
  const current = attemptsByEmailAndIp.get(key);
  if (current && current.expiresAt > now) return current;
  const fresh = { attempts: 0, expiresAt: now + WINDOW_MS };
  attemptsByEmailAndIp.set(key, fresh);
  return fresh;
}

export function loginLockoutSeconds(
  email: string,
  ip: string,
  now = Date.now(),
): number {
  const window = attemptsByEmailAndIp.get(keyFor(email, ip));
  if (!window || window.expiresAt <= now || window.attempts < MAX_FAILED_ATTEMPTS) {
    return 0;
  }
  return Math.ceil((window.expiresAt - now) / 1000);
}

export function recordFailedAttempt(
  email: string,
  ip: string,
  now = Date.now(),
): number {
  const key = keyFor(email, ip);
  const window = currentWindow(key, now);
  window.attempts += 1;
  return loginLockoutSeconds(email, ip, now);
}

export function clearFailedAttempts(email: string, ip: string) {
  attemptsByEmailAndIp.delete(keyFor(email, ip));
}

// This process-local map must be replaced with a shared store in production.