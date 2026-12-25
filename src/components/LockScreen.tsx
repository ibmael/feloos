import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { BrandMark } from './BrandMark';
import { motionAllowed } from './motion';
import { Rosette } from './Rosette';
import { Button, Text } from './ui';
import { colors, spacing } from '../theme';
import { useStore } from '../store';

/**
 * Belongs to Feloos: the mark on the brand colour, one calm ring that
 * breathes while the system prompt is up. Nothing is hidden behind the animation -
 * the content is visible from the first frame.
 */
export function LockScreen({ unlock, busy, showRetry }: { unlock: () => void; busy: boolean; showRetry: boolean }) {
  const { t } = useStore();
  const rise = useRef(new Animated.Value(10)).current;
  const scale = useRef(new Animated.Value(0.94)).current;
  const glow = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    if (!motionAllowed()) {
      rise.setValue(0);
      scale.setValue(1);
      return;
    }
    const enter = Animated.parallel([
      Animated.timing(rise, { toValue: 0, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true }),
    ]);
    enter.start();
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.55, duration: 1700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => {
      enter.stop();
      pulse.stop();
    };
  }, [rise, scale, glow]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, overflow: 'hidden' }}>
      <StatusBar style="dark" />
      <Rosette id="lock" size={460} style={{ top: -120, right: -160 }} />
      <Animated.View style={{ width: 128, height: 128, alignItems: 'center', justifyContent: 'center', transform: [{ scale }] }}>
        <Animated.View
          style={{
            position: 'absolute',
            width: 128,
            height: 128,
            borderRadius: 64,
            backgroundColor: 'rgba(255,255,255,0.35)',
            opacity: glow,
          }}
        />
        <View><BrandMark size={84} /></View>
      </Animated.View>

      <Animated.View style={{ alignItems: 'center', gap: spacing.xs, marginTop: spacing.xl, transform: [{ translateY: rise }] }}>
        <Text weight="bold" size={22} color={colors.onBrand} align="center">
          {t('lockTitle')}
        </Text>
        <Text size={14} color={colors.onBrandMuted} align="center">
          {t('lockBody')}
        </Text>
      </Animated.View>

      <Animated.View style={{ marginTop: spacing.xl, width: '100%', maxWidth: 320, transform: [{ translateY: rise }] }}>
        <Button label={t('lockUnlock')} icon="fingerprint" variant="onBrand" onPress={unlock} loading={busy} />
        {showRetry ? (
          <Text size={12} color={colors.onBrandDanger} align="center" style={{ marginTop: spacing.sm }}>
            {t('lockRetry')}
          </Text>
        ) : null}
      </Animated.View>
    </View>
  );
}
