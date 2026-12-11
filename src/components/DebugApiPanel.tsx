import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

// 👇 Change this path to wherever your api.ts file is
import { API_BASE } from '@/lib/api';

// Must be written out in full like this so Expo inlines it at build time
const RAW_ENV = process.env.EXPO_PUBLIC_API_BASE_URL;

type PingResult =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ok'; status: number; ms: number; body: string }
  | { state: 'error'; ms: number; message: string };

const TIMEOUT_MS = 70000; // Render free plan can take ~50s to wake up

export function DebugApiPanel() {
  const [open, setOpen] = useState(true);
  const [ping, setPing] = useState<PingResult>({ state: 'idle' });

  const info: Record<string, string> = {
    'API_BASE (used by app)': API_BASE,
    'EXPO_PUBLIC_API_BASE_URL': RAW_ENV === undefined ? '❌ undefined (not set in this build)' : `"${RAW_ENV}"`,
    'Using local fallback?': RAW_ENV?.trim() ? 'No' : '⚠️ YES – this will not work on a real phone',
    'Request example': `${API_BASE}/api/v1/auth/email/send`,
    'Health check': `${API_BASE}/api/v1/health`,
    'Platform': `${Platform.OS} ${Platform.Version}`,
    '__DEV__': String(__DEV__),
    'Execution env': String(Constants.executionEnvironment),
    'App version': String(Constants.expoConfig?.version ?? '-'),
    'Update channel': String(Updates.channel ?? '-'),
    'Update ID': String(Updates.updateId ?? '-'),
    'Runtime version': String(Updates.runtimeVersion ?? '-'),
    'Running embedded JS?': String(Updates.isEmbeddedLaunch),
  };

  const runPing = useCallback(async () => {
    setPing({ state: 'loading' });
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}/api/v1/health`, { signal: controller.signal });
      const text = await res.text().catch(() => '');
      const ms = Date.now() - started;
      if (res.ok) {
        setPing({ state: 'ok', status: res.status, ms, body: text.slice(0, 200) });
      } else {
        setPing({ state: 'error', ms, message: `HTTP ${res.status}: ${text.slice(0, 200) || res.statusText}` });
      }
    } catch (e: any) {
      const message = e?.name === 'AbortError' ? `Timed out after ${TIMEOUT_MS / 1000}s` : String(e?.message ?? e);
      setPing({ state: 'error', ms: Date.now() - started, message });
    } finally {
      clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    console.log('[API DEBUG]', JSON.stringify(info, null, 2));
    // Defer so the first render settles before the debug ping updates state.
    const timer = setTimeout(() => { void runPing(); }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ping.state !== 'idle' && ping.state !== 'loading') console.log('[API DEBUG] ping:', ping);
  }, [ping]);

  if (!open) {
    return (
      <Pressable style={styles.fab} onPress={() => setOpen(true)}>
        <Text style={styles.fabText}>API</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.panel} pointerEvents="box-none">
      <ScrollView style={styles.scroll}>
        <Text style={styles.title}>API debug</Text>
        {Object.entries(info).map(([k, v]) => (
          <Text key={k} style={styles.row} selectable>
            <Text style={styles.key}>{k}: </Text>
            {v}
          </Text>
        ))}

        <Text style={[styles.title, { marginTop: 8 }]}>Server check</Text>
        {ping.state === 'loading' && <Text style={styles.row}>⏳ Contacting server… (may take up to a minute if it is asleep)</Text>}
        {ping.state === 'ok' && (
          <Text style={styles.row} selectable>
            ✅ Backend healthy: HTTP {ping.status} in {(ping.ms / 1000).toFixed(1)}s{'\n'}
            {ping.body ? `Body: ${ping.body}` : ''}
          </Text>
        )}
        {ping.state === 'error' && (
          <Text style={[styles.row, { color: '#ff8a80' }]} selectable>
            ❌ Health check failed after {(ping.ms / 1000).toFixed(1)}s{'\n'}Error: {ping.message}
          </Text>
        )}
      </ScrollView>

      <View style={styles.buttons}>
        <Pressable style={styles.btn} onPress={runPing}>
          <Text style={styles.btnText}>Retry</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={() => setOpen(false)}>
          <Text style={styles.btnText}>Hide</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute', left: 8, right: 8, bottom: 40, maxHeight: '60%',
    backgroundColor: 'rgba(0,0,0,0.88)', borderRadius: 10, padding: 10, zIndex: 9999, elevation: 9999,
  },
  scroll: { flexGrow: 0 },
  title: { color: '#fff', fontWeight: '700', fontSize: 14, marginBottom: 4 },
  row: { color: '#e0e0e0', fontSize: 12, marginBottom: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  key: { color: '#80cbc4', fontWeight: '700' },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
  btn: { backgroundColor: '#333', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6 },
  btnText: { color: '#fff', fontWeight: '600' },
  fab: {
    position: 'absolute', right: 12, bottom: 48, backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, zIndex: 9999, elevation: 9999,
  },
  fabText: { color: '#fff', fontWeight: '700' },
});
