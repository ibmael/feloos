import React, { useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { colors, spacing, themedStyles } from '../theme';
import { keptValue } from '../lib/kept';
import { useStore } from '../store';
import { FadeIn } from './motion';
import { Rosette } from './Rosette';
import { IconButton, Screen, Text, useLayout } from './ui';

const BAR = 64;

/**
 * A page opened from another one. Its app bar stays put: back at the left edge in both
 * languages, the title centred. Under it the same mango carries on with what the page is
 * about, and scrolls away with the content.
 */
export function SubPage({
  id,
  title,
  onBack,
  hero,
  scroll = true,
  keep,
  children,
}: {
  id: string;
  title: string;
  onBack: () => void;
  hero: React.ReactNode;
  scroll?: boolean;
  keep?: string;
  children: React.ReactNode;
}) {
  const { t } = useStore();
  const layout = useLayout();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [scrolled, setScrolled] = useState(keep ? keptValue(keep, 0) > 4 : false);
  return (
    <Screen
      bleed
      scroll={scroll}
      keep={keep}
      scrollY={scrollY}
      onOffset={(y) => setScrolled(y > 4)}
      contentStyle={{ paddingTop: spacing.lg }}
      hero={
        <View style={styles.hero}>
          <Rosette scrollY={scrollY} id={id} size={320} style={[{ top: -60 }, layout.isRTL ? { left: -120 } : { right: -120 }]} />
          <FadeIn offset={14} style={styles.heroContent}>{hero}</FadeIn>
        </View>
      }
      overlay={
        // Clear over the hero, so the engraving runs through it; solid once content slides under.
        <View style={[styles.bar, scrolled && { backgroundColor: colors.brand }]}>
          <IconButton icon="arrow-left" size={22} color={colors.onBrand} background={colors.onBrandSoft} accessibilityLabel={t('back')} onPress={onBack} />
          <Text weight="bold" size={19} color={colors.onBrand} align="center" numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">
            {title}
          </Text>
          {/* Balances the back button, so the title sits in the true centre. */}
          <View style={{ width: 48 }} />
        </View>
      }
    >
      {/* The blocks of the page arrive one after another. A list that fills the screen keeps its own layout. */}
      {scroll ? React.Children.toArray(children).map((block, index) => <FadeIn key={index} delay={Math.min(index, 5) * 50} offset={22}>{block}</FadeIn>) : children}
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, height: BAR, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  hero: { paddingTop: BAR, backgroundColor: colors.brand, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  heroContent: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: spacing.xs, paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.xl },
}));
