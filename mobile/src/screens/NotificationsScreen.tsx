import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { api } from '../services/api';
import { theme } from '../theme';

export default function NotificationsScreen() {
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    const res = await api.getNotifications();
    setItems(res.notifications || []);
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await api.markNotificationRead(id);
    load();
  };

  return (
    <ScrollView style={styles.container}>
      {items.length === 0 ? (
        <Text style={styles.empty}>No notifications yet.</Text>
      ) : (
        items.map((n) => (
          <TouchableOpacity
            key={n.id}
            style={[styles.card, !n.read && styles.unread]}
            onPress={() => markRead(n.id)}
          >
            <Text style={styles.title}>{n.title}</Text>
            <Text style={styles.body}>{n.body}</Text>
            <Text style={styles.time}>
              {new Date(n.createdAt).toLocaleString()} {n.read ? '• Read' : '• Tap to mark read'}
            </Text>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 16 },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 40 },
  card: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 10,
  },
  unread: { borderLeftWidth: 4, borderLeftColor: theme.colors.primary },
  title: { fontSize: 15, fontWeight: '700', color: theme.colors.text },
  body: { fontSize: 13, color: theme.colors.textMuted, marginTop: 4 },
  time: { fontSize: 11, color: theme.colors.primary, marginTop: 6 },
});
