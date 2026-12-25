import React from 'react';
import { useWindowDimensions } from 'react-native';
import { colors, spacing } from '../theme';
import { BrandPanel } from './Rosette';
import { Text, useLayout } from './ui';

interface Summary {
  label: string;
  value: string;
  note?: string;
  danger?: boolean;
  children?: React.ReactNode;
}

/** What the number is, the number, one line under it. Sits on mango. */
export function SummaryText({ label, value, note, danger = false, children }: Summary) {
  const layout = useLayout();
  // As big as the width allows: a character in this face is about 0.68 of its size.
  const { width, fontScale } = useWindowDimensions();
  const size = Math.min(42, Math.floor((Math.min(width, 680) - 84) / (value.length * 0.68 * Math.max(1, fontScale))));
  return (
    <>
      <Text size={15} color={colors.onBrandMuted} align={layout.textAlign}>
        {label}
      </Text>
      <Text weight="bold" size={size} align={layout.textAlign} numberOfLines={1} adjustsFontSizeToFit color={danger ? colors.onBrandDanger : colors.onBrand}>
        {value}
      </Text>
      {note ? (
        <Text size={14} color={colors.onBrandMuted} align={layout.textAlign}>
          {note}
        </Text>
      ) : null}
      {children}
    </>
  );
}

/** The same on its own card, for a screen that has no mango of its own. */
export function SummaryPanel({ id, ...summary }: Summary & { id: string }) {
  const layout = useLayout();
  return (
    <BrandPanel id={id} rtl={layout.isRTL} style={{ padding: spacing.xxl, gap: spacing.xs }}>
      <SummaryText {...summary} />
    </BrandPanel>
  );
}
