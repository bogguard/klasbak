import { CalendarClock, ClipboardCheck, House, Siren } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Alert } from '../../components/ui/Form';

const PARTS = [
  { key: 'before', icon: CalendarClock },
  { key: 'during', icon: Siren },
  { key: 'after', icon: ClipboardCheck },
  { key: 'shelter', icon: House },
] as const;

/** How to hold a drill, step by step, for a school that has no routine yet. */
export function GuidePage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t('safety.guide.heading')}</h1>
        <p className="max-w-prose text-muted">{t('safety.guide.intro')}</p>
      </div>
      <Alert tone="info">{t('safety.guide.disclaimer')}</Alert>
      {PARTS.map(({ key, icon: Icon }) => (
        <section
          key={key}
          aria-labelledby={`guide-${key}`}
          className="space-y-4 rounded-xl border border-line bg-surface p-5"
        >
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-accent-soft p-2.5 text-accent" aria-hidden="true">
              <Icon className="size-5" />
            </span>
            <h2 id={`guide-${key}`} className="text-xl font-semibold">
              {t(`safety.guide.${key}.heading`)}
            </h2>
          </div>
          <ol className="max-w-prose list-decimal space-y-2.5 pl-6 marker:font-semibold marker:text-accent">
            {(t(`safety.guide.${key}.steps`, { returnObjects: true }) as string[]).map((step) => (
              <li key={step} className="pl-1 leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="max-w-prose text-sm text-muted">
        {t('safety.guide.next')}{' '}
        <Link to="/manage/safety/prepare" className="font-medium text-accent underline">
          {t('safety.readiness.prepare')}
        </Link>
      </p>
    </div>
  );
}
