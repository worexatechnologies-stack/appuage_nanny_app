import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Star } from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';
import { EmptyStateView } from '../ui';
import { usePartner } from '../../context/PartnerContext';

interface ReviewsModalProps {
  visible: boolean;
  onClose: () => void;
}

export const ReviewsModal: React.FC<ReviewsModalProps> = ({
  visible,
  onClose,
}) => {
  const { managedBookings, performanceMetrics } = usePartner();
  const reviews = managedBookings
    .map(b => b.review)
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Close reviews">
            <ArrowLeft size={20} color={Colors.forestDeep} />
          </TouchableOpacity>
          <Text style={Typography.screenTitle}>My Reviews</Text>
          <View style={styles.backBtnSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {reviews.length === 0 ? (
            <EmptyStateView
              illustration={<Star size={36} color={Colors.champagneGold} />}
              title="No customer reviews yet"
              description="After you complete bookings, family ratings and feedback will appear here."
            />
          ) : (
            <View style={styles.stack}>
              <View style={styles.summaryCard}>
                <View style={styles.ratingRow}>
                  <Star
                    size={26}
                    color={Colors.champagneGold}
                    fill={Colors.champagneGold}
                  />
                  <Text style={styles.ratingHero}>
                    {performanceMetrics.averageRating?.toFixed(1) ?? '—'}
                  </Text>
                </View>
                <Text style={Typography.caption}>
                  Based on {reviews.length} verified family review
                  {reviews.length === 1 ? '' : 's'}
                </Text>
              </View>

              {reviews.map(rev => (
                <View key={rev.id} style={styles.reviewCard}>
                  <View style={styles.reviewTop}>
                    <Text style={Typography.bodyStrong}>
                      {rev.customerFirstName} · {rev.bookingReference}
                    </Text>
                    <View style={styles.ratingRow}>
                      <Star
                        size={14}
                        color={Colors.champagneGold}
                        fill={Colors.champagneGold}
                      />
                      <Text style={Typography.captionStrong}>
                        {rev.rating}.0
                      </Text>
                    </View>
                  </View>
                  <Text style={Typography.body}>"{rev.comment}"</Text>
                  <Text style={Typography.caption}>{rev.dateLabel}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  backBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnSpacer: {
    width: MIN_TOUCH_TARGET,
  },
  scrollContent: {
    padding: Spacing.base,
    paddingBottom: Spacing.xxxl,
  },
  stack: {
    gap: Spacing.md,
  },
  summaryCard: {
    backgroundColor: Colors.midnightNavy,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: 6,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ratingHero: {
    fontFamily: FontFamilies.serif,
    fontSize: 34,
    color: Colors.inkInverse,
  },
  reviewCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: 8,
    ...Shadows.soft,
  },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
