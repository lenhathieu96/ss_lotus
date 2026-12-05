import { Fragment } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

export type BreadcrumbItem = Readonly<{
  label: string;
  /** Navigates with a route link. */
  href?: string;
  /** Runs an in-page action instead of navigating. */
  onSelect?: () => void;
}>;

/** Path to the current page; the last item is the current page and is not interactive. */
export function Breadcrumb({ items }: Readonly<{ items: BreadcrumbItem[] }>) {
  return (
    <nav className="breadcrumb" aria-label="Đường dẫn">
      <ol>
        {items.map((item, index) => {
          const current = index === items.length - 1;
          return (
            <Fragment key={`${item.label}-${index}`}>
              {index > 0 && <li className="breadcrumb-separator" aria-hidden="true"><ChevronRight /></li>}
              <li>
                {current
                  ? <span aria-current="page">{item.label}</span>
                  : item.href
                    ? <Link href={item.href}>{item.label}</Link>
                    : <button type="button" onClick={item.onSelect}>{item.label}</button>}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
