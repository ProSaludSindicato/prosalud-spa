import { describe, expect, it } from 'vitest';
import type { SstReportedSizes } from '@/types/adminSst';
import { findReportedSizeVariantIndex, getReportedSizeForItem } from '../size-utils';

const sizes = (clothing: string | null, footwear: string | null): SstReportedSizes => ({
  clothing,
  footwear,
  surveyDate: null,
});

const variantsOf = (...values: string[]) => values.map((size) => ({ size }));

describe('getReportedSizeForItem', () => {
  it('usa la talla de vestimenta o de calzado según el tipo del artículo', () => {
    expect(getReportedSizeForItem({ sizeType: 'clothing' }, sizes('M', '38'))).toBe('M');
    expect(getReportedSizeForItem({ sizeType: 'footwear' }, sizes('M', '38'))).toBe('38');
  });

  it('no devuelve talla si el artículo no tiene tipo o no hay encuesta', () => {
    expect(getReportedSizeForItem({}, sizes('M', '38'))).toBeNull();
    expect(getReportedSizeForItem({ sizeType: 'clothing' }, null)).toBeNull();
  });
});

describe('findReportedSizeVariantIndex', () => {
  it('encuentra la talla de vestimenta ignorando mayúsculas y equivalencias XXL/2XL', () => {
    const item = { sizeType: 'clothing' as const, variants: variantsOf('XS', 'S', 'M', '2XL', '3XL') };
    expect(findReportedSizeVariantIndex(item, sizes('m', null))).toBe(2);
    expect(findReportedSizeVariantIndex(item, sizes('XXL', null))).toBe(3);
    expect(findReportedSizeVariantIndex(item, sizes('xxxl', null))).toBe(4);
  });

  it('prefiere la talla exacta de calzado y si no usa el rango que la contiene', () => {
    const exact = { sizeType: 'footwear' as const, variants: variantsOf('35', '36', '37', '38', '39-40') };
    expect(findReportedSizeVariantIndex(exact, sizes(null, '37'))).toBe(2);
    expect(findReportedSizeVariantIndex(exact, sizes(null, '40'))).toBe(4);

    const ranges = { sizeType: 'footwear' as const, variants: variantsOf('37 - 38', '39-40', '41-42') };
    expect(findReportedSizeVariantIndex(ranges, sizes(null, '38'))).toBe(0);
  });

  it('devuelve -1 cuando la talla reportada no existe en el artículo', () => {
    const item = { sizeType: 'clothing' as const, variants: variantsOf('XS', 'S', 'XL') };
    expect(findReportedSizeVariantIndex(item, sizes('M', null))).toBe(-1);
    expect(findReportedSizeVariantIndex({ sizeType: 'footwear' as const, variants: variantsOf('39') }, sizes(null, '44'))).toBe(-1);
    expect(findReportedSizeVariantIndex({ variants: variantsOf('M') }, sizes('M', null))).toBe(-1);
  });
});
