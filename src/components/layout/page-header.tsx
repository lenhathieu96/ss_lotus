import type { ReactNode } from 'react';

type PageHeaderProps = Readonly<{
  title: string;
  /** Small text above the title, e.g. the section the page belongs to. */
  eyebrow?: string;
  /** Right-aligned primary and secondary actions. */
  actions?: ReactNode;
}>;

/** Shared page title row; every admin page starts with a visible h1. */
export function PageHeader({ title, eyebrow, actions }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <p className="page-header-eyebrow">{eyebrow}</p>}
        <h1 className="page-header-title">{title}</h1>
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}
