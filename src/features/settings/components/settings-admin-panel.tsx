'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@components/ui/button';
import { Skeleton } from '@components/ui/skeleton';
import { useDashboardAccess } from '@features/auth/components/dashboard-access-context';
import { AccountManagementPanel } from './account-management-panel';
import { PagodaManagementPanel } from './pagoda-management-panel';
import { listAccounts, listPagodas, type ManagedAccount, type ManagedPagoda } from '../settings-repository';

type Tab = 'accounts' | 'pagodas';
type Feedback = Readonly<{ message: string; tone: 'success' | 'error' }>;

/** Account and pagoda administration. Renders nothing for non-admins; the database enforces the same rule. */
export function SettingsAdminPanel() {
  const access = useDashboardAccess();
  if (!access?.isLibraryAdmin) return null;
  return <SettingsAdmin currentUserId={access.userId} />;
}

function SettingsAdmin({ currentUserId }: Readonly<{ currentUserId: string }>) {
  const [tab, setTab] = useState<Tab>('accounts');
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [pagodas, setPagodas] = useState<ManagedPagoda[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const reload = useCallback(async () => {
    try {
      const [nextAccounts, nextPagodas] = await Promise.all([listAccounts(), listPagodas()]);
      setAccounts(nextAccounts);
      setPagodas(nextPagodas);
      setLoadError('');
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Không thể tải dữ liệu quản trị.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const report = useCallback((message: string, tone: 'success' | 'error' = 'success') => setFeedback({ message, tone }), []);
  const tabs: ReadonlyArray<readonly [Tab, string]> = [['accounts', 'Tài khoản'], ['pagodas', 'Chùa']];

  return <div className="settings-admin">
    <div role="tablist" aria-label="Quản trị" className="settings-tabs">
      {tabs.map(([id, label]) => <button key={id} type="button" role="tab" id={`settings-tab-${id}`} aria-selected={tab === id} aria-controls={`settings-panel-${id}`} className="settings-tab" onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {feedback && <p role={feedback.tone === 'error' ? 'alert' : 'status'} className={feedback.tone === 'error' ? 'notice' : 'settings-success'}>{feedback.message}</p>}
    <div role="tabpanel" id={`settings-panel-${tab}`} aria-labelledby={`settings-tab-${tab}`}>
      {loading ? <div aria-busy="true"><Skeleton className="settings-skeleton" /></div>
        : loadError ? <div><p role="alert" className="notice">{loadError}</p><Button type="button" variant="secondary" onClick={() => { setLoading(true); void reload(); }}>Thử lại</Button></div>
        : tab === 'accounts' ? <AccountManagementPanel accounts={accounts} pagodas={pagodas} currentUserId={currentUserId} onChanged={reload} report={report} />
        : <PagodaManagementPanel pagodas={pagodas} onChanged={reload} report={report} />}
    </div>
  </div>;
}
