import type { SstInventoryItem, SstReportedSizes } from '@/types/adminSst';

const CLOTHING_ALIASES: Record<string, string> = {
  XXL: '2XL',
  XXXL: '3XL',
  XXXXL: '4XL',
  XXXXXL: '5XL',
};

const normalizeClothingSize = (size: string) => {
  const compact = size.toUpperCase().replace(/\s+/g, '');
  return CLOTHING_ALIASES[compact] ?? compact;
};

/** "37", "37-38" o "37 - 38" → límites numéricos del rango. */
const parseFootwearRange = (size: string): [number, number] | null => {
  const match = size.trim().match(/^(\d{2})(?:\s*-\s*(\d{2}))?$/);
  if (!match) return null;
  const from = Number(match[1]);
  const to = match[2] ? Number(match[2]) : from;
  return [Math.min(from, to), Math.max(from, to)];
};

/**
 * Talla de la encuesta que aplica al artículo según su tipo (vestimenta o calzado).
 */
export const getReportedSizeForItem = (
  item: Pick<SstInventoryItem, 'sizeType'>,
  reportedSizes?: SstReportedSizes | null,
): string | null => {
  if (!reportedSizes || !item.sizeType) return null;
  return item.sizeType === 'footwear' ? reportedSizes.footwear : reportedSizes.clothing;
};

/**
 * Índice de la variante cuya talla corresponde a la reportada en la encuesta, o -1 si no hay coincidencia.
 * En calzado prefiere la talla exacta y si no existe usa el rango que la contiene (p. ej. 37 → "37 - 38").
 */
export const findReportedSizeVariantIndex = (
  item: Pick<SstInventoryItem, 'sizeType' | 'variants'>,
  reportedSizes?: SstReportedSizes | null,
): number => {
  const reported = getReportedSizeForItem(item, reportedSizes);
  const variants = item.variants ?? [];
  if (!reported || variants.length === 0) return -1;

  if (item.sizeType === 'clothing') {
    const target = normalizeClothingSize(reported);
    return variants.findIndex((variant) => variant.size && normalizeClothingSize(variant.size) === target);
  }

  const target = Number.parseInt(reported, 10);
  if (Number.isNaN(target)) return -1;

  const ranges = variants.map((variant) => (variant.size ? parseFootwearRange(variant.size) : null));
  const exactIndex = ranges.findIndex((range) => range !== null && range[0] === target && range[1] === target);
  if (exactIndex >= 0) return exactIndex;

  return ranges.findIndex((range) => range !== null && range[0] <= target && target <= range[1]);
};
