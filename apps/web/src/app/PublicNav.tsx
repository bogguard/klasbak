import { Camera, Library, PackageSearch } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { useConfig } from '../lib/config';

const linkClass = (isActive: boolean) =>
  `-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-sm font-medium ${
    isActive ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
  }`;

/**
 * The public parts of the school's site, for parents and pupils: the catalogue (the home page)
 * and every module with a public page that the school switched on. A school with only the library
 * sees nothing extra. Not on the management pages, which have their own menu.
 */
export function PublicNav() {
  const { t } = useTranslation();
  const { modules } = useConfig();
  const { pathname } = useLocation();
  const list = useRef<HTMLUListElement>(null);

  // On a phone the last tabs fall off screen: bring the current one into view, without moving
  // the page itself.
  useEffect(() => {
    const row = list.current;
    const active = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !active) return;
    if (active.offsetLeft + active.offsetWidth > row.clientWidth + row.scrollLeft) {
      row.scrollLeft = active.offsetLeft + active.offsetWidth - row.clientWidth;
    }
  }, [pathname]);

  const links = [
    { to: '/', key: 'catalog', icon: Library, on: true },
    { to: '/verloren', key: 'lostFound', icon: PackageSearch, on: modules.lostFound },
    { to: '/fotos', key: 'photos', icon: Camera, on: modules.photos },
  ].filter((link) => link.on);
  if (links.length < 2 || /^\/(manage|login)(\/|$)/.test(pathname)) return null;

  return (
    <nav aria-label={t('app.publicNav.label')} className="border-t border-line">
      <ul ref={list} className="relative mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4">
        {links.map(({ to, key, icon: Icon }) => (
          <li key={key}>
            <NavLink
              to={to}
              // The catalogue also owns its title pages.
              className={({ isActive }) =>
                linkClass(isActive || (key === 'catalog' && pathname.startsWith('/titles/')))
              }
              end={to === '/'}
            >
              <Icon className="size-4" aria-hidden="true" />
              {t(`app.publicNav.${key}`)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
