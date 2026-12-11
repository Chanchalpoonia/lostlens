import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { api } from '../services/api';
import { theme } from '../theme';

function SignalBar({ label, percent, weight }: { label: string; percent: number; weight: number }) {
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel}>
        {label} ({Math.round(weight * 100)}%)
      </Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${percent}%` }]} />
      </View>
      <Text style={styles.barPct}>{percent}%</Text>
    </View>
  );
}

export default function MatchesScreen({ navigation }: any) {
  const [matches, setMatches] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setRefreshing(true);
      const res = await api.getMatches();
      setMatches(res.matches || []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    load();
    return unsub;
  }, [navigation, load]);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
    >
      <Text style={styles.heading}>AI-Powered Matches</Text>
      <Text style={styles.sub}>
        Weighted score across Image (35%), Text (35%), Location (15%), and Time (15%).
      </Text>

      {matches.length === 0 ? (
        <Text style={styles.empty}>No matches yet. Submit a Lost or Found report!</Text>
      ) : (
        matches.map((m) => (
          <View key={m.id} style={styles.card}>
            <View style={styles.topRow}>
              <View style={styles.scorePill}>
                <Text style={styles.scoreText}>{m.confidencePercent}% Match Confidence</Text>
              </View>
              {m.isReverseMatch && (
                <View style={styles.reversePill}>
                  <Text style={styles.reverseText}>Reverse Match</Text>
                </View>
              )}
            </View>

            <Text style={styles.pairTitle}>
              Lost: {m.lostReport?.title || 'Item'} ↔ Found: {m.foundReport?.title || 'Item'}
            </Text>
            <Text style={styles.locText}>
              {m.lostReport?.location?.name} • Status: {m.status}
            </Text>

            {m.breakdown && (
              <View style={styles.breakdownBox}>
                <SignalBar
                  label="Image"
                  percent={m.breakdown.image.percent}
                  weight={m.breakdown.image.weight}
                />
                <SignalBar
                  label="Text"
                  percent={m.breakdown.text.percent}
                  weight={m.breakdown.text.weight}
                />
                <SignalBar
                  label="Location"
                  percent={m.breakdown.location.percent}
                  weight={m.breakdown.location.weight}
                />
                <SignalBar
                  label="Time"
                  percent={m.breakdown.time.percent}
                  weight={m.breakdown.time.weight}
                />
              </View>
            )}

            <Text style={styles.disclaimer}>{m.disclaimer}</Text>

            <TouchableOpacity
              style={styles.chatBtn}
              onPress={() => navigation.navigate('ChatVerify', { match: m })}
            >
              <Text style={styles.chatBtnText}>Open Masked Chat & Verify Ownership</Text>
            </TouchableOpacity>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 16 },
  heading: { fontSize: 20, fontWeight: '800', color: theme.colors.text },
  sub: { fontSize: 12, color: theme.colors.textMuted, marginBottom: 14, marginTop: 2 },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 40 },
  card: {
    backgroundColor: '#fff',
    borderRadius: theme.radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 14,
  },
  topRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 },
  scorePill: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
  },
  scoreText: { color: theme.colors.primary, fontWeight: '800', fontSize: 12 },
  reversePill: {
    backgroundColor: theme.colors.warningBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
  },
  reverseText: { color: theme.colors.warning, fontWeight: '700', fontSize: 11 },
  pairTitle: { fontSize: 15, fontWeight: '700', color: theme.colors.text },
  locText: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  breakdownBox: { marginTop: 12, gap: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 100, fontSize: 11, color: theme.colors.textMuted, fontWeight: '600' },
  barTrack: { flex: 1, height: 8, backgroundColor: theme.colors.bg, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: theme.colors.accent },
  barPct: { width: 36, fontSize: 11, fontWeight: '700', textAlign: 'right', color: theme.colors.text },
  disclaimer: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
    marginTop: 10,
  },
  chatBtn: {
    marginTop: 12,
    backgroundColor: theme.colors.primary,
    paddingVertical: 11,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
  },
  chatBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
