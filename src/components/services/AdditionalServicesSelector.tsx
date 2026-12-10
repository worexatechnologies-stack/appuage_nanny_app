import React from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { ChefHat, Home } from 'lucide-react-native';
import { Colors, Radii, Spacing, Typography } from '../../theme';
import { AdditionalServicesProfile } from '../../types/domain';

interface AdditionalServicesSelectorProps {
  value: AdditionalServicesProfile;
  onChange: (next: AdditionalServicesProfile) => void;
}

export const AdditionalServicesSelector: React.FC<
  AdditionalServicesSelectorProps
> = ({ value, onChange }) => {
  const cooking = value.cookingAssistance ?? { enabled: false };
  const housekeeping = value.lightHousekeeping ?? { enabled: false };

  const updateCooking = (patch: Partial<typeof cooking>) => {
    onChange({
      ...value,
      cookingAssistance: { ...cooking, ...patch },
    });
  };

  const updateHousekeeping = (patch: Partial<typeof housekeeping>) => {
    onChange({
      ...value,
      lightHousekeeping: { ...housekeeping, ...patch },
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.promoBanner}>
        <Text style={Typography.captionStrong}>
          Earn more with additional services.
        </Text>
        <Text style={Typography.caption}>
          These services are optional. You can update your preferences later.
        </Text>
      </View>

      {/* Service 1: Cooking Assistance */}
      <View style={[styles.card, cooking.enabled && styles.cardSelected]}>
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <ChefHat size={18} color={Colors.midnightNavy} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={Typography.cardTitle}>Cooking Assistance</Text>
            <Text style={Typography.caption}>
              Basic meal preparation and cooking for the family.
            </Text>
          </View>
          <Switch
            value={cooking.enabled}
            onValueChange={enabled => updateCooking({ enabled })}
            trackColor={{ false: Colors.coolSilver, true: Colors.midnightNavy }}
          />
        </View>

        {cooking.enabled ? (
          <View style={styles.detailsStack}>
            <TextInput
              style={styles.input}
              value={cooking.experience || ''}
              onChangeText={experience => updateCooking({ experience })}
              placeholder="Cooking experience (optional, e.g. 2 years)"
              placeholderTextColor={Colors.inkSubtle}
            />
            <TextInput
              style={styles.input}
              value={cooking.details || ''}
              onChangeText={details => updateCooking({ details })}
              placeholder="Types of meals comfortable preparing (e.g. home meals, baby food)"
              placeholderTextColor={Colors.inkSubtle}
            />
            <TextInput
              style={styles.input}
              value={cooking.notes || ''}
              onChangeText={notes => updateCooking({ notes })}
              placeholder="Optional additional notes"
              placeholderTextColor={Colors.inkSubtle}
            />
          </View>
        ) : null}
      </View>

      {/* Service 2: Light Housekeeping */}
      <View style={[styles.card, housekeeping.enabled && styles.cardSelected]}>
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <Home size={18} color={Colors.midnightNavy} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={Typography.cardTitle}>Light Housekeeping</Text>
            <Text style={Typography.caption}>
              Basic household cleaning, tidying and everyday housekeeping assistance.
            </Text>
          </View>
          <Switch
            value={housekeeping.enabled}
            onValueChange={enabled => updateHousekeeping({ enabled })}
            trackColor={{ false: Colors.coolSilver, true: Colors.midnightNavy }}
          />
        </View>

        {housekeeping.enabled ? (
          <View style={styles.detailsStack}>
            <TextInput
              style={styles.input}
              value={housekeeping.experience || ''}
              onChangeText={experience => updateHousekeeping({ experience })}
              placeholder="Housekeeping experience (optional)"
              placeholderTextColor={Colors.inkSubtle}
            />
            <TextInput
              style={styles.input}
              value={housekeeping.details || ''}
              onChangeText={details => updateHousekeeping({ details })}
              placeholder="Tasks comfortable performing (e.g. tidying, dishes, laundry)"
              placeholderTextColor={Colors.inkSubtle}
            />
            <TextInput
              style={styles.input}
              value={housekeeping.notes || ''}
              onChangeText={notes => updateHousekeeping({ notes })}
              placeholder="Optional additional notes"
              placeholderTextColor={Colors.inkSubtle}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  promoBanner: {
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: 2,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: Spacing.sm,
  },
  cardSelected: {
    borderColor: Colors.midnightNavy,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softAqua,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsStack: {
    gap: Spacing.xs,
    paddingTop: Spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    color: Colors.midnightNavy,
    backgroundColor: Colors.surface,
  },
});
