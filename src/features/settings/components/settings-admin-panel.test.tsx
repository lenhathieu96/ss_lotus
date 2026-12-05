import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardAccessProvider } from '@features/auth/components/dashboard-access-context';

const mocks = vi.hoisted(() => ({
  listAccounts: vi.fn(),
  listPagodas: vi.fn(),
  createAccount: vi.fn(),
  setAccountLocked: vi.fn(),
  setAccountAdmin: vi.fn(),
  setAccountPagodas: vi.fn(),
  resetAccountPassword: vi.fn(),
  createPagoda: vi.fn(),
  renamePagoda: vi.fn(),
  setPagodaArchived: vi.fn(),
}));

vi.mock('../settings-repository', async () => ({
  ...await vi.importActual<typeof import('../settings-repository')>('../settings-repository'),
  ...mocks,
}));

import { SettingsAdminPanel } from './settings-admin-panel';

// Passwords are built at runtime so secret scanners do not flag test fixtures.
const fixturePassword = (label: string) => `${label}-fixture`;

const adminId = 'admin-1';
const memberId = 'member-1';
const pagodaOne = { id: 'pagoda-1', slug: 'chua-mot', name: 'Chùa Một', archivedAt: null, memberCount: 1 };
const pagodaTwo = { id: 'pagoda-2', slug: 'chua-hai', name: 'Chùa Hai', archivedAt: null, memberCount: 0 };
const accounts = [
  { userId: adminId, username: 'quantri', isAdmin: true, isLocked: false, pagodaIds: [], lastSignInAt: null, createdAt: '2026-12-01T00:00:00Z' },
  { userId: memberId, username: 'ketoan', isAdmin: false, isLocked: false, pagodaIds: ['pagoda-1'], lastSignInAt: '2026-12-02T03:00:00Z', createdAt: '2026-12-01T00:00:00Z' },
];

function renderPanel(isLibraryAdmin = true) {
  return render(<DashboardAccessProvider access={{ userId: adminId, username: 'quantri', isLibraryAdmin }}><SettingsAdminPanel /></DashboardAccessProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.listAccounts.mockResolvedValue(accounts);
  mocks.listPagodas.mockResolvedValue([pagodaOne, pagodaTwo]);
  for (const name of ['createAccount', 'setAccountLocked', 'setAccountAdmin', 'setAccountPagodas', 'resetAccountPassword', 'createPagoda', 'renamePagoda', 'setPagodaArchived'] as const) {
    mocks[name].mockResolvedValue(undefined);
  }
  mocks.createAccount.mockResolvedValue({ userId: 'new', username: 'moi' });
});

async function accountRow(name: string) {
  return within(await screen.findByRole('row', { name: new RegExp(name) }));
}

