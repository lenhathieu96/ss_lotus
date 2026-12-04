import { describe, expect, it } from 'vitest';
import { toDisplayName } from './utils';

describe('toDisplayName', () => {
  it('title-cases upper-case Vietnamese names and keeps diacritics', () => {
    expect(toDisplayName('NGUYỄN VĂN AN')).toBe('Nguyễn Văn An');
    expect(toDisplayName('ĐỖ THỊ ĐÀO')).toBe('Đỗ Thị Đào');
  });

  it('normalizes mixed case and repeated whitespace', () => {
    expect(toDisplayName('  hồ   thị tất ')).toBe('Hồ Thị Tất');
    expect(toDisplayName('Lê VĂN hùng')).toBe('Lê Văn Hùng');
  });

  it('returns an empty string for missing input', () => {
    expect(toDisplayName('')).toBe('');
    expect(toDisplayName(undefined)).toBe('');
    expect(toDisplayName(null)).toBe('');
  });
});
