import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useCan } from '../../lib/auth';

/** To where this person works with a title: its management page, or the public one to look at. */
export function TitleLink({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: ReactNode;
}) {
  const manage = useCan('library', 'manage');
  return (
    <Link to={`${manage ? '/manage' : ''}/titles/${id}`} className={className}>
      {children}
    </Link>
  );
}
