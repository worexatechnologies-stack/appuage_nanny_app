import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { Colors, FontFamilies, Radii, Spacing, Typography } from '../../theme';
import { AtelierButton } from '../ui';
import { usePartner } from '../../context/PartnerContext';

const AGE_GROUP_OPTIONS = ['newborn', 'infant', 'toddler', 'child'] as const;
const CARE_TYPE_OPTIONS = [
  'Daytime',
  'Full-time',
  'Part-time',
  'Live-in',
  'Night-time',
] as const;
const DAY_OPTIONS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const DAY_MAP: Record<string, string> = {
  Mon: 'monday',
  Tue: 'tuesday',
  Wed: 'wednesday',
  Thu: 'thursday',
  Fri: 'friday',
  Sat: 'saturday',
  Sun: 'sunday',
};

interface EditNannyProfileModalProps {
  visible: boolean;
  onClose: () => void;
}

export const EditNannyProfileModal: React.FC<EditNannyProfileModalProps> = ({
  visible,
  onClose,
}) => {
  const { profile, patchNannyProfile, refreshWorkspace } = usePartner();
  const isApproved = profile?.verification.overallState === 'APPROVED';

  const [city, setCity] = useState(profile?.city || '');
  const [locality, setLocality] = useState('');
  const [pincode, setPincode] = useState('');
  const [serviceAreas, setServiceAreas] = useState(
    (profile?.serviceAreas || []).join(', '),
  );
  const [serviceRadiusKm, setServiceRadiusKm] = useState('10');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');

  const [ageGroups, setAgeGroups] = useState<string[]>(['infant', 'toddler']);
  const [careTypes, setCareTypes] = useState<string[]>(
    profile?.preferredCare || [],
  );
  const [languages, setLanguages] = useState(
    (profile?.languages || []).join(', '),
  );
  const [experienceYears, setExperienceYears] = useState('2');
  const [qualifications, setQualifications] = useState('');
  const [bio, setBio] = useState(profile?.bio || '');

  const [availableDays, setAvailableDays] = useState<string[]>([
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
  ]);
  const [availabilitySummary, setAvailabilitySummary] = useState('');
  const [availableForBookings, setAvailableForBookings] = useState(
    Boolean(profile?.isOnline),
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible && profile) {
      setCity(profile.city || '');
      setServiceAreas((profile.serviceAreas || []).join(', '));
      setCareTypes(profile.preferredCare || []);
      setLanguages((profile.languages || []).join(', '));
      setBio(profile.bio || '');
      setAvailableForBookings(Boolean(profile.isOnline));
      setErrorMsg(null);
    }
  }, [visible, profile]);

  const toggleItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    item: string,
  ) => {
    setList(prev =>
      prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item],
    );
  };

  const handleSave = async () => {
    if (saving) {
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const parsedAreas = serviceAreas
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean);
      const parsedLanguages = languages
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const parsedQuals = qualifications
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      const payload: Record<string, unknown> = {
        city: city.trim(),
        locality: locality.trim(),
        pincode: pincode.trim() || undefined,
        serviceAreas: parsedAreas,
        serviceRadiusKm: Number(serviceRadiusKm) || 10,
        ageGroups,
        careTypes,
        languages: parsedLanguages,
        experienceYears: Number(experienceYears) || 0,
        qualifications: parsedQuals,
        bio: bio.trim(),
        availableDays: availableDays.map(d => DAY_MAP[d] || d.toLowerCase()),
        availabilitySummary: availabilitySummary.trim() || undefined,
      };

      const latNum = Number(latitude);
      const lngNum = Number(longitude);
      if (latitude.trim() && longitude.trim() && !Number.isNaN(latNum) && !Number.isNaN(lngNum)) {
        payload.latitude = latNum;
        payload.longitude = lngNum;
      }

      if (isApproved) {
        payload.availableForBookings = availableForBookings;
      }

      await patchNannyProfile(payload);
      await refreshWorkspace();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save profile right now.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <Text style={Typography.sectionHeading}>Edit Profile & Service</Text>
          <TouchableOpacity onPress={onClose} accessibilityLabel="Close">
            <X size={22} color={Colors.midnightNavy} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.sectionTitle}>Location & Service Area</Text>
          <TextInput
            style={styles.input}
            value={city}
            onChangeText={setCity}
            placeholder="City (e.g. Bengaluru)"
            placeholderTextColor={Colors.inkMuted}
          />
          <TextInput
            style={styles.input}
            value={locality}
            onChangeText={setLocality}
            placeholder="Locality (e.g. Indiranagar)"
            placeholderTextColor={Colors.inkMuted}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.half]}
              value={pincode}
              onChangeText={setPincode}
              placeholder="PIN code"
              keyboardType="number-pad"
              placeholderTextColor={Colors.inkMuted}
            />
            <TextInput
              style={[styles.input, styles.half]}
              value={serviceRadiusKm}
              onChangeText={setServiceRadiusKm}
              placeholder="Radius (km)"
              keyboardType="number-pad"
              placeholderTextColor={Colors.inkMuted}
            />
          </View>
          <TextInput
            style={styles.input}
            value={serviceAreas}
            onChangeText={setServiceAreas}
            placeholder="Service areas (comma separated)"
            placeholderTextColor={Colors.inkMuted}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.half]}
              value={latitude}
              onChangeText={setLatitude}
              placeholder="Latitude (optional)"
              keyboardType="numeric"
              placeholderTextColor={Colors.inkMuted}
            />
            <TextInput
              style={[styles.input, styles.half]}
              value={longitude}
              onChangeText={setLongitude}
              placeholder="Longitude (optional)"
              keyboardType="numeric"
              placeholderTextColor={Colors.inkMuted}
            />
          </View>

          <Text style={styles.sectionTitle}>Care Details</Text>
          <Text style={styles.label}>Age Groups</Text>
          <View style={styles.chipRow}>
            {AGE_GROUP_OPTIONS.map(ag => {
              const active = ageGroups.includes(ag);
              return (
                <TouchableOpacity
                  key={ag}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleItem(ageGroups, setAgeGroups, ag)}>
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}>
                    {ag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Care Types</Text>
          <View style={styles.chipRow}>
            {CARE_TYPE_OPTIONS.map(ct => {
              const active = careTypes.includes(ct);
              return (
                <TouchableOpacity
                  key={ct}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleItem(careTypes, setCareTypes, ct)}>
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}>
                    {ct}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            style={styles.input}
            value={languages}
            onChangeText={setLanguages}
            placeholder="Languages (comma separated)"
            placeholderTextColor={Colors.inkMuted}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.half]}
              value={experienceYears}
              onChangeText={setExperienceYears}
              placeholder="Years of experience"
              keyboardType="number-pad"
              placeholderTextColor={Colors.inkMuted}
            />
            <TextInput
              style={[styles.input, styles.half]}
              value={qualifications}
              onChangeText={setQualifications}
              placeholder="Qualifications"
              placeholderTextColor={Colors.inkMuted}
            />
          </View>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={bio}
            onChangeText={setBio}
            placeholder="Short bio for parents"
            multiline
            placeholderTextColor={Colors.inkMuted}
          />

          <Text style={styles.sectionTitle}>Schedule & Availability</Text>
          <View style={styles.chipRow}>
            {DAY_OPTIONS.map(day => {
              const active = availableDays.includes(day);
              return (
                <TouchableOpacity
                  key={day}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleItem(availableDays, setAvailableDays, day)}>
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}>
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput
            style={styles.input}
            value={availabilitySummary}
            onChangeText={setAvailabilitySummary}
            placeholder="Availability summary (e.g. Mon–Fri, 8 AM – 6 PM)"
            placeholderTextColor={Colors.inkMuted}
          />

          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={Typography.bodyStrong}>Available for bookings</Text>
              <Text style={Typography.caption}>
                {isApproved
                  ? 'Show your profile to parents for new bookings.'
                  : 'Enabled only after Super Admin approval.'}
              </Text>
            </View>
            <Switch
              value={availableForBookings}
              onValueChange={setAvailableForBookings}
              disabled={!isApproved}
              trackColor={{ false: Colors.border, true: Colors.sage }}
              thumbColor={Colors.ivory}
            />
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <AtelierButton
            label={saving ? 'Saving...' : 'Save Profile'}
            onPress={handleSave}
            loading={saving}
            disabled={saving}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ivory },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  sectionTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 17,
    color: Colors.midnightNavy,
    marginTop: Spacing.sm,
  },
  label: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.inkMuted,
  },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: Colors.midnightNavy,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  half: {
    flex: 1,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipActive: {
    backgroundColor: Colors.forestDeep,
    borderColor: Colors.forestDeep,
  },
  chipText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.midnightNavy,
  },
  chipTextActive: {
    color: Colors.ivory,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  errorText: {
    fontFamily: FontFamilies.sans,
    fontSize: 13,
    color: '#C42B43',
  },
});
