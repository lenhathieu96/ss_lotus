import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@data/network/supabase/browser-client', () => ({ supabase: { rpc } }));
vi.mock('@features/pagodas/pagoda-client', () => ({ activePagodaId: () => 'pagoda-1' }));

import { cancelMemorialRegistration, ceremonyPeriodLabels, createHouseholdWellbeingRegistration, createMemorialRegistration } from './prayer-repository';

describe('prayer repository', () => {
  beforeEach(() => rpc.mockReset());

  it('provides labels for every persisted ceremony period', () => {
    expect(ceremonyPeriodLabels).toEqual({ morning: 'Sáng', afternoon: 'Chiều', evening: 'Tối' });
  });

  it('sends the selected household members and ceremony slot to the wellbeing RPC', async () => {
    rpc.mockResolvedValue({ error: null });

    await createHouseholdWellbeingRegistration('household-1', ['member-1', 'member-2'], '2026-02-17', 'afternoon');

    expect(rpc).toHaveBeenCalledWith('create_household_wellbeing_registration', {
      p_pagoda_id: 'pagoda-1',
      p_household_id: 'household-1',
      p_member_ids: ['member-1', 'member-2'],
      p_ceremony_date: '2026-02-17',
      p_period: 'afternoon',
    });
  });

  it('rejects an empty wellbeing selection before it calls Supabase', async () => {
    await expect(createHouseholdWellbeingRegistration('household-1', [], '2026-02-17', 'morning')).rejects.toThrow('Chọn ít nhất một thành viên');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('maps provider capacity failures and keeps memorial registration payloads year-aware', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'slot is full' } });
    await expect(createHouseholdWellbeingRegistration('household-1', ['member-1'], '2026-02-17', 'morning')).rejects.toThrow('đủ số lượng');

    rpc.mockResolvedValueOnce({ error: null });
    await createMemorialRegistration('deceased-1', '2026-02-17');
    expect(rpc).toHaveBeenLastCalledWith('create_memorial_registration', {
      p_pagoda_id: 'pagoda-1',
      p_deceased_person_id: 'deceased-1',
      p_ceremony_date: '2026-02-17',
      p_period: 'evening',
    });
  });

  it('passes the offering details with the memorial registration', async () => {
    rpc.mockResolvedValue({ error: null });
    const offering = { relation: 'father' as const, name: 'Nguyễn Văn An', address: '12 Lê Lợi' };
    await createMemorialRegistration('deceased-1', '2026-02-17', offering);
    expect(rpc).toHaveBeenCalledWith('create_memorial_registration', expect.objectContaining({ p_offering: offering }));
  });

  it('cancels a memorial registration by person and date and explains the known failures', async () => {
    rpc.mockResolvedValueOnce({ error: null });
    await cancelMemorialRegistration('deceased-1', '2026-02-17');
    expect(rpc).toHaveBeenLastCalledWith('cancel_memorial_registration', {
      p_pagoda_id: 'pagoda-1',
      p_deceased_person_id: 'deceased-1',
      p_ceremony_date: '2026-02-17',
    });

    rpc.mockResolvedValueOnce({ error: { message: 'Registration not found' } });
    await expect(cancelMemorialRegistration('deceased-1', '2026-02-17')).rejects.toThrow('Không tìm thấy lịch');
    rpc.mockResolvedValueOnce({ error: { message: 'Past ceremonies cannot be cancelled' } });
    await expect(cancelMemorialRegistration('deceased-1', '2026-01-01')).rejects.toThrow('từ hôm nay');
  });
});
