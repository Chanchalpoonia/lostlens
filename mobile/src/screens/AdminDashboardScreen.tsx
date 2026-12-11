import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { api } from '../services/api';
import { theme } from '../theme';

export default function AdminDashboardScreen() {
  const [data, setData] = useState<any>(null);

  const load = () => {
    api.getAdminOverview().then(setData).catch((e) => Alert.alert('Error', e.message));
  };

  useEffect(() => {
    load();
  }, []);

  if (!data) {
    return (
      <View style={styles.container}>
        <Text>Loading admin analytics...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Campus Admin & Analytics</Text>
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiVal}>{data.stats.totalReports}</Text>
          <Text style={styles.kpiLbl}>Total Reports</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiVal}>{data.stats.recoveredCount}</Text>
          <Text style={styles.kpiLbl}>Recovered</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiVal}>{data.stats.recoveryRatePercent}%</Text>
          <Text style={styles.kpiLbl}>Recovery Rate</Text>
        </View>
      </View>

      <Text style={styles.section}>Hotspot Campus Locations</Text>
      {data.analytics.hotspotLocations.map((loc: any) => (
        <View key={loc.location} style={styles.rowCard}>
          <Text style={styles.rowTitle}>{loc.location}</Text>
          <Text style={styles.rowCount}>{loc.count} reports</Text>
        </View>
      ))}

      <Text style={styles.section}>Dispute Resolution Queue</Text>
      {data.disputes.map((d: any) => (
        <View key={d.id} style={styles.disputeCard}>
          <Text style={styles.rowTitle}>Report {d.reportId}</Text>
          <Text style={styles.disputeReason}>{d.reason}</Text>
          <Text style={styles.status}>Status: {d.status}</Text>
          {d.status === 'open' && (
            <TouchableOpacity
              style={styles.resolveBtn}
              onPress={async () => {
                await api.resolveDispute(d.id, 'Verified ownership via campus security desk');
                load();
              }}
            >
              <Text style={styles.resolveText}>Mark Resolved</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 16 },
  heading: { fontSize: 20, fontWeight: '800', color: theme.colors.text, marginBottom: 12 },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  kpiCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
  },
  kpiVal: { fontSize: 20, fontWeight: '800', color: theme.colors.primary },
  kpiLbl: { fontSize: 11, color: theme.colors.textMuted },
  section: { fontSize: 16, fontWeight: '700', color: theme.colors.text, marginVertical: 10 },
  rowCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 6,
  },
  rowTitle: { fontWeight: '700', color: theme.colors.text },
  rowCount: { fontWeight: '700', color: theme.colors.primary },
  disputeCard: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 10,
  },
  disputeReason: { fontSize: 12, color: theme.colors.textMuted, marginTop: 4 },
  status: { fontSize: 11, fontWeight: '700', color: theme.colors.warning, marginTop: 4 },
  resolveBtn: {
    marginTop: 8,
    backgroundColor: theme.colors.found,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
  },
  resolveText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});
