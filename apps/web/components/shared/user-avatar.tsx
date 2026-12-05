import type { AuthUser } from '@/lib/auth/types';
import { cn } from '@/lib/utils';

type AvatarSize = 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-12 text-sm',
};

interface UserAvatarProps {
  user: AuthUser | null;
  size?: AvatarSize;
  className?: string;
}

export function UserAvatar({
  user,
  size = 'sm',
  className,
}: UserAvatarProps) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-subtle font-semibold text-primary',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {user?.profilePictureUrl ? (
        <img
          src={user.profilePictureUrl}
          alt=""
          className="size-full object-cover"
        />
      ) : (
        (user?.initials ?? 'DM')
      )}
    </span>
  );
}
