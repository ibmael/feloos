import {refreshQuickAddWidget} from 'quick-add-widget';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { Animated, AppState, BackHandler, Easing, Image, Linking, Platform, StyleSheet, useColorScheme, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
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

import { colors, setScheme, spacing, themedStyles } from './src/theme';
import { StoreProvider, useStore } from './src/store';
import { TabBar, type TabId } from './src/components/TabBar';
import { Text, ToastHost } from './src/components/ui';
import { LockScreen } from './src/components/LockScreen';
import { lockSupported, verifyDevice } from './src/lib/appLock';
import { externalIntentActive } from './src/lib/externalIntent';
import { FadeIn } from './src/components/motion';
import { Onboarding } from './src/screens/Onboarding';
import { Supplies } from './src/screens/Supplies';
import { Recurring } from './src/screens/Recurring';
import { Calendar } from './src/screens/Calendar';
import { Transactions } from './src/screens/Transactions';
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

/** How long the launch screen holds after the lock is passed. */
const SPLASH_MS = 2500;
/** Coming back from another activity sooner than this is still the same sitting. */
const LOCK_GRACE_MS = 30_000;

try {
  if (Platform.OS !== 'web') SplashScreen.preventAutoHideAsync().catch(() => undefined);
} catch {
  // no splash controller on this platform
}

function Splash() {
  // Decorative only: every line is painted from the first frame, the motion is a
  // settle, so a dropped animation can never leave a blank screen.
  const scale = useRef(new Animated.Value(0.94)).current;
  const lift = useRef(new Animated.Value(10)).current;
  useEffect(() => {
    const enter = Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 8, tension: 60, useNativeDriver: true }),
      Animated.timing(lift, { toValue: 0, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    enter.start();
    return () => enter.stop();
  }, [scale, lift]);
  return (
    <View style={styles.splash}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Image source={require('./assets/icon.png')} style={styles.logoImage} />
      </Animated.View>
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY: lift }] }}>
        <Text weight="bold" size={30} style={{ letterSpacing: -0.5, marginTop: spacing.lg }}>
          Feloos
        </Text>
        <Text size={13} color={colors.muted}>
          فلوس · Speak. Track. Save.
        </Text>
      </Animated.View>
      <Text size={12} color={colors.faint} style={styles.credit}>
        Made by Ibrahim Mahmoud Elghandour
      </Text>
    </View>
  );
}