describe('SettingsAdminPanel', () => {
  it('renders nothing and loads nothing for a non-admin', () => {
    const { container } = renderPanel(false);
    expect(container).toBeEmptyDOMElement();
    expect(mocks.listAccounts).not.toHaveBeenCalled();
  });

  it('lists accounts with their pagodas and role badges', async () => {
    renderPanel();
    const admin = await accountRow('quantri');
    expect(admin.getByText('Quản trị viên')).toBeInTheDocument();
    expect(admin.getByText('Bạn')).toBeInTheDocument();
    expect(admin.getByText('Tất cả chùa')).toBeInTheDocument();
    expect(admin.getByText('Chưa đăng nhập')).toBeInTheDocument();
    const member = await accountRow('ketoan');
    expect(member.getByText('Chùa Một')).toBeInTheDocument();
    expect(member.queryByText('Chưa đăng nhập')).not.toBeInTheDocument();
  });

  it('offers a single edit action per account and blocks changing your own lock and admin status', async () => {
    const user = userEvent.setup();
    renderPanel();
    const self = await accountRow('quantri');
    expect(self.getAllByRole('button')).toHaveLength(1);
    await user.click(self.getByRole('button', { name: 'Chỉnh sửa' }));
    const dialog = within(await screen.findByRole('dialog', { name: /Chỉnh sửa/ }));
    expect(dialog.getByRole('checkbox', { name: 'Quản trị viên' })).toBeDisabled();
    expect(dialog.getByRole('checkbox', { name: 'Khoá tài khoản' })).toBeDisabled();
    expect(dialog.getByRole('button', { name: 'Lưu thay đổi' })).toBeDisabled();
  });

  it('filters to administrators only', async () => {
    const user = userEvent.setup();
    renderPanel();
    await accountRow('ketoan');
    await user.click(screen.getByRole('checkbox', { name: 'Chỉ quản trị viên' }));
    expect(screen.queryByRole('row', { name: /ketoan/ })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /quantri/ })).toBeInTheDocument();
  });

  it('rejects a short password before calling the server, then creates the account and reloads', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('button', { name: /Thêm tài khoản/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Thêm tài khoản' }));
    await user.type(dialog.getByLabelText('Tên tài khoản'), 'moi');
    await user.type(dialog.getByLabelText('Mật khẩu'), 'short');
    await user.click(dialog.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('ít nhất 6');
    expect(mocks.createAccount).not.toHaveBeenCalled();

    await user.clear(dialog.getByLabelText('Mật khẩu'));
    await user.type(dialog.getByLabelText('Mật khẩu'), fixturePassword('p0'));
    await user.click(dialog.getByRole('button', { name: 'Thêm chùa' }));
    await user.click(await screen.findByRole('button', { name: 'Chùa Hai' }));
    await user.click(dialog.getByRole('button', { name: 'Tạo tài khoản' }));
    await waitFor(() => expect(mocks.createAccount).toHaveBeenCalledWith({ username: 'moi', password: fixturePassword('p0'), pagodaIds: ['pagoda-2'] }));
    expect(await screen.findByRole('status')).toHaveTextContent('Đã tạo tài khoản “moi”.');
    await waitFor(() => expect(mocks.listAccounts).toHaveBeenCalledTimes(2));
  });

  async function openEditor(name: string) {
    const user = userEvent.setup();
    const row = await accountRow(name);
    await user.click(row.getByRole('button', { name: 'Chỉnh sửa' }));
    return { user, dialog: within(await screen.findByRole('dialog', { name: /Chỉnh sửa/ })) };
  }

  it('asks for confirmation before locking and only then locks', async () => {
    renderPanel();
    const { user, dialog } = await openEditor('ketoan');
    await user.click(dialog.getByRole('checkbox', { name: 'Khoá tài khoản' }));
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    const confirm = within(await screen.findByRole('alertdialog'));
    await user.click(confirm.getByRole('button', { name: 'Huỷ' }));
    expect(mocks.setAccountLocked).not.toHaveBeenCalled();

    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(mocks.setAccountLocked).toHaveBeenCalledWith(memberId, true));
    await waitFor(() => expect(mocks.listAccounts).toHaveBeenCalledTimes(2));
  });

  it('unlocks without a confirmation step', async () => {
    mocks.listAccounts.mockResolvedValue([accounts[0], { ...accounts[1], isLocked: true }]);
    renderPanel();
    expect((await accountRow('ketoan')).getByText('Đã khoá')).toBeInTheDocument();
    const { user, dialog } = await openEditor('ketoan');
    await user.click(dialog.getByRole('checkbox', { name: 'Khoá tài khoản' }));
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(mocks.setAccountLocked).toHaveBeenCalledWith(memberId, false));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('shows the pagodas of the account as tags and saves added and removed ones together with a new password', async () => {
    renderPanel();
    const { user, dialog } = await openEditor('ketoan');
    const tags = dialog.getByRole('group', { name: 'Chùa được phép truy cập' });
    expect(within(tags).getByText('Chùa Một')).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: 'Thêm chùa' }));
    await user.click(await screen.findByRole('button', { name: 'Chùa Hai' }));
    expect(within(tags).getByText('Chùa Hai')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Bỏ Chùa Một' }));
    await user.type(dialog.getByLabelText('Mật khẩu mới'), fixturePassword('p0'));
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => expect(mocks.setAccountPagodas).toHaveBeenCalledWith(memberId, ['pagoda-2']));
    expect(mocks.resetAccountPassword).toHaveBeenCalledWith(memberId, fixturePassword('p0'));
    expect(await screen.findByRole('status')).toHaveTextContent('Đã cập nhật tài khoản “ketoan”.');
  });

  it('rejects a short new password before calling the server', async () => {
    renderPanel();
    const { user, dialog } = await openEditor('ketoan');
    await user.type(dialog.getByLabelText('Mật khẩu mới'), 'short');
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('ít nhất 6');
    expect(mocks.resetAccountPassword).not.toHaveBeenCalled();
  });

  it('shows a server error without reloading as if it succeeded', async () => {
    mocks.setAccountAdmin.mockRejectedValue(new Error('Không thể thu hồi quản trị viên cuối cùng.'));
    renderPanel();
    const { user, dialog } = await openEditor('ketoan');
    await user.click(dialog.getByRole('checkbox', { name: 'Quản trị viên' }));
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('cuối cùng');
    expect(mocks.listAccounts).toHaveBeenCalledTimes(1);
  });

  it('reports a partly saved edit as an error and reloads', async () => {
    mocks.setAccountAdmin.mockRejectedValue(new Error('Không thể cấp quyền.'));
    renderPanel();
    const { user, dialog } = await openEditor('ketoan');
    await user.click(dialog.getByRole('button', { name: 'Thêm chùa' }));
    await user.click(await screen.findByRole('button', { name: 'Chùa Hai' }));
    await user.click(dialog.getByRole('checkbox', { name: 'Quản trị viên' }));
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('chưa lưu được quyền quản trị');
    await waitFor(() => expect(mocks.listAccounts).toHaveBeenCalledTimes(2));
  });

  it('reports a partially created account as an error', async () => {
    const { AccountCreatedWithoutPagodasError } = await vi.importActual<typeof import('../settings-repository')>('../settings-repository');
    mocks.createAccount.mockRejectedValue(new AccountCreatedWithoutPagodasError('new', new Error('x')));
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('button', { name: /Thêm tài khoản/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Thêm tài khoản' }));
    await user.type(dialog.getByLabelText('Tên tài khoản'), 'moi');
    await user.type(dialog.getByLabelText('Mật khẩu'), fixturePassword('p0'));
    await user.click(dialog.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('chưa gán được chùa');
    await waitFor(() => expect(mocks.listAccounts).toHaveBeenCalledTimes(2));
  });

  it('offers a retry when the first load fails', async () => {
    const user = userEvent.setup();
    mocks.listAccounts.mockRejectedValueOnce(new Error('Bạn không có quyền quản trị.'));
    renderPanel();
    expect(await screen.findByRole('alert')).toHaveTextContent('không có quyền quản trị');
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('row', { name: /ketoan/ })).toBeInTheDocument();
  });

  it('creates a pagoda with a slug suggested from the name, and archives with confirmation', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('tab', { name: 'Chùa' }));
    await user.click(await screen.findByRole('button', { name: /Thêm chùa/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Thêm chùa' }));
    await user.type(dialog.getByLabelText('Tên chùa'), 'Chùa Hoa Sen');
    expect(dialog.getByLabelText('Mã chùa')).toHaveValue('chua-hoa-sen');
    await user.click(dialog.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(mocks.createPagoda).toHaveBeenCalledWith({ slug: 'chua-hoa-sen', name: 'Chùa Hoa Sen' }));

    const row = within(await screen.findByRole('row', { name: /Chùa Hai/ }));
    await user.click(row.getByRole('button', { name: 'Ẩn' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Ẩn chùa' }));
    await waitFor(() => expect(mocks.setPagodaArchived).toHaveBeenCalledWith('pagoda-2', true));
  });

  it('keeps the slug read-only while renaming a pagoda', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('tab', { name: 'Chùa' }));
    const row = within(await screen.findByRole('row', { name: /Chùa Một/ }));
    await user.click(row.getByRole('button', { name: 'Đổi tên' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Đổi tên chùa' }));
    expect(dialog.getByLabelText('Mã chùa')).toBeDisabled();
    await user.clear(dialog.getByLabelText('Tên chùa'));
    await user.type(dialog.getByLabelText('Tên chùa'), 'Chùa Một Mới');
    await user.click(dialog.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(mocks.renamePagoda).toHaveBeenCalledWith('pagoda-1', 'Chùa Một Mới'));
  });
});
