import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing, themedStyles } from '../theme';
import { useStore } from '../store';
import { Button, Card, IconButton, Text, useLayout, type IconName } from './ui';
import { Icon } from './Icon';

/** Something worth doing now, on the home screen. One at a time, and it can always be put away. */
export function Nudge({ icon, title, body, action, onAction, onDismiss }: { icon: IconName; title: string; body: string; action: string; onAction: () => void; onDismiss: () => void }) {
  const { t } = useStore();
  const layout = useLayout();
  return (
    <Card style={{ gap: spacing.md }}>
      <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
        <View style={styles.disc}>
          <Icon name={icon} weight="duotone" size={24} color={colors.onBrand} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text weight="semibold" size={16} align={layout.textAlign}>{title}</Text>
          <Text size={13} color={colors.muted} align={layout.textAlign}>{body}</Text>
        </View>
        <IconButton icon="close" accessibilityLabel={t('later')} onPress={onDismiss} />
      </View>
      <Button label={action} variant="soft" onPress={onAction} />
    </Card>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  disc: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand },
}));
