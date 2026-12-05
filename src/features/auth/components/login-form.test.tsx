import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginForm } from './login-form';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  signIn: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }) }));
vi.mock('../auth-repository', () => ({
  authRepository: { configurationError: null, signIn: mocks.signIn },
  usernameToAuthEmail: (username: string) => /^[a-z0-9][a-z0-9._-]{2,31}$/.test(username.trim().toLowerCase()) ? `${username.trim().toLowerCase()}@ss-lotus.local` : null,
}));

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signIn.mockResolvedValue(true);
  });

  it('submits the internal auth alias through the auth repository', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByRole('textbox', { name: 'Tài khoản' }), 'Admin');
    await user.type(screen.getByLabelText('Mật khẩu'), 'test-password');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await waitFor(() => expect(mocks.signIn).toHaveBeenCalledWith({
      email: 'admin@ss-lotus.local',
      password: 'test-password',
    }));
    expect(mocks.replace).toHaveBeenCalledWith('/households');
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('submits when Enter is pressed in the password field', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByRole('textbox', { name: 'Tài khoản' }), 'admin');
    await user.type(screen.getByLabelText('Mật khẩu'), 'test-password{Enter}');

    await waitFor(() => expect(mocks.signIn).toHaveBeenCalledOnce());
  });

  it('rejects an invalid username before it calls the auth repository', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByRole('textbox', { name: 'Tài khoản' }), 'a@b');
    await user.type(screen.getByLabelText('Mật khẩu'), 'test-password');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Tài khoản phải có từ 3 đến 32 ký tự');
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it('locks the form while signing in and keeps the busy state through the redirect', async () => {
    let resolveSignIn: (value: boolean) => void = () => undefined;
    mocks.signIn.mockReturnValue(new Promise<boolean>((resolve) => { resolveSignIn = resolve; }));
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByRole('textbox', { name: 'Tài khoản' }), 'admin');
    await user.type(screen.getByLabelText('Mật khẩu'), 'test-password');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    const busyButton = await screen.findByRole('button', { name: 'Đang đăng nhập…' });
    expect(busyButton).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Tài khoản' })).toBeDisabled();
    expect(screen.getByLabelText('Mật khẩu')).toBeDisabled();
    fireEvent.submit(busyButton.closest('form') as HTMLFormElement);
    expect(mocks.signIn).toHaveBeenCalledOnce();

    resolveSignIn(true);
    const redirecting = await screen.findByRole('button', { name: 'Đang vào trang quản trị…' });
    expect(redirecting).toBeDisabled();
    expect(mocks.replace).toHaveBeenCalledWith('/households');
  });

  it('shows the error, keeps the username and refocuses a cleared password after a failed sign-in', async () => {
    mocks.signIn.mockResolvedValue(false);
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByRole('textbox', { name: 'Tài khoản' }), 'admin');
    await user.type(screen.getByLabelText('Mật khẩu'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Không thể đăng nhập');
    expect(screen.getByRole('textbox', { name: 'Tài khoản' })).toHaveValue('admin');
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');
    await waitFor(() => expect(screen.getByLabelText('Mật khẩu')).toHaveFocus());
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'password');
  });

  it('warns when Caps Lock is on in the password field', () => {
    render(<LoginForm />);
    const password = screen.getByLabelText('Mật khẩu');

    fireEvent.keyUp(password, { key: 'A', modifierCapsLock: true });
    expect(screen.getByText('Caps Lock đang bật')).toBeInTheDocument();

    fireEvent.keyUp(password, { key: 'a', modifierCapsLock: false });
    expect(screen.queryByText('Caps Lock đang bật')).not.toBeInTheDocument();
  });

  it('renders the submit button disabled before hydration so an early Enter cannot reload the page', () => {
    const html = renderToString(<LoginForm />);
    const submit = /<button[^>]*type="submit"[^>]*>/.exec(html)?.[0] ?? '';

    expect(submit).toContain('disabled');
  });
});
