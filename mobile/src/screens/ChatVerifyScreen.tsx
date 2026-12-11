import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { api } from '../services/api';
import { theme } from '../theme';

export default function ChatVerifyScreen({ route, user }: any) {
  const [match, setMatch] = useState<any>(route.params.match);
  const [messages, setMessages] = useState<any[]>([]);
  const [msgText, setMsgText] = useState('');
  const [answer, setAnswer] = useState('');
  const [handoverCode, setHandoverCode] = useState('');

  const isFinder = user?.id === match.foundUserId;
  const isOwner = user?.id === match.lostUserId;

  const loadMessages = async () => {
    const res = await api.getChatMessages(match.id);
    setMessages(res.messages || []);
  };

  useEffect(() => {
    loadMessages();
  }, [match.id]);

  const sendMsg = async () => {
    if (!msgText.trim()) return;
    await api.sendChatMessage(match.id, msgText.trim());
    setMsgText('');
    loadMessages();
  };

  const submitAnswer = async () => {
    try {
      const res = await api.submitVerifyAnswer(match.id, answer);
      setMatch({ ...match, ...res.match });
      Alert.alert('Submitted', 'Your verification answer was sent to the finder.');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const confirmHandover = async () => {
    try {
      const res = await api.confirmHandover(match.id, handoverCode);
      setMatch({ ...match, ...res.match });
      Alert.alert('Recovered!', res.message);
    } catch (e: any) {
      Alert.alert('Invalid Code', e.message);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.verifyCard}>
        <Text style={styles.verifyTitle}>Ownership Verification & Handover</Text>
        <Text style={styles.privacyNote}>
          Personal contact info is masked. Coordinate safely on campus.
        </Text>

        {match.verificationQuestion ? (
          <Text style={styles.questionText}>Q: {match.verificationQuestion}</Text>
        ) : null}

        {match.verificationAnswer ? (
          <Text style={styles.answerText}>Owner Answer: {match.verificationAnswer}</Text>
        ) : null}

        {isOwner && match.status !== 'recovered' && (
          <View style={{ marginTop: 10 }}>
            <TextInput
              style={styles.input}
              placeholder="Answer finder's verification question..."
              value={answer}
              onChangeText={setAnswer}
            />
            <TouchableOpacity style={styles.btn} onPress={submitAnswer}>
              <Text style={styles.btnText}>Submit Verification Answer</Text>
            </TouchableOpacity>
            {match.handoverCode && (
              <Text style={styles.codeBanner}>
                Your Handover Code (share at pickup): {match.handoverCode}
              </Text>
            )}
          </View>
        )}

        {isFinder && match.status !== 'recovered' && (
          <View style={{ marginTop: 10 }}>
            <TextInput
              style={styles.input}
              placeholder="Enter owner's 6-digit handover code"
              keyboardType="number-pad"
              value={handoverCode}
              onChangeText={setHandoverCode}
            />
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: theme.colors.found }]}
              onPress={confirmHandover}
            >
              <Text style={styles.btnText}>Confirm Handover (+50 pts)</Text>
            </TouchableOpacity>
          </View>
        )}

        {match.status === 'recovered' && (
          <Text style={styles.recoveredBanner}>Item Recovered & Handover Confirmed!</Text>
        )}
      </View>

      <Text style={styles.chatHeader}>Masked In-App Chat</Text>
      {messages.map((m) => (
        <View
          key={m.id}
          style={[styles.bubble, m.isMine ? styles.bubbleMine : styles.bubbleOther]}
        >
          <Text style={styles.senderRole}>{m.senderRole}</Text>
          <Text style={styles.msgText}>{m.text}</Text>
        </View>
      ))}

      <View style={styles.inputRow}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="Message safely (e.g. Meet at Admin Gate at 4 PM)"
          value={msgText}
          onChangeText={setMsgText}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={sendMsg}>
          <Text style={styles.btnText}>Send</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 16 },
  verifyCard: {
    backgroundColor: '#fff',
    borderRadius: theme.radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 16,
  },
  verifyTitle: { fontSize: 16, fontWeight: '800', color: theme.colors.text },
  privacyNote: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },
  questionText: { marginTop: 10, fontWeight: '700', color: theme.colors.primary },
  answerText: { marginTop: 6, fontWeight: '600', color: theme.colors.found },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  btn: {
    marginTop: 8,
    backgroundColor: theme.colors.primary,
    paddingVertical: 10,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  codeBanner: {
    marginTop: 10,
    padding: 8,
    backgroundColor: theme.colors.primaryLight,
    color: theme.colors.primary,
    fontWeight: '800',
    textAlign: 'center',
    borderRadius: theme.radius.sm,
  },
  recoveredBanner: {
    marginTop: 10,
    padding: 10,
    backgroundColor: theme.colors.foundBg,
    color: theme.colors.found,
    fontWeight: '800',
    textAlign: 'center',
    borderRadius: theme.radius.sm,
  },
  chatHeader: { fontSize: 15, fontWeight: '700', marginBottom: 8, color: theme.colors.text },
  bubble: { padding: 10, borderRadius: theme.radius.md, marginBottom: 8, maxWidth: '85%' },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: theme.colors.primaryLight },
  bubbleOther: { alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: 1, borderColor: theme.colors.border },
  senderRole: { fontSize: 10, fontWeight: '700', color: theme.colors.textMuted },
  msgText: { fontSize: 13, color: theme.colors.text, marginTop: 2 },
  inputRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  sendBtn: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
  },
});
