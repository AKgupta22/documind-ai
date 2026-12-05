import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UserAvatar } from '@/components/shared/user-avatar';
import type { AuthUser } from '@/lib/auth/types';

const user: AuthUser = {
  id: 'user-1',
  name: 'Avery Morgan',
  email: 'avery@example.com',
  initials: 'AM',
};

describe('UserAvatar', () => {
  it('renders the uploaded profile picture', () => {
    const { container } = render(
      <UserAvatar
        user={{
          ...user,
          profilePictureUrl: 'https://signed.example/profile.png',
        }}
      />,
    );
    const image = container.querySelector('img');

    expect(image).not.toBeNull();
    expect(image?.getAttribute('src')).toBe(
      'https://signed.example/profile.png',
    );
  });

  it('falls back to the user initials', () => {
    render(<UserAvatar user={user} />);

    expect(screen.getByText('AM')).toBeInTheDocument();
  });

  it('renders a placeholder without a user', () => {
    render(<UserAvatar user={null} />);

    expect(screen.getByText('DM')).toBeInTheDocument();
  });
});
