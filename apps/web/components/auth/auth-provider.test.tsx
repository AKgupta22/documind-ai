import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '@/components/auth/auth-provider';
import {
  clearSessionHint,
  hasSessionHint,
  setSessionHint,
} from '@/lib/auth/session-hint';

const authServiceMocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('@/services/auth.service', () => authServiceMocks);

function Consumer() {
  const { user, isReady, signOut } = useAuth();

  return (
    <div>
      <span data-testid="ready">{String(isReady)}</span>
      <span data-testid="user">{user?.name ?? 'none'}</span>
      <button type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </div>
  );
}

function renderProvider() {
  return render(
    <AuthProvider>
      <Consumer />
    </AuthProvider>,
  );
}

describe('AuthProvider', () => {
  beforeEach(() => {
    setSessionHint();
    authServiceMocks.getCurrentUser.mockReset();
    authServiceMocks.logout.mockReset();
  });

  afterEach(() => {
    clearSessionHint();
    vi.restoreAllMocks();
  });

  it('skips hydration when there is no session hint', async () => {
    clearSessionHint();

    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId('ready')).toHaveTextContent('true');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(authServiceMocks.getCurrentUser).not.toHaveBeenCalled();
  });

  it('hydrates the session user from the API', async () => {
    authServiceMocks.getCurrentUser.mockResolvedValue({
      id: 'user-1',
      name: 'Avery Morgan',
      email: 'avery@example.com',
      initials: 'AM',
    });

    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('Avery Morgan');
    });
    expect(screen.getByTestId('ready')).toHaveTextContent('true');
  });

  it('clears the session hint when the API reports no session', async () => {
    authServiceMocks.getCurrentUser.mockResolvedValue(null);

    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId('ready')).toHaveTextContent('true');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(hasSessionHint()).toBe(false);
  });

  it('clears the user after a successful logout', async () => {
    authServiceMocks.getCurrentUser.mockResolvedValue({
      id: 'user-1',
      name: 'Avery Morgan',
      email: 'avery@example.com',
      initials: 'AM',
    });
    authServiceMocks.logout.mockResolvedValue(undefined);

    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('Avery Morgan');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('none');
    });
    expect(authServiceMocks.logout).toHaveBeenCalledOnce();
    expect(hasSessionHint()).toBe(false);
  });
});
