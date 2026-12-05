import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/settings-admin-panel', () => ({ SettingsAdminPanel: () => <div data-testid="admin-panel" /> }));

import SettingsPage from './settings-page';

describe('SettingsPage', () => {
  it('keeps the daily limit note and mounts the admin panel, which gates itself', () => {
    render(<SettingsPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Cài đặt' })).toBeInTheDocument();
    expect(screen.getByText(/150 hộ mỗi ngày/)).toBeInTheDocument();
    expect(screen.getByTestId('admin-panel')).toBeInTheDocument();
  });
});
