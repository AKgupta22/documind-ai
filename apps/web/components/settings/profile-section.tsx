'use client';

import { Camera, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { FormField } from '@/components/auth/form-field';
import { StatusMessage } from '@/components/shared/status-message';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { validateEmail } from '@/lib/auth/validation';
import { initialsFromName } from '@/lib/format';
import {
  PROFILE_PICTURE_ACCEPT,
  uploadProfilePicture,
  validateProfilePicture,
} from '@/services/profile.service';

export function ProfileSection() {
  const { user, updateUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [avatarPending, setAvatarPending] = useState(false);
  const [avatarError, setAvatarError] = useState<string | undefined>();
  const [avatarSaved, setAvatarSaved] = useState(false);

  useEffect(() => {
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
  }, [user?.name, user?.email]);

  const avatarUser = {
    id: user?.id ?? 'user-local',
    name: name || user?.name || 'DocuMind user',
    email: user?.email ?? '',
    initials: initialsFromName(name || user?.name || 'DocuMind user'),
    ...(user?.profilePictureUrl
      ? { profilePictureUrl: user.profilePictureUrl }
      : {}),
  };

  async function handleAvatarChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    setAvatarError(undefined);
    setAvatarSaved(false);

    const validation = validateProfilePicture(file);

    if (!validation.ok) {
      setAvatarError(validation.error);
      return;
    }

    setAvatarPending(true);
    const result = await uploadProfilePicture(file);
    setAvatarPending(false);

    if (!result.ok) {
      setAvatarError(result.error);
      return;
    }

    updateUser(result.user);
    setAvatarSaved(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextNameError = name.trim() ? undefined : 'Name is required.';
    const nextEmailError = validateEmail(email);
    setNameError(nextNameError);
    setEmailError(nextEmailError);
    setSaved(false);

    if (nextNameError || nextEmailError) {
      return;
    }

    setPending(true);
    // TODO: REMOVE MOCK — Replace simulated profile save with backend integration.
    await new Promise((resolve) => window.setTimeout(resolve, 400));
    updateUser({
      id: user?.id ?? 'user-local',
      name: name.trim(),
      email: email.trim().toLowerCase(),
      initials: initialsFromName(name.trim()),
      ...(user?.profilePictureUrl
        ? { profilePictureUrl: user.profilePictureUrl }
        : {}),
    });
    setPending(false);
    setSaved(true);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={avatarPending}
          aria-label="Upload profile picture"
          className="group relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed"
        >
          <UserAvatar user={avatarUser} size="lg" />
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            {avatarPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Camera className="size-4" aria-hidden="true" />
            )}
          </span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={PROFILE_PICTURE_ACCEPT}
          className="sr-only"
          onChange={handleAvatarChange}
        />
        <div>
          <p className="text-sm font-medium">{name || 'DocuMind user'}</p>
          <p className="text-xs text-foreground-muted">
            Click your avatar to upload a JPG, PNG, or WebP up to 5 MB.
          </p>
        </div>
      </div>

      {avatarError ? (
        <StatusMessage tone="error">{avatarError}</StatusMessage>
      ) : null}

      {avatarSaved ? (
        <StatusMessage tone="success">Profile picture updated.</StatusMessage>
      ) : null}

      <form noValidate onSubmit={handleSubmit} className="flex max-w-md flex-col gap-4">
        <FormField id="profile-name" label="Name" required error={nameError}>
          <Input
            id="profile-name"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? 'profile-name-error' : undefined}
          />
        </FormField>

        <FormField id="profile-email" label="Email" required error={emailError}>
          <Input
            id="profile-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? 'profile-email-error' : undefined}
          />
        </FormField>

        {saved ? (
          <StatusMessage tone="success">
            Profile changes were saved to this prototype session only.
          </StatusMessage>
        ) : null}

        <Button type="submit" disabled={pending} className="self-start">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? 'Saving…' : 'Save profile'}
        </Button>
      </form>
    </div>
  );
}
