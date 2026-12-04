import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { searchHouseholds } from '../household-repository';
import { HouseholdWorkspace } from './household-workspace';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('../household-repository', async (importOriginal) => ({
  ...await importOriginal<typeof import('../household-repository')>(),
  searchHouseholds: vi.fn(),
}));

beforeEach(() => { vi.clearAllMocks(); });

describe('HouseholdWorkspace', () => {
  it('shows a breadcrumb while creating and returns to the search from it', async () => {
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);
    expect(screen.queryByRole('navigation', { name: 'Đường dẫn' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thêm hộ' }));
    expect(screen.getByText('Thêm hộ mới', { selector: '[aria-current="page"]' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Cầu An' }));

    expect(screen.getByRole('button', { name: 'Tìm kiếm' })).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Đường dẫn' })).not.toBeInTheDocument();
  });

  it('adds a member from the button on a family card, targeting that family', async () => {
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);
    await user.click(screen.getByRole('button', { name: 'Thêm hộ' }));
    expect(screen.queryByRole('button', { name: /Thêm thành viên/ })).not.toBeInTheDocument();

    for (const address of ['12 Lê Lợi', '5 Trần Phú']) {
      await user.click(screen.getAllByRole('button', { name: /Thêm gia đình/ })[0]);
      await user.type(within(screen.getByRole('dialog', { name: 'Thêm gia đình' })).getByLabelText('Địa chỉ gia đình mới'), address);
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận' }));
    }

    await user.click(screen.getByRole('button', { name: 'Thêm thành viên vào 12 LÊ LỢI' }));
    const first = within(screen.getByRole('dialog', { name: /^Thêm thành viên cho gia đình/ }));
    expect(screen.getByRole('dialog', { name: 'Thêm thành viên cho gia đình 12 LÊ LỢI' })).toBeVisible();
    expect(first.queryByLabelText('Gia đình nhận thành viên')).not.toBeInTheDocument();
    await user.type(first.getByLabelText('Họ và tên (dòng 1)'), 'Lê An');
    await user.click(first.getByRole('button', { name: 'Xác nhận' }));
    expect(within(screen.getByRole('article', { name: '12 LÊ LỢI' })).getByText('Lê An')).toBeVisible();
    expect(within(screen.getByRole('article', { name: '12 LÊ LỢI' })).getByText('Pháp danh: Chưa có')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Thêm thành viên vào 5 TRẦN PHÚ' }));
    const second = within(screen.getByRole('dialog', { name: /^Thêm thành viên cho gia đình/ }));
    expect(screen.getByRole('dialog', { name: 'Thêm thành viên cho gia đình 5 TRẦN PHÚ' })).toBeVisible();
    await user.type(second.getByLabelText('Họ và tên (dòng 1)'), 'Lê Bình');
    await user.type(second.getByLabelText('Pháp danh (dòng 1)'), 'Tịnh Tâm');
    await user.click(second.getByRole('button', { name: 'Xác nhận' }));
    expect(within(screen.getByRole('article', { name: '5 TRẦN PHÚ' })).getByText('Pháp danh: TỊNH TÂM')).toBeVisible();
  });

  it('adds several members at once from the member dialog', async () => {
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);
    await user.click(screen.getByRole('button', { name: 'Thêm hộ' }));
    await user.click(screen.getAllByRole('button', { name: /Thêm gia đình/ })[0]);
    await user.type(within(screen.getByRole('dialog', { name: 'Thêm gia đình' })).getByLabelText('Địa chỉ gia đình mới'), '12 Lê Lợi');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận' }));

    await user.click(screen.getByRole('button', { name: /^Thêm thành viên vào/ }));
    const dialog = within(screen.getByRole('dialog', { name: /^Thêm thành viên cho gia đình/ }));
    await user.type(dialog.getByLabelText('Họ và tên (dòng 1)'), 'Lê An{Enter}Tịnh Tâm{Enter}');
    expect(dialog.getAllByRole('textbox', { name: /^Họ và tên \(dòng/ })).toHaveLength(5);
    await user.type(dialog.getByLabelText('Họ và tên (dòng 2)'), 'Lê Bình');
    await user.type(dialog.getByLabelText('Họ và tên (dòng 3)'), 'Lê Cường');
    await user.click(dialog.getByRole('button', { name: 'Thêm 3 thành viên' }));

    const family = within(screen.getByRole('article'));
    expect(family.getByText('Lê An')).toBeVisible();
    expect(family.getByText('Lê Bình')).toBeVisible();
    expect(family.getByText('Lê Cường')).toBeVisible();
    expect(family.getByText('Pháp danh: TỊNH TÂM')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('starts with search and hides creation fields until requested', async () => {
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);

    expect(screen.getByRole('heading', { name: 'Cầu An' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Tìm kiếm' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /Thêm gia đình/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Không tìm thấy hộ phù hợp')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thêm hộ' }));
    expect(screen.getAllByRole('button', { name: /Thêm gia đình/ })[0]).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks for confirmation before discarding a household draft', async () => {
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);

    await user.click(screen.getByRole('button', { name: 'Thêm hộ' }));
    await user.click(screen.getAllByRole('button', { name: /Thêm gia đình/ })[0]);
    await user.type(within(screen.getByRole('dialog', { name: 'Thêm gia đình' })).getByLabelText('Địa chỉ gia đình mới'), '12 Lê Lợi');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận' }));
    await user.click(screen.getByRole('button', { name: 'Đóng và bỏ bản nháp' }));

    expect(screen.getByRole('alertdialog', { name: 'Bỏ bản nháp' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: /^Bỏ bản nháp$/ }));
    expect(screen.getByRole('button', { name: 'Thêm hộ' })).toBeVisible();
  });

  it('shows real search results and opens the selected household', async () => {
    vi.mocked(searchHouseholds).mockResolvedValue([{ id: 'household-7', businessNumber: 7, addresses: ['12 Lê Lợi'], familyCount: 2, memberCount: 5, headMember: { id: 'member-1', fullName: 'Nguyễn An', dharmaName: 'TÂM AN' } }]);
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);
    await user.type(screen.getByRole('textbox', { name: /Mã hộ/ }), 'Nguyễn');
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));

    expect(searchHouseholds).toHaveBeenCalledWith('Nguyễn');
    expect(await screen.findByText('Nguyễn An')).toBeVisible();
    expect(screen.getByText('2 gia đình · 5 thành viên')).toBeVisible();
    await user.click(screen.getByRole('button', { name: /Mở hộ 7/ }));
    expect(push).toHaveBeenCalledWith('/households/household-7');
  });

  it('clears the results when the search query is emptied', async () => {
    vi.mocked(searchHouseholds).mockResolvedValue([{ id: 'household-7', businessNumber: 7, addresses: ['12 Lê Lợi'], familyCount: 2, memberCount: 5, headMember: { id: 'member-1', fullName: 'Nguyễn An' } }]);
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);
    const query = screen.getByRole('textbox', { name: /Mã hộ/ });
    await user.type(query, 'Nguyễn');
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    expect(await screen.findByText('Nguyễn An')).toBeVisible();

    await user.clear(query);

    expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
    expect(screen.getByText('Tìm hồ sơ hộ gia đình')).toBeVisible();
  });

  it('searches while typing, once per pause, and keeps earlier results until newer ones arrive', async () => {
    const first = { id: 'household-7', businessNumber: 7, addresses: ['12 Lê Lợi'], familyCount: 1, memberCount: 2, headMember: { id: 'member-1', fullName: 'Nguyễn An' } };
    const second = { id: 'household-9', businessNumber: 9, addresses: ['5 Trần Phú'], familyCount: 1, memberCount: 3, headMember: { id: 'member-2', fullName: 'Nguyễn Bình' } };
    vi.mocked(searchHouseholds).mockResolvedValueOnce([first]).mockResolvedValueOnce([second]);
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);
    const query = screen.getByRole('textbox', { name: /Mã hộ/ });

    await user.type(query, 'Nguyễn');
    expect(searchHouseholds).not.toHaveBeenCalled();
    expect(await screen.findByText('Nguyễn An')).toBeVisible();
    expect(searchHouseholds).toHaveBeenCalledTimes(1);
    expect(searchHouseholds).toHaveBeenLastCalledWith('Nguyễn');

    await user.type(query, ' B');
    expect(screen.getByText('Nguyễn An')).toBeVisible();
    expect(await screen.findByText('Nguyễn Bình')).toBeVisible();
    expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
    expect(searchHouseholds).toHaveBeenCalledTimes(2);
    expect(searchHouseholds).toHaveBeenLastCalledWith('Nguyễn B');
  });

  it('does not search twice when the same text is submitted manually after the live search', async () => {
    vi.mocked(searchHouseholds).mockResolvedValue([]);
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);

    await user.type(screen.getByRole('textbox', { name: /Mã hộ/ }), 'An');
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    await screen.findByText('Không tìm thấy hộ phù hợp');
    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(searchHouseholds).toHaveBeenCalledTimes(1);
  });

  it('shows an empty result only after a completed search', async () => {
    vi.mocked(searchHouseholds).mockResolvedValue([]);
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);
    await user.type(screen.getByRole('textbox', { name: /Mã hộ/ }), 'không có');
    expect(screen.queryByText('Không tìm thấy hộ phù hợp')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    expect(await screen.findByText('Không tìm thấy hộ phù hợp')).toBeVisible();
  });

  it('shows loading and provider failures without reporting an empty result', async () => {
    let rejectSearch!: (error: Error) => void;
    vi.mocked(searchHouseholds).mockImplementation(() => new Promise((_resolve, reject) => { rejectSearch = reject; }));
    const user = userEvent.setup();
    render(<HouseholdWorkspace />);
    await user.type(screen.getByRole('textbox', { name: /Mã hộ/ }), 'An');
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    expect(screen.getByRole('button', { name: 'Đang tìm…' })).toBeDisabled();
    rejectSearch(new Error('Mất kết nối dữ liệu.'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Mất kết nối dữ liệu.');
    expect(screen.queryByText('Không tìm thấy hộ phù hợp')).not.toBeInTheDocument();
  });
});
