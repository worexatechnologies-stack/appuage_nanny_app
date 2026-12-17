import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MapPin, Navigation } from 'lucide-react-native';
import { Colors, Radii, Spacing, Typography } from '../../theme';
import { StatusBadge } from '../ui';

export const ROOM_OPTIONS = [
  'Living Room',
  'Bedroom',
  'Kitchen',
  'Nursery / Play Area',
  'Other Area',
] as const;

interface LiveLocationCardProps {
  sessionRoom: string;
  lastUpdatedAt: string;
  locationActive?: boolean;
  compact?: boolean;
  showRoomControls?: boolean;
  onSelectRoom?: (room: string) => void;
  onPressMap?: () => void;
}

export const LiveLocationCard: React.FC<LiveLocationCardProps> = ({
  sessionRoom,
  lastUpdatedAt,
  locationActive = true,
  compact = false,
  showRoomControls = true,
  onSelectRoom,
  onPressMap,
}) => {
  const MapContainer = onPressMap ? TouchableOpacity : View;

  return (
    <View style={[styles.heroMapCard, compact && styles.heroMapCardCompact]}>
      <View style={styles.heroMapHeader}>
        <View style={styles.rowGap}>
          <Navigation size={14} color={Colors.forestDeep} />
          <Text style={Typography.label} numberOfLines={1}>
            LIVE NANNY LOCATION
          </Text>
          {locationActive ? (
            <StatusBadge compact tone="verified" label="LIVE" />
          ) : null}
        </View>
        <Text style={styles.updatedText} numberOfLines={1}>
          Updated {lastUpdatedAt}
        </Text>
      </View>

      <MapContainer
        style={[styles.heroMapCanvas, compact && styles.heroMapCanvasCompact]}
        onPress={onPressMap}
        activeOpacity={0.85}>
        <View style={[styles.markerPulse, compact && styles.markerPulseCompact]}>
          <MapPin size={compact ? 18 : 24} color={Colors.inkInverse} />
        </View>
        <Text style={Typography.bodyStrong}>
          {locationActive
            ? `GPS Active · ${sessionRoom}`
            : 'Location temporarily unavailable'}
        </Text>
        <Text style={Typography.caption}>
          Nanny-confirmed room · Stops automatically at checkout
        </Text>
      </MapContainer>

      {showRoomControls && onSelectRoom ? (
        <View style={styles.roomWrap}>
          {ROOM_OPTIONS.map(room => {
            const selected = sessionRoom === room;
            return (
              <TouchableOpacity
                key={room}
                style={[styles.roomChip, selected && styles.roomChipSelected]}
                onPress={() => onSelectRoom(room)}>
                <Text
                  style={[
                    styles.roomChipText,
                    selected && styles.roomChipTextSelected,
                  ]}>
                  {room}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  heroMapCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: Spacing.sm,
  },
  heroMapCardCompact: {
    padding: Spacing.sm,
    borderRadius: Radii.lg,
  },
  heroMapHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  updatedText: {
    ...Typography.caption,
    color: Colors.inkMuted,
    flexShrink: 0,
  },
  heroMapCanvas: {
    height: 190,
    borderRadius: Radii.lg,
    backgroundColor: Colors.softAqua,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: Spacing.md,
  },
  heroMapCanvasCompact: {
    height: 120,
    padding: Spacing.sm,
  },
  markerPulse: {
    width: 48,
    height: 48,
    borderRadius: Radii.pill,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerPulseCompact: {
    width: 38,
    height: 38,
  },
  roomWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  roomChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    backgroundColor: Colors.surface,
  },
  roomChipSelected: {
    backgroundColor: Colors.forestDeep,
    borderColor: Colors.forestDeep,
  },
  roomChipText: {
    ...Typography.caption,
    color: Colors.midnightNavy,
  },
  roomChipTextSelected: {
    color: Colors.inkInverse,
  },
});
