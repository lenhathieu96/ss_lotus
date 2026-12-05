'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@components/ui/button';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';

/** Password input hidden by default; the eye button reveals it so an administrator can read it back. */
export function PasswordField({ label, value, onChange, disabled, placeholder, autoFocus, required = true }: Readonly<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  required?: boolean;
}>) {
  const [visible, setVisible] = useState(false);
  return <Label className="form-field">{label}
    <span className="password-control">
      <Input type={visible ? 'text' : 'password'} aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} autoComplete="new-password" spellCheck={false} autoFocus={autoFocus} disabled={disabled} placeholder={placeholder} required={required} />
      <Button type="button" variant="ghost" size="icon-sm" className="password-control-toggle" aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={visible} disabled={disabled} onClick={() => setVisible((current) => !current)}>
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </span>
  </Label>;
}
