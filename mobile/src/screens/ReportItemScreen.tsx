import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { api } from '../services/api';
import { theme } from '../theme';

export default function ReportItemScreen({ route, navigation }: any) {
  const initialType = route?.params?.initialType || 'lost';
  const [type, setType] = useState<'lost' | 'found'>(initialType);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Wallet & Cards');
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [distinguishingFeatures, setDistinguishingFeatures] = useState('');
  const [privateDetails, setPrivateDetails] = useState('');
  const [categories, setCategories] = useState<string[]>([
    'Wallet & Cards',
    'Electronics',
    'Keys & ID',
    'Bags & Accessories',
    'Bottles & Gear',
  ]);
  const [landmarks, setLandmarks] = useState<any[]>([]);
  const [selectedLoc, setSelectedLoc] = useState<any>({
    id: 'canteen',
    name: 'College Canteen',
    lat: 28.6139,
    lng: 77.2090,
  });
  const [imageUri, setImageUri] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getMeta()
      .then((meta) => {
        if (meta.categories) setCategories(meta.categories);
        if (meta.campusLocations) {
          setLandmarks(meta.campusLocations);
          setSelectedLoc(meta.campusLocations[0]);
        }
      })
      .catch(() => {});
  }, []);

  const pickImage = async (useCamera: boolean) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Please allow camera/gallery access.');
      return;
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ base64: true, quality: 0.4 })
      : await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.4 });
    if (!result.canceled && result.assets?.[0]) {
      setImageUri(result.assets[0].uri);
      setImageBase64(result.assets[0].base64 || '');
    }
  };

  const detectGps = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Select a campus landmark manually.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      setSelectedLoc({
        ...selectedLoc,
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        name: `${selectedLoc.name} (GPS Tagged)`,
      });
      Alert.alert('GPS Tagged', 'Current coordinates attached to report.');
    } catch {
      Alert.alert('GPS Unavailable', 'Using selected campus landmark.');
    }
  };

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert('Missing Info', 'Please enter an item name and description.');
      return;
    }
    try {
      setSubmitting(true);
      const res = await api.createReport({
        type,
        title,
        description,
        category,
        color,
        brand,
        distinguishingFeatures,
        privateDetails: type === 'found' ? privateDetails : '',
        location: selectedLoc,
        timestamp: new Date().toISOString(),
        imageData: imageBase64,
      });

      Alert.alert(
        'Report Submitted',
        res.matchesFound > 0
          ? `AI Matching Engine found ${res.matchesFound} potential match(es)! Check the Matches tab.`
          : 'Your report is live. LostLens will notify you if a match appears.',
        [{ text: 'OK', onPress: () => navigation.navigate('Matches') }]
      );
    } catch (err: any) {
      Alert.alert('Submission Failed', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.typeRow}>
        {(['lost', 'found'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[
              styles.typeBtn,
              type === t && {
                backgroundColor: t === 'lost' ? theme.colors.lost : theme.colors.found,
              },
            ]}
            onPress={() => setType(t)}
          >
            <Text style={[styles.typeText, type === t && { color: '#fff' }]}>
              {t === 'lost' ? 'Lost Item' : 'Found Item'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.photoRow}>
        <TouchableOpacity style={styles.photoBtn} onPress={() => pickImage(true)}>
          <Text style={styles.photoBtnText}>Take Photo</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.photoBtn} onPress={() => pickImage(false)}>
          <Text style={styles.photoBtnText}>Choose from Gallery</Text>
        </TouchableOpacity>
      </View>
      {imageUri ? <Image source={{ uri: imageUri }} style={styles.preview} /> : null}

      <Text style={styles.label}>Item Name *</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Black Leather Wallet"
        value={title}
        onChangeText={setTitle}
      />

      <Text style={styles.label}>Description *</Text>
      <TextInput
        style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
        multiline
        placeholder="Describe condition, contents, and where it was seen..."
        value={description}
        onChangeText={setDescription}
      />

      <Text style={styles.label}>Category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.chip, category === cat && styles.chipActive]}
            onPress={() => setCategory(cat)}
          >
            <Text style={[styles.chipText, category === cat && { color: '#fff' }]}>{cat}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.twoCol}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Color</Text>
          <TextInput style={styles.input} placeholder="Black" value={color} onChangeText={setColor} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Brand</Text>
          <TextInput style={styles.input} placeholder="Fossil" value={brand} onChangeText={setBrand} />
        </View>
      </View>

      <Text style={styles.label}>Distinguishing Characteristics</Text>
      <TextInput
        style={styles.input}
        placeholder="Scratches, stickers, keychain..."
        value={distinguishingFeatures}
        onChangeText={setDistinguishingFeatures}
      />

      {type === 'found' && (
        <View style={styles.privateBox}>
          <Text style={styles.privateTitle}>Private Verification Details (Hidden from Public)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Exact card inside, engraved initials, cash amount"
            value={privateDetails}
            onChangeText={setPrivateDetails}
          />
        </View>
      )}

      <Text style={styles.label}>Campus Location</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
        {landmarks.map((loc) => (
          <TouchableOpacity
            key={loc.id}
            style={[styles.chip, selectedLoc?.id === loc.id && styles.chipActive]}
            onPress={() => setSelectedLoc(loc)}
          >
            <Text style={[styles.chipText, selectedLoc?.id === loc.id && { color: '#fff' }]}>
              {loc.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <TouchableOpacity style={styles.gpsBtn} onPress={detectGps}>
        <Text style={styles.gpsText}>Attach Current GPS Coordinates</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.submitBtn} disabled={submitting} onPress={handleSubmit}>
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitText}>Submit & Run AI Matching</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 16 },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  typeBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
  },
  typeText: { fontWeight: '700', color: theme.colors.textMuted },
  photoRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  photoBtn: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
  },
  photoBtnText: { color: theme.colors.primary, fontWeight: '700', fontSize: 13 },
  preview: { width: '100%', height: 160, borderRadius: theme.radius.md, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', color: theme.colors.textMuted, marginTop: 10, marginBottom: 4 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: theme.colors.textMuted },
  twoCol: { flexDirection: 'row', gap: 10 },
  privateBox: {
    marginTop: 12,
    padding: 12,
    backgroundColor: theme.colors.warningBg,
    borderRadius: theme.radius.md,
  },
  privateTitle: { fontSize: 12, fontWeight: '700', color: theme.colors.warning, marginBottom: 6 },
  gpsBtn: {
    marginTop: 6,
    paddingVertical: 10,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    alignItems: 'center',
  },
  gpsText: { color: theme.colors.primary, fontWeight: '700', fontSize: 13 },
  submitBtn: {
    marginTop: 18,
    backgroundColor: theme.colors.primary,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    alignItems: 'center',
  },
  submitText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
