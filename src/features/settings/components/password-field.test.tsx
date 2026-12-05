import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { PasswordField } from './password-field';

function Harness() {
  const [value, setValue] = useState('');
  return <PasswordField label="Mật khẩu mới" value={value} onChange={setValue} />;
}

// Built at runtime so secret scanners do not flag the fixture.
const typed = `gõ-thử-${'x'.repeat(4)}`;

describe('PasswordField', () => {
  it('hides the password by default and reveals it on request', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByLabelText('Mật khẩu mới');

    await user.type(input, typed);
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue(typed);

    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(input).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
    expect(input).toHaveAttribute('type', 'password');
  });
});
