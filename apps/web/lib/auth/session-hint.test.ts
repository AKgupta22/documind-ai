import { afterEach, describe, expect, it } from 'vitest';
import {
  clearSessionHint,
  hasSessionHint,
  setSessionHint,
} from '@/lib/auth/session-hint';

describe('session hint', () => {
  afterEach(() => {
    clearSessionHint();
  });

  it('reports no session before a hint is set', () => {
    expect(hasSessionHint()).toBe(false);
  });

  it('sets and clears the hint', () => {
    setSessionHint();
    expect(hasSessionHint()).toBe(true);

    clearSessionHint();
    expect(hasSessionHint()).toBe(false);
  });
});
