import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  Cairo_400Regular,
  Cairo_500Medium,
  Cairo_600SemiBold,
  Cairo_700Bold,
} from '@expo-google-fonts/cairo';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing } from './src/theme';
import { StoreProvider, useStore } from './src/store';
import { TabBar, type TabId } from './src/components/TabBar';
import { Text, ToastHost } from './src/components/ui';
import { Onboarding } from './src/screens/Onboarding';
import { Home } from './src/screens/Home';
import { Reports } from './src/screens/Reports';
import { Budgets } from './src/screens/Budgets';
import { Settings } from './src/screens/Settings';
import { AddTransaction } from './src/screens/AddTransaction';
import { Voice } from './src/screens/Voice';
import { Goals } from './src/screens/Goals';
import { Accounts } from './src/screens/Accounts';
import { Household } from './src/screens/Household';
import { Ask } from './src/screens/Ask';
import { Capture } from './src/screens/Capture';
import { Receipt } from './src/screens/Receipt';
import type { Nav, Route } from './src/nav';

const TAB_ROUTES: TabId[] = ['home', 'reports', 'budgets', 'settings'];

function Splash() {
  return (
    <View style={styles.splash}>
      <View style={styles.logo}>
        <MaterialCommunityIcons name="wallet" size={30} color={colors.white} />
      </View>
    </View>
  );
}

function Root() {
  const { state, ready } = useStore();
  const [stack, setStack] = useState<Route[]>(['home']);

  const go = useCallback((route: Route) => {
    setStack((prev) => [...prev, route]);
  }, []);
  const back = useCallback(() => {
    setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  // Android hardware back walks the stack first and only leaves the app from the
  // root screen.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        back();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [stack.length, back]);

  if (!ready) return <Splash />;
  if (!state.settings.onboarded) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <Onboarding />
      </SafeAreaView>
    );
  }

  const route = stack[stack.length - 1];
  const nav: Nav = { go, back, route };
  const isTab = TAB_ROUTES.includes(route as TabId);

  const screen = () => {
    switch (route) {
      case 'reports':
        return <Reports nav={nav} />;
      case 'budgets':
        return <Budgets nav={nav} />;
      case 'settings':
        return <Settings nav={nav} />;
      case 'add':
        return <AddTransaction nav={nav} />;
      case 'voice':
        return <Voice nav={nav} />;
      case 'goals':
        return <Goals nav={nav} />;
      case 'accounts':
        return <Accounts nav={nav} />;
      case 'household':
        return <Household nav={nav} />;
      case 'ask':
        return <Ask nav={nav} />;
      case 'capture':
        return <Capture nav={nav} />;
      case 'receipt':
        return <Receipt nav={nav} />;
      default:
        return <Home nav={nav} />;
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.container}>{screen()}</View>
      {isTab ? (
        <TabBar
          active={route as TabId}
          onSelect={(tab) => setStack([tab])}
          onMic={() => go('voice')}
        />
      ) : null}
      <ToastHost />
    </SafeAreaView>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Cairo_400Regular,
    Cairo_500Medium,
    Cairo_600SemiBold,
    Cairo_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.splash}>
        <StatusBar style="dark" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="dark" />
        <Root />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  container: { flex: 1, backgroundColor: colors.canvas },
  splash: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  logo: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? { boxShadow: '0 8px 24px rgba(14,116,144,0.25)' } : {}),
  },
});
