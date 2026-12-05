import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  user: {
    id: 'user-1',
    name: 'Avery Morgan',
    email: 'avery@example.com',
    initials: 'AM',
  },
  updateUser: vi.fn(),
}));

vi.mock('@/components/auth/auth-provider', () => ({
  useAuth: () => authState,
}));

const profileService = vi.hoisted(() => ({
  validateProfilePicture: vi.fn(),
  uploadProfilePicture: vi.fn(),
}));

vi.mock('@/services/profile.service', () => ({
  PROFILE_PICTURE_ACCEPT: 'image/jpeg,image/png,image/webp',
  validateProfilePicture: profileService.validateProfilePicture,
  uploadProfilePicture: profileService.uploadProfilePicture,
}));

import { ProfileSection } from '@/components/settings/profile-section';

function selectFile(container: HTMLElement, file: File): void {
  const input = container.querySelector('input[type="file"]');

  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected a file input');
  }

  fireEvent.change(input, { target: { files: [file] } });
}

describe('ProfileSection', () => {
  beforeEach(() => {
    profileService.validateProfilePicture.mockReturnValue({ ok: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a validation error and skips the upload', async () => {
    profileService.validateProfilePicture.mockReturnValue({
      ok: false,
      error: 'Image must be 5 MB or smaller.',
    });
    const { container } = render(<ProfileSection />);

    selectFile(
      container,
      new File(['image'], 'large.png', { type: 'image/png' }),
    );

    expect(
      await screen.findByText('Image must be 5 MB or smaller.'),
    ).toBeInTheDocument();
    expect(profileService.uploadProfilePicture).not.toHaveBeenCalled();
  });

  it('uploads the picture and updates the session user', async () => {
    const updatedUser = {
      ...authState.user,
      profilePictureUrl: 'https://signed.example/profile.png',
    };
    profileService.uploadProfilePicture.mockResolvedValue({
      ok: true,
      user: updatedUser,
    });
    const { container } = render(<ProfileSection />);

    selectFile(
      container,
      new File(['image'], 'avatar.png', { type: 'image/png' }),
    );

    await waitFor(() => {
      expect(authState.updateUser).toHaveBeenCalledWith(updatedUser);
    });
    expect(
      await screen.findByText('Profile picture updated.'),
    ).toBeInTheDocument();
  });

  it('shows an upload error from the service', async () => {
    profileService.uploadProfilePicture.mockResolvedValue({
      ok: false,
      error: 'Could not upload the image. Please try again.',
    });
    const { container } = render(<ProfileSection />);

    selectFile(
      container,
      new File(['image'], 'avatar.png', { type: 'image/png' }),
    );

    expect(
      await screen.findByText(
        'Could not upload the image. Please try again.',
      ),
    ).toBeInTheDocument();
    expect(authState.updateUser).not.toHaveBeenCalled();
  });
});
