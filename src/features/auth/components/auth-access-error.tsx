'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@components/ui/button';
import { Card } from '@components/ui/card';
import { authRepository } from '../auth-repository';

export function AuthAccessError() {
  const router = useRouter();
  return <main className="auth-page"><Card className="auth-card"><h1>Không thể kiểm tra quyền truy cập</h1><p role="alert">Kết nối đang tạm thời không khả dụng. Vui lòng thử lại.</p><Button type="button" onClick={() => router.refresh()}>Thử lại</Button></Card></main>;
}

export function EmptyPagodaAccess() {
  return <main className="auth-page"><Card className="auth-card"><h1>Chưa có quyền truy cập</h1><p role="status">Tài khoản này chưa được cấp quyền vào chùa nào.</p></Card></main>;
}

/** Shown when an administrator locked the signed-in account; the only way forward is to sign out. */
export function AccountLocked() {
  const router = useRouter();
  async function signOut() {
    try { await authRepository.signOut(); } finally {
      router.replace('/login');
      router.refresh();
    }
  }
  return <main className="auth-page"><Card className="auth-card"><h1>Tài khoản đã bị khoá</h1><p role="alert">Tài khoản này đã bị quản trị viên khoá. Hãy liên hệ quản trị viên để được hỗ trợ.</p><Button type="button" onClick={() => void signOut()}>Đăng xuất</Button></Card></main>;
}
