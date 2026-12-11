import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { AVATAR_OPTIONS, COMPANION_IMAGE } from '../data/demoData';

interface AvatarImageProps {
  avatarId?: string;
  src?: string;
  alt: string;
  sizeClass?: string;
  className?: string;
}

export const AvatarImage: React.FC<AvatarImageProps> = ({
  avatarId,
  src,
  alt,
  sizeClass = 'w-14 h-14',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const avatar = AVATAR_OPTIONS.find((a) => a.id === avatarId);
  const resolvedSrc = src || avatar?.imageUrl || COMPANION_IMAGE;
  const fallbackBg = avatar?.fallbackBg || 'from-sky-100 to-amber-100';

  if (failed || !resolvedSrc) {
    return (
      <div
        className={`${sizeClass} rounded-2xl bg-gradient-to-br ${fallbackBg} flex items-center justify-center text-sky-700 shrink-0 ${className}`}
        aria-label={alt}
      >
        <Star className="w-1/2 h-1/2 fill-amber-400 text-amber-500" />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} rounded-2xl object-cover bg-sky-50 shrink-0 ${className}`}
    />
  );
};
