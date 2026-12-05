import { smallPhotoKey, type PublicFoundItem } from '@klasbak/shared';
import { useState } from 'react';
import { paletteFor } from '../catalog/TitleCover';

/**
 * The photo of a found item, square, or a coloured tile with its kind when there is none (or it
 * didn't load), so the grid never shows empty boxes. The same kind always gets the same colour.
 */
export function FoundItemPhoto({
  item,
  size = 'small',
  className = '',
}: {
  item: Pick<PublicFoundItem, 'kind' | 'photoKey'>;
  size?: 'small' | 'large';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const { photoKey } = item;
  if (photoKey && !failed) {
    return (
      <img
        src={`/${size === 'small' ? smallPhotoKey(photoKey) : photoKey}`}
        // The kind and description are right next to it, so the photo needs no text of its own.
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className={`aspect-square w-full rounded-lg bg-surface-sunken object-cover ${className}`}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={`flex aspect-square w-full items-center justify-center rounded-lg p-3 text-center font-display text-xl leading-tight [container-type:inline-size] ${paletteFor(item.kind)} ${className}`}
    >
      <span className="line-clamp-3 text-[14cqw] break-words">{item.kind}</span>
    </div>
  );
}
