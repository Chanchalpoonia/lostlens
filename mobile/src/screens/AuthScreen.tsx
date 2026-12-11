import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { api, setApiBaseUrl, setAuthToken } from '../services/api';
import { theme } from '../theme';

interface AuthScreenProps {
  onAuthenticated: (user: any) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'verify'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('aarav.sharma@college.edu');
  const [password, setPassword] = useState('password123');
  const [role, setRole] = useState<'student' | 'staff'>('student');
  const [department, setDepartment] = useState('Computer Science');
  const [verificationCode, setVerificationCode] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (loginEmail = email, loginPass = password) => {
    try {
      setLoading(true);
      if (serverUrl.trim()) setApiBaseUrl(serverUrl.trim());
      const res = await api.login(loginEmail, loginPass);
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      Alert.alert('Login Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    try {
      setLoading(true);
      if (serverUrl.trim()) setApiBaseUrl(serverUrl.trim());
      const res = await api.register({ name, email, password, role, department });
      Alert.alert(
        'Verify College Email',
        `Demo verification code: ${res.demoVerificationCode}`
      );
      setVerificationCode(res.demoVerificationCode);
      setMode('verify');
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    try {
      setLoading(true);
      const res = await api.verifyEmail(email, verificationCode);
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      Alert.alert('Verification Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.brandBox}>
        <Text style={styles.logoText}>LostLens</Text>
        <Text style={styles.tagline}>Smart AI Lost & Found Campus Platform</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tab, mode === 'login' && styles.tabActive]}
            onPress={() => setMode('login')}
          >
            <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
              Login
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, mode === 'register' && styles.tabActive]}
            onPress={() => setMode('register')}
          >
            <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>
              Register
            </Text>
          </TouchableOpacity>
        </View>

        {mode === 'register' && (
          <>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Ananya Gupta"
              value={name}
              onChangeText={setName}
            />
            <Text style={styles.label}>Campus Role</Text>
            <View style={styles.roleRow}>
              {(['student', 'staff'] as const).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleChip, role === r && styles.roleChipActive]}
                  onPress={() => setRole(r)}
                >
                  <Text style={[styles.roleText, role === r && styles.roleTextActive]}>
                    {r === 'student' ? 'Student' : 'Faculty / Staff'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Department</Text>
            <TextInput
              style={styles.input}
              placeholder="Computer Science"
              value={department}
              onChangeText={setDepartment}
            />
          </>
        )}

        <Text style={styles.label}>College Email</Text>
        <TextInput
          style={styles.input}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="name@college.edu"
          value={email}
          onChangeText={setEmail}
        />

        {mode !== 'verify' && (
          <>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
            />
          </>
        )}

        {mode === 'verify' && (
          <>
            <Text style={styles.label}>6-Digit Email Verification Code</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              placeholder="123456"
              value={verificationCode}
              onChangeText={setVerificationCode}
            />
          </>
        )}

        <TouchableOpacity
          style={styles.primaryBtn}
          disabled={loading}
          onPress={() => {
            if (mode === 'login') handleLogin();
            else if (mode === 'register') handleRegister();
            else handleVerify();
          }}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryBtnText}>
              {mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Campus Account'
                : 'Verify & Continue'}
            </Text>
          )}
        </TouchableOpacity>

        <View style={styles.demoBox}>
          <Text style={styles.demoTitle}>Quick Demo Accounts</Text>
          <View style={styles.demoRow}>
            <TouchableOpacity
              style={styles.demoBtn}
              onPress={() => handleLogin('aarav.sharma@college.edu', 'password123')}
            >
              <Text style={styles.demoBtnText}>Aarav (Lost Wallet)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.demoBtn}
              onPress={() => handleLogin('priya.nair@college.edu', 'password123')}
            >
              <Text style={styles.demoBtnText}>Priya (Finder)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.demoBtn}
              onPress={() => handleLogin('rohan.verma@college.edu', 'admin123')}
            >
              <Text style={styles.demoBtnText}>Rohan (Admin)</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.label}>Optional API URL (for physical device)</Text>
        <TextInput
          style={styles.input}
          autoCapitalize="none"
          placeholder="http://192.168.1.x:4000"
          value={serverUrl}
          onChangeText={setServerUrl}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: theme.colors.bg,
    padding: 20,
    justifyContent: 'center',
  },
  brandBox: { alignItems: 'center', marginBottom: 24 },
  logoText: { fontSize: 34, fontWeight: '800', color: theme.colors.primary },
  tagline: { fontSize: 14, color: theme.colors.textMuted, marginTop: 4 },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  tabRow: { flexDirection: 'row', marginBottom: 16, gap: 8 },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.bg,
    alignItems: 'center',
  },
  tabActive: { backgroundColor: theme.colors.primary },
  tabText: { fontWeight: '600', color: theme.colors.textMuted },
  tabTextActive: { color: '#fff' },
  label: { fontSize: 12, fontWeight: '600', color: theme.colors.textMuted, marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
  },
  roleRow: { flexDirection: 'row', gap: 8 },
  roleChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
  },
  roleChipActive: { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primary },
  roleText: { color: theme.colors.textMuted, fontWeight: '600' },
  roleTextActive: { color: theme.colors.primary },
  primaryBtn: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    marginTop: 18,
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  demoBox: { marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: theme.colors.border },
  demoTitle: { fontSize: 12, fontWeight: '700', color: theme.colors.textMuted, marginBottom: 8 },
  demoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  demoBtn: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: theme.radius.sm,
  },
  demoBtnText: { color: theme.colors.primary, fontSize: 12, fontWeight: '600' },
});
