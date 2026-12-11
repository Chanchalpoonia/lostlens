import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { api } from '../services/api';
import { theme } from '../theme';

export default function RewardsScreen({ navigation, user, onLogout }: any) {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [badges, setBadges] = useState<any[]>([]);

  useEffect(() => {
    api
      .getLeaderboard()
      .then((res) => {
        setLeaderboard(res.leaderboard || []);
        setBadges(res.badgesCatalog || []);
      })
      .catch(() => {});
  }, []);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.profileCard}>
        <Text style={styles.name}>{user?.name}</Text>
        <Text style={styles.email}>
          {user?.email} • {user?.role?.toUpperCase()}
        </Text>
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{user?.points || 0}</Text>
            <Text style={styles.statLbl}>Samaritan Pts</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{user?.itemsReturned || 0}</Text>
            <Text style={styles.statLbl}>Items Returned</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{user?.badges?.length || 0}</Text>
            <Text style={styles.statLbl}>Badges</Text>
          </View>
        </View>
      </View>

      {(user?.isAdmin || user?.role === 'staff') && (
        <TouchableOpacity
          style={styles.adminBtn}
          onPress={() => navigation.navigate('AdminDashboard')}
        >
          <Text style={styles.adminBtnText}>Open Campus Admin Dashboard</Text>
        </TouchableOpacity>
      )}

      <Text style={styles.section}>Digital Badges</Text>
      <View style={styles.badgeGrid}>
        {badges.map((b) => {
          const unlocked = user?.badges?.includes(b.id);
          return (
            <View key={b.id} style={[styles.badgeCard, unlocked && styles.badgeUnlocked]}>
              <Text style={styles.badgeName}>{b.name}</Text>
              <Text style={styles.badgeDesc}>{b.description}</Text>
              <Text style={styles.badgeStatus}>{unlocked ? 'Unlocked' : `${b.minPoints} pts`}</Text>
            </View>
          );
        })}
      </View>

      <Text style={styles.section}>Campus Good Samaritan Leaderboard</Text>
      {leaderboard.map((entry) => (
        <View key={entry.id} style={styles.leaderRow}>
          <Text style={styles.rank}>#{entry.rank}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.leaderName}>{entry.name}</Text>
            <Text style={styles.leaderDept}>{entry.department}</Text>
          </View>
          <Text style={styles.leaderPts}>{entry.points} pts</Text>
        </View>
      ))}

      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 16 },
  profileCard: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.lg,
    padding: 18,
    marginBottom: 14,
  },
  name: { color: '#fff', fontSize: 20, fontWeight: '800' },
  email: { color: '#DBEAFE', fontSize: 12, marginTop: 2 },
  statsRow: { flexDirection: 'row', marginTop: 14, gap: 10 },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: theme.radius.sm,
    padding: 10,
    alignItems: 'center',
  },
  statVal: { color: '#fff', fontSize: 18, fontWeight: '800' },
  statLbl: { color: '#DBEAFE', fontSize: 11 },
  adminBtn: {
    backgroundColor: '#0F172A',
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    marginBottom: 14,
  },
  adminBtnText: { color: '#fff', fontWeight: '700' },
  section: { fontSize: 16, fontWeight: '700', color: theme.colors.text, marginVertical: 10 },
  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badgeCard: {
    width: '48%',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    opacity: 0.65,
  },
  badgeUnlocked: { borderColor: theme.colors.found, backgroundColor: theme.colors.foundBg, opacity: 1 },
  badgeName: { fontWeight: '700', fontSize: 14, color: theme.colors.text },
  badgeDesc: { fontSize: 11, color: theme.colors.textMuted, marginTop: 4 },
  badgeStatus: { fontSize: 11, fontWeight: '700', color: theme.colors.primary, marginTop: 6 },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 8,
    gap: 10,
  },
  rank: { fontWeight: '800', fontSize: 16, color: theme.colors.primary, width: 32 },
  leaderName: { fontWeight: '700', color: theme.colors.text },
  leaderDept: { fontSize: 11, color: theme.colors.textMuted },
  leaderPts: { fontWeight: '800', color: theme.colors.found },
  logoutBtn: {
    marginTop: 20,
    marginBottom: 40,
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lost,
    alignItems: 'center',
  },
  logoutText: { color: theme.colors.lost, fontWeight: '700' },
});