function Root() {
  const { state, ready, actions, t } = useStore();
  const systemScheme = useColorScheme();
  const override = state.settings.theme ?? 'system';
  const scheme = override === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : override;
  // Resolve the palette before anything below renders.
  if (scheme !== undefined) setScheme(scheme);
  const [stack, setStack] = useState<Route[]>(['home']);

  const [widgetLaunch,setWidgetLaunch]=useState(0);
  useEffect(()=>{if(ready&&Platform.OS==='android')refreshQuickAddWidget(state.settings.lang,override);},[ready,state.settings.lang,override,systemScheme]);
  useEffect(()=>{
    if(Platform.OS!=='android')return;
    const open=(url:string|null|undefined)=>{if(url==='feloos://quick-add') {setStack(['home','add']);setWidgetLaunch(x=>x+1);}};
    let active=true; void Linking.getInitialURL().then(url=>{if(active)open(url);}).catch(()=>{});
    const sub=Linking.addEventListener('url',({url})=>open(url));return()=>{active=false;sub.remove();};
  },[]);
  const [captureId, setCaptureId] = useState<string>();
  const go = useCallback((route: Route, id?: string) => {
    if (route === 'capture-review' || route === 'edit-txn') setCaptureId(id);
    if(route==='add')setWidgetLaunch(0);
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

  // Pull anything the notification listener stored while the app was closed or in
  // the background, as soon as the app comes back to the front.
  const { syncCaptures } = actions;
  useEffect(() => {
    if (!ready || Platform.OS !== 'android') return;
    syncCaptures();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') syncCaptures();
    });
    return () => subscription.remove();
  }, [ready, syncCaptures]);

  const lockEnabled = lockSupported && state.settings.appLock === true;
  const [unlocked, setUnlocked] = useState(true);
  const [lockBusy, setLockBusy] = useState(false);
  const [lockRetry, setLockRetry] = useState(false);
  const authBusy = useRef(false);
  // boot: state still loading. lock: a cold open waiting for the fingerprint. splash: the
  // launch screen after the lock. app: everything else, where the lock is drawn over the
  // screen that is already open instead of replacing it.
  const [phase, setPhase] = useState<'boot' | 'lock' | 'splash' | 'app'>('boot');
  const splashAt = useRef(0);
  const prompted = useRef(false);
  const awayAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (authBusy.current) return;
    authBusy.current = true;
    setLockBusy(true);
    try {
      const result = await verifyDevice(t('lockUnlock'), t('cancel'));
      if (result === 'ok' || result === 'unsecured') {
        setUnlocked(true);
        setLockRetry(false);
        if (result === 'unsecured') actions.updateSettings({ appLock: false });
        setPhase((current) => (current === 'lock' ? 'splash' : current));
      } else {
        setLockRetry(true);
      }
    } finally {
      authBusy.current = false;
      setLockBusy(false);
    }
  }, [actions, t]);

  // A cold open asks for the fingerprint first; the launch screen follows it.
  useEffect(() => {
    if (phase !== 'boot' || !ready) return;
    if (!state.settings.onboarded) { setPhase('app'); return; }
    setPhase(lockEnabled ? 'lock' : 'splash');
  }, [phase, ready, lockEnabled, state.settings.onboarded]);

  // The launch screen holds its animation for the full duration, and never ends early if
  // the app is still loading behind it.
  useEffect(() => {
    if (phase !== 'splash') return;
    splashAt.current = Date.now();
    const timer = setInterval(() => {
      if (!ready) return;
      if (Date.now() - splashAt.current >= SPLASH_MS) setPhase('app');
    }, 120);
    return () => clearInterval(timer);
  }, [phase, ready]);

  // The system prompt opens by itself when the lock is on screen, with the device
  // credential fallback behind it.
  useEffect(() => {
    const waiting = phase === 'lock' || (phase === 'app' && lockEnabled && !unlocked);
    if (!waiting) { prompted.current = false; return; }
    if (prompted.current) return;
    prompted.current = true;
    const timer = setTimeout(() => void unlock(), 240);
    return () => clearTimeout(timer);
  }, [phase, lockEnabled, unlocked, unlock]);

  // Coming back from the camera, the gallery, a file picker or the share sheet is not a
  // fresh open. The lock returns only after a real absence, and the screen underneath
  // keeps whatever was typed or picked.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') { awayAt.current = Date.now(); return; }
      if (next !== 'active') return;
      const since = awayAt.current;
      awayAt.current = null;
      if (!lockEnabled || since === null) return;
      if (authBusy.current || externalIntentActive()) return;
      if (Date.now() - since >= LOCK_GRACE_MS) setUnlocked(false);
    });
    return () => subscription.remove();
  }, [lockEnabled]);

  if (phase === 'boot' || !ready) return <View style={styles.splash} />;
  if (!state.settings.onboarded) {
    return (
      <View style={styles.container}>
        <Onboarding />
      </View>
    );
  }
  if (phase === 'lock') return <LockScreen unlock={() => void unlock()} busy={lockBusy} showRetry={lockRetry} />;
  if (phase === 'splash') return <Splash />;
  const route = stack[stack.length - 1];
  const nav: Nav = { go, back, route };
  const isTab = TAB_ROUTES.includes(route as TabId);

  const screen = () => {
    switch (route) {
      case 'recurring': return <Recurring nav={nav} />;
      case 'calendar': return <Calendar nav={nav} />;
      case 'transactions': return <Transactions nav={nav} />;
      case 'reports':
        return <Reports nav={nav} />;
      case 'budgets':
        return <Budgets nav={nav} />;
      case 'settings':
        return <Settings nav={nav} />;
      case 'edit-txn': {
        const txn = state.txns.find((item) => item.id === captureId);
        return txn ? <AddTransaction key={txn.id} nav={nav} savedTxn={txn} /> : <Capture nav={nav} />;
      }
      case 'capture-review': {
        const capture = state.captures.find((item) => item.id === captureId);
        return capture ? <AddTransaction key={capture.id} nav={nav} capture={capture} /> : <Capture nav={nav} />;
      }
      case 'add':
        return <AddTransaction key={`add-${widgetLaunch}`} nav={nav} focusAmount={widgetLaunch>0} />;
      case 'voice':
        return <Voice nav={nav} />;
      case 'goals':
        return <Goals nav={nav} />;
      case 'accounts':
        return <Accounts nav={nav} />;
      case 'supplies':
        return <Supplies nav={nav} />;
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
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.container} key={scheme}>
        <FadeIn key={route} offset={6} style={{ flex: 1 }}>
          {screen()}
        </FadeIn>
      </View>
      {isTab ? (
        <TabBar
          active={route as TabId}
          onSelect={(tab) => setStack([tab])}
          onMic={() => go('voice')}
        />
      ) : null}
      <ToastHost />
      {lockEnabled && !unlocked ? (
        <View style={[StyleSheet.absoluteFill, styles.lockOverlay]}>
          <LockScreen unlock={() => void unlock()} busy={lockBusy} showRetry={lockRetry} />
        </View>
      ) : null}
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

  useEffect(() => {
    if (fontsLoaded && Platform.OS !== 'web') {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return (
      <View style={styles.splash}>
        <StatusBar style="dark" />
      </View>
    );
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <StoreProvider>
        <StatusBar style="dark" />
        <Root />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  container: { flex: 1, backgroundColor: colors.canvas },
  splash: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  credit: { position: 'absolute', bottom: 56 },
  lockOverlay: { backgroundColor: colors.canvas, zIndex: 20, elevation: 20 },
  logoImage: { width: 76, height: 76, borderRadius: 22 },
  logo: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? { boxShadow: '0 8px 24px rgba(14,116,144,0.25)' } : {}),
  },
}));
