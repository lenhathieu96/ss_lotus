'use client';

import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowBigUp, ArrowRight, BookOpen, CircleAlert, Eye, EyeOff, LoaderCircle, Lock, User } from 'lucide-react';
import { LotusIcon, LotusSeal } from '@components/brand/lotus-seal';
import { Button } from '@components/ui/button';
import { Input } from '@components/ui/input';
import { usernameToAuthEmail } from '../auth-repository';
import { authRepository } from '../auth-repository';

type LoginStatus = 'idle' | 'submitting' | 'redirecting';
type FocusField = 'username' | 'password';

const submitLabels: Record<LoginStatus, string> = {
  idle: 'Đăng nhập',
  submitting: 'Đang đăng nhập…',
  redirecting: 'Đang vào trang quản trị…',
};

export function LoginForm({ returnTo = '/households' }: Readonly<{ returnTo?: string }>) {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(authRepository.configurationError);
  const [status, setStatus] = useState<LoginStatus>('idle');
  // Server-rendered markup keeps the submit button disabled until React has hydrated. A disabled
  // default button blocks implicit (Enter) submission, so an early Enter cannot reload the page.
  const [ready, setReady] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [focusField, setFocusField] = useState<FocusField | null>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const busy = status !== 'idle';

  useEffect(() => { setReady(true); }, []);

  // Inputs are disabled while busy, so move focus only once they are enabled again.
  useEffect(() => {
    if (!focusField || status !== 'idle') return;
    (focusField === 'username' ? usernameRef : passwordRef).current?.focus();
    setFocusField(null);
  }, [focusField, status]);

  function failSignIn(text: string, field: FocusField) {
    setMessage(text);
    setStatus('idle');
    setPassword('');
    setFocusField(field);
  }

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (busy || !ready) return;
    const email = usernameToAuthEmail(username);
    if (!email) {
      setMessage('Tài khoản phải có từ 3 đến 32 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.');
      setFocusField('username');
      return;
    }
    setMessage(null);
    setStatus('submitting');
    try {
      const signedIn = await authRepository.signIn({ email, password });
      if (!signedIn) {
        failSignIn('Không thể đăng nhập. Vui lòng kiểm tra tài khoản và mật khẩu.', 'password');
        return;
      }
      // Stay busy until the navigation finishes; the dashboard takes a moment to render.
      setStatus('redirecting');
      router.replace(returnTo);
      router.refresh();
    } catch {
      failSignIn('Không thể kết nối để đăng nhập. Vui lòng thử lại.', 'password');
    }
  }

  function trackCapsLock(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState('CapsLock'));
  }

  const describedBy = message ? 'login-error' : undefined;

  return <main className="login-page">
    <aside className="login-brand">
      <LotusIcon className="login-brand-watermark" />
      <div className="login-brand-mark">
        <LotusSeal className="login-seal" />
        <div>
          <p className="login-brand-name">SS Lotus</p>
          <p className="login-brand-tagline">Quản lý hộ gia đình, hương linh và đăng ký Cầu An, Cầu siêu theo lịch âm.</p>
        </div>
      </div>
      <Link className="login-brand-link" href="/thu-vien"><BookOpen aria-hidden="true" /> Xem Thư viện Phật học <ArrowRight aria-hidden="true" /></Link>
    </aside>
    <section className="login-panel">
      <div className="login-form-wrap">
        <header>
          <h1>Đăng nhập quản trị</h1>
          <p>Nhập tài khoản được cấp để vào trang quản lý chùa.</p>
        </header>
        <form onSubmit={signIn} aria-busy={busy}>
          <div className="login-field">
            <label htmlFor="login-username">Tài khoản</label>
            <div className="login-control">
              <User className="login-control-icon" aria-hidden="true" />
              <Input id="login-username" ref={usernameRef} type="text" autoComplete="username" placeholder="Nhập tên tài khoản" value={username} onChange={(event) => setUsername(event.target.value)} disabled={busy} aria-invalid={message ? true : undefined} aria-describedby={describedBy} autoFocus required />
            </div>
          </div>
          <div className="login-field">
            <label htmlFor="login-password">Mật khẩu</label>
            <div className="login-control">
              <Lock className="login-control-icon" aria-hidden="true" />
              <Input id="login-password" ref={passwordRef} type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Nhập mật khẩu" value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={trackCapsLock} onKeyUp={trackCapsLock} onBlur={() => setCapsLock(false)} disabled={busy} aria-invalid={message ? true : undefined} aria-describedby={describedBy} required />
              <Button type="button" className="login-control-toggle" variant="ghost" size="icon-sm" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showPassword} disabled={busy} onClick={() => setShowPassword((visible) => !visible)}>
                {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
          </div>
          {capsLock && <p className="login-hint"><ArrowBigUp aria-hidden="true" /> Caps Lock đang bật</p>}
          {message && <div className="login-alert" id="login-error" role="alert"><CircleAlert aria-hidden="true" /><span>{message}</span></div>}
          <Button type="submit" className="login-submit" disabled={!ready || busy || !!authRepository.configurationError}>
            {busy ? <LoaderCircle className="login-spinner" aria-hidden="true" /> : null}
            {submitLabels[status]}
            {busy ? null : <ArrowRight aria-hidden="true" />}
          </Button>
        </form>
      </div>
    </section>
  </main>;
}
