import { describe, expect, it } from 'bun:test';
import { getTierComparison } from '../src/lib/perk-tiers.js';

describe('Perk tier presentation', () => {
  it('keeps shared mechanics once and displays one variable horizontally by tier', () => {
    const result = getTierComparison([
      { maxTokens: 6, startAura: '7 giây' },
      { maxTokens: 7, startAura: '7 giây' },
      { maxTokens: 8, startAura: '7 giây' },
    ]);

    expect(result.kind).toBe('structured');
    expect(result.shared).toEqual([{ key: 'startAura', label: 'Thời lượng Aura đầu trận', values: ['7 giây', '7 giây', '7 giây'] }]);
    expect(result.rows).toEqual([{ key: 'maxTokens', label: 'Số Token tối đa', values: [6, 7, 8] }]);
  });

  it('keeps multiple structured attributes in parallel tier columns', () => {
    const result = getTierComparison([
      { haste: '3%', hasteCap: '9%' },
      { haste: '4%', hasteCap: '12%' },
      { haste: '5%', hasteCap: '15%' },
    ]);

    expect(result.rows.map((row) => row.values)).toEqual([['3%', '4%', '5%'], ['9%', '12%', '15%']]);
  });

  it('shows narrative descriptions as complete tier prose without parsing', () => {
    const result = getTierComparison([
      { effect: 'Khi sửa máy trong vùng ảnh hưởng, Survivor nhận hiệu ứng này.' },
      { effect: 'Cùng điều kiện, thời lượng tăng lên theo Tier.' },
      { effect: 'Cùng điều kiện, thời lượng đạt mức cao nhất.' },
    ]);

    expect(result.kind).toBe('descriptions');
    expect(result.tiers[0]).toEqual({ label: 'Tier I', lines: [{ key: 'effect', label: 'Hiệu ứng', text: 'Khi sửa máy trong vùng ảnh hưởng, Survivor nhận hiệu ứng này.' }] });
    expect(result.tiers[2].lines[0].text).toContain('thời lượng đạt mức cao nhất');
  });

  it('renders identical free-text effects once before tier-specific prose', () => {
    const result = getTierComparison([
      { effect: 'Làm chậm Generator khi điều kiện xảy ra.', duration: '8 giây' },
      { effect: 'Làm chậm Generator khi điều kiện xảy ra.', duration: '10 giây' },
      { effect: 'Làm chậm Generator khi điều kiện xảy ra.', duration: '12 giây' },
    ]);

    expect(result.shared).toEqual([{ key: 'effect', label: 'Hiệu ứng', text: 'Làm chậm Generator khi điều kiện xảy ra.' }]);
    expect(result.tiers.map((tier) => tier.lines[0].text)).toEqual(['8 giây', '10 giây', '12 giây']);
  });

  it('does not invent missing tier values or expose implementation keys', () => {
    const result = getTierComparison([
      { startAura: '7 giây', maximum: '3%' },
      { startAura: '7 giây' },
      { startAura: '7 giây', maximum: '5%' },
    ]);

    expect(result.shared[0].label).toBe('Thời lượng Aura đầu trận');
    expect(result.rows[0].label).toBe('Mức tối đa');
    expect(result.rows[0].values).toEqual(['3%', undefined, '5%']);
    expect(result.shared[0].label).not.toBe('startAura');
  });
});
