import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { theme } from '../theme';

export default function HomeScreen({ navigation, user }: any) {
  const [reports, setReports] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setRefreshing(true);
      const params = new URLSearchParams();
      if (filter !== 'all') params.set('type', filter);
      if (query.trim()) params.set('q', query.trim());
      const [repRes, notifRes] = await Promise.all([
        api.getReports(params.toString()),
        api.getNotifications(),
      ]);
      setReports(repRes.reports || []);
      setUnreadCount(notifRes.unreadCount || 0);
    } catch (e) {
      // handled silently on initial load
    } finally {
      setRefreshing(false);
    }
  }, [filter, query]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadData);
    loadData();
    return unsub;
  }, [navigation, loadData]);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} />}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hi, {user?.name?.split(' ')[0]}</Text>
          <Text style={styles.subtitle}>Campus Lost & Found Ecosystem</Text>
        </View>
        <TouchableOpacity
          style={styles.bellBtn}
          onPress={() => navigation.navigate('Notifications')}
        >
          <Ionicons name="notifications-outline" size={24} color={theme.colors.text} />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: theme.colors.lostBg }]}
          onPress={() => navigation.navigate('ReportItem', { initialType: 'lost' })}
        >
          <Ionicons name="search" size={22} color={theme.colors.lost} />
          <Text style={[styles.actionTitle, { color: theme.colors.lost }]}>Report Lost</Text>
          <Text style={styles.actionSub}>AI scans found items</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: theme.colors.foundBg }]}
          onPress={() => navigation.navigate('ReportItem', { initialType: 'found' })}
        >
          <Ionicons name="camera" size={22} color={theme.colors.found} />
          <Text style={[styles.actionTitle, { color: theme.colors.found }]}>Report Found</Text>
          <Text style={styles.actionSub}>Help & earn points</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="Search items, brands, or campus locations..."
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={loadData}
      />

      <View style={styles.filterRow}>
        {(['all', 'lost', 'found'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.filterChip, filter === t && styles.filterChipActive]}
            onPress={() => setFilter(t)}
          >
            <Text style={[styles.filterText, filter === t && styles.filterTextActive]}>
              {t.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Recent Campus Reports</Text>
      {reports.map((item) => (
        <View key={item.id} style={styles.reportCard}>
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} style={styles.thumb} />
          ) : (
            <View style={[styles.thumb, styles.thumbPlaceholder]}>
              <Ionicons name="cube-outline" size={26} color={theme.colors.textMuted} />
            </View>
          )}
          <View style={styles.reportBody}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.typePill,
                  {
                    backgroundColor:
                      item.type === 'lost' ? theme.colors.lostBg : theme.colors.foundBg,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: item.type === 'lost' ? theme.colors.lost : theme.colors.found,
                  }}
                >
                  {item.type.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.statusText}>{item.status}</Text>
            </View>
            <Text style={styles.reportTitle}>{item.title}</Text>
            <Text style={styles.reportDesc} numberOfLines={2}>
              {item.description}
            </Text>
            <Text style={styles.metaText}>
              {item.location?.name} • {item.category}
            </Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  greeting: { fontSize: 22, fontWeight: '800', color: theme.colors.text },
  subtitle: { fontSize: 13, color: theme.colors.textMuted },
  bellBtn: { padding: 8, backgroundColor: '#fff', borderRadius: 999, borderWidth: 1, borderColor: theme.colors.border },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: theme.colors.lost,
    borderRadius: 999,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  actionRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  actionCard: { flex: 1, padding: 14, borderRadius: theme.radius.md },
  actionTitle: { fontSize: 16, fontWeight: '700', marginTop: 6 },
  actionSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  searchInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  filterChipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  filterText: { fontSize: 12, fontWeight: '600', color: theme.colors.textMuted },
  filterTextActive: { color: '#fff' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.text, marginBottom: 10 },
  reportCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 12,
  },
  thumb: { width: 72, height: 72, borderRadius: theme.radius.sm },
  thumbPlaceholder: { backgroundColor: theme.colors.bg, alignItems: 'center', justifyContent: 'center' },
  reportBody: { flex: 1 },
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: theme.radius.pill },
  statusText: { fontSize: 11, color: theme.colors.textMuted, textTransform: 'capitalize' },
  reportTitle: { fontSize: 15, fontWeight: '700', color: theme.colors.text, marginTop: 4 },
  reportDesc: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  metaText: { fontSize: 11, color: theme.colors.primary, fontWeight: '600', marginTop: 6 },
});
