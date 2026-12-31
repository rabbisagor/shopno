import { useState } from 'react';
import { Link } from 'react-router-dom';
import { User } from 'lucide-react';
import type { AuthUser } from '../types';
import { getRoleLabel } from '../utils/bn';

interface UserProfileChipProps {
  user: AuthUser;
}

export function UserProfileChip({ user }: UserProfileChipProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <Link
      to="/profile"
      className="inline-flex items-center gap-2.5 py-1.5 pl-1.5 pr-3 rounded-lg hover:bg-neutral-100 transition-colors whitespace-nowrap shrink-0"
    >
      {user.avatar && !imgFailed ? (
        <img
          src={user.avatar}
          alt={user.name || user.username}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-8 h-8 rounded-full object-cover border border-neutral-200 shrink-0"
        />
      ) : (
        <span className="w-8 h-8 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-600 flex items-center justify-center shrink-0">
          <User className="w-4 h-4" />
        </span>
      )}
      <span className="text-sm font-medium text-neutral-900 whitespace-nowrap">
        {getRoleLabel(user.role)}
      </span>
    </Link>
  );
}
