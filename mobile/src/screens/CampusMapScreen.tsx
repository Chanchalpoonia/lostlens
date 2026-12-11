import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { api } from '../services/api';
import { theme } from '../theme';

export default function CampusMapScreen() {
  const [pins, setPins] = useState<any[]>([]);
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [selectedPin, setSelectedPin] = useState<any>(null);

  useEffect(() => {
    const q = typeFilter === 'all' ? '' : `type=${typeFilter}`;
    api.getMapReports(q).then((res) => setPins(res.pins || [])).catch(() => {});
  }, [typeFilter]);

  // Project lat/lng onto a normalized 0..100% campus canvas
  const project = (lat: number, lng: number) => {
    const minLat = 28.6118;
    const maxLat = 28.6164;
    const minLng = 77.2072;
    const maxLng = 77.2116;
    const top = Math.max(8, Math.min(88, ((maxLat - lat) / (maxLat - minLat)) * 100));
    const left = Math.max(8, Math.min(88, ((lng - minLng) / (maxLng - minLng)) * 100));
    return { top: `${top}%`, left: `${left}%` };
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Interactive Campus Map</Text>
      <View style={styles.filterRow}>
        {(['all', 'lost', 'found'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.chip, typeFilter === t && styles.chipActive]}
            onPress={() => setTypeFilter(t)}
          >
            <Text style={[styles.chipText, typeFilter === t && { color: '#fff' }]}>
              {t === 'all' ? 'All Pins' : t === 'lost' ? 'Lost Areas' : 'Found Items'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.mapCanvas}>
        <Text style={styles.mapGridLabel}>Campus Zone Grid</Text>
        {pins.map((p) => {
          const pos = project(p.location.lat, p.location.lng);
          const isLost = p.type === 'lost';
          return (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.pin,
                {
                  top: pos.top as any,
                  left: pos.left as any,
                  backgroundColor: isLost ? theme.colors.lost : theme.colors.found,
                },
              ]}
              onPress={() => setSelectedPin(p)}
            >
              <Text style={styles.pinText}>{isLost ? 'L' : 'F'}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {selectedPin ? (
        <View style={styles.detailCard}>
          <Text style={styles.detailTitle}>{selectedPin.title}</Text>
          <Text style={styles.detailMeta}>
            {selectedPin.type.toUpperCase()} • {selectedPin.location.name} • {selectedPin.category}
          </Text>
          {selectedPin.location.areaOnly && (
            <Text style={styles.privacyNote}>
              Approximate lost zone shown to protect reporter privacy.
            </Text>
          )}
        </View>
      ) : (
        <Text style={styles.hint}>Tap any map pin to inspect report details.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 16 },
  heading: { fontSize: 20, fontWeight: '800', color: theme.colors.text, marginBottom: 10 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: theme.colors.textMuted },
  mapCanvas: {
    height: 320,
    backgroundColor: '#E0F2FE',
    borderRadius: theme.radius.lg,
    borderWidth: 2,
    borderColor: '#BAE6FD',
    position: 'relative',
    overflow: 'hidden',
  },
  mapGridLabel: {
    position: 'absolute',
    top: 10,
    left: 12,
    fontSize: 11,
    fontWeight: '700',
    color: '#0369A1',
  },
  pin: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  pinText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  detailCard: {
    marginTop: 14,
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  detailTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.text },
  detailMeta: { fontSize: 12, color: theme.colors.primary, marginTop: 4 },
  privacyNote: { fontSize: 11, color: theme.colors.textMuted, marginTop: 6 },
  hint: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 16 },
});
