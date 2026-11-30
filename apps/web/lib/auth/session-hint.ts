const SESSION_HINT_KEY = 'documind-has-session';

export function hasSessionHint(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSessionHint(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(SESSION_HINT_KEY, '1');
  } catch {
    return;
  }
}

export function clearSessionHint(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    return;
  }
}
