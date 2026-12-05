import type { ReactNode } from 'react';

type PageHeaderProps = Readonly<{
  /** Accessible page title; visually hidden because the header bar already names the context. */
  title: string;
  /** Right-aligned primary and secondary actions. */
  actions?: ReactNode;
}>;

/** Shared page action row; every admin page keeps an `h1` for assistive technology. */
export function PageHeader({ title, actions }: PageHeaderProps) {
  return (
    <header className="page-header">
      <h1 className="sr-only">{title}</h1>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}
