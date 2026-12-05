import { Camera, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { prepareFoundItemPhoto, UnsupportedImageError } from '../../lib/image';

export type PreparedPhoto = { image: string; small: string };

const action =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium hover:bg-surface-sunken';

/**
 * Taking the photo is the first thing on a phone: the file picker offers the camera. The photo is
 * scaled and re-saved in the browser, which also drops its location and other metadata.
 */
export function PhotoPicker({
  photo,
  onChange,
  current,
  busy = false,
}: {
  /** A photo chosen but not stored yet. */
  photo?: PreparedPhoto;
  onChange: (photo: PreparedPhoto | undefined) => void;
  /** What is shown while nothing new was chosen (the stored photo or a placeholder). */
  current?: React.ReactNode;
  busy?: boolean;
}) {
  const { t } = useTranslation();
  const inputId = useId();
  const [preparing, setPreparing] = useState(false);
  const [problem, setProblem] = useState<string>();
  const working = busy || preparing;

  async function choose(file: File | undefined) {
    if (!file) return;
    setProblem(undefined);
    setPreparing(true);
    try {
      onChange(await prepareFoundItemPhoto(file));
    } catch (error) {
      setProblem(
        error instanceof UnsupportedImageError ? t('cover.unsupported') : t('errors.UNKNOWN'),
      );
    } finally {
      setPreparing(false);
    }
  }

  return (
    <div className="space-y-2">
      {photo ? (
        <img
          src={`data:image/jpeg;base64,${photo.image}`}
          alt={t('lostFound.photo.preview')}
          className="aspect-square w-full max-w-xs rounded-xl object-cover"
        />
      ) : current ? (
        <div className={`w-full max-w-xs ${working ? 'animate-pulse' : ''}`}>{current}</div>
      ) : (
        <label
          htmlFor={inputId}
          className={`flex aspect-[4/3] w-full max-w-xs cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-surface text-muted hover:bg-surface-sunken ${working ? 'animate-pulse' : ''}`}
        >
          <Camera className="size-8 text-accent" aria-hidden="true" />
          <span className="font-medium text-ink">
            {preparing ? t('lostFound.photo.preparing') : t('lostFound.photo.take')}
          </span>
          <span className="px-4 text-center text-sm">{t('lostFound.photo.hint')}</span>
        </label>
      )}
      <input
        id={inputId}
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={working}
        onChange={(e) => {
          void choose(e.target.files?.[0]);
          e.target.value = ''; // so choosing the same file again still triggers a change
        }}
      />
      {(photo || current) && (
        <div className="flex max-w-xs flex-wrap gap-2">
          <label
            htmlFor={inputId}
            className={`${action} flex-1 ${working ? 'pointer-events-none opacity-60' : ''}`}
          >
            <Camera className="size-4" aria-hidden="true" />
            {preparing ? t('lostFound.photo.preparing') : t('lostFound.photo.replace')}
          </label>
          {photo && (
            <button
              type="button"
              className={`${action} text-danger`}
              onClick={() => onChange(undefined)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {t('lostFound.photo.discard')}
            </button>
          )}
        </div>
      )}
      {problem && (
        <p role="alert" className="text-sm text-danger">
          {problem}
        </p>
      )}
    </div>
  );
}
