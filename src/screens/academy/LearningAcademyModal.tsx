import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Award, BookOpen, CheckCircle2, Info, X } from 'lucide-react-native';
import { Colors, FontFamilies, Radii, Spacing, Typography } from '../../theme';
import { AtelierButton, StatusBadge } from '../../components/ui';

interface LearningAcademyModalProps {
  visible: boolean;
  onClose: () => void;
}

interface AcademyCourse {
  id: string;
  category:
    | 'Newborn Care'
    | 'Infant Care'
    | 'Child Safety'
    | 'First Aid Awareness'
    | 'Cooking Skills'
    | 'Housekeeping Skills';
  title: string;
  duration: string;
  level: 'Beginner' | 'Intermediate';
  lessonsCount: number;
  disclaimer?: string;
}

const ACADEMY_COURSES: AcademyCourse[] = [
  {
    id: 'crs-newborn',
    category: 'Newborn Care',
    title: 'Safe Newborn Handling & Sleep Awareness',
    duration: '25 mins',
    level: 'Beginner',
    lessonsCount: 4,
  },
  {
    id: 'crs-infant',
    category: 'Infant Care',
    title: 'Infant Feeding & Daily Care Routines',
    duration: '30 mins',
    level: 'Beginner',
    lessonsCount: 5,
  },
  {
    id: 'crs-safety',
    category: 'Child Safety',
    title: 'Household Safety & Accident Prevention',
    duration: '20 mins',
    level: 'Beginner',
    lessonsCount: 4,
  },
  {
    id: 'crs-firstaid',
    category: 'First Aid Awareness',
    title: 'Basic First-Aid & Urgent Situation Awareness',
    duration: '35 mins',
    level: 'Intermediate',
    lessonsCount: 5,
    disclaimer:
      'Educational content does not replace certified first-aid training or professional medical qualifications.',
  },
  {
    id: 'crs-cooking',
    category: 'Cooking Skills',
    title: 'Family Meal Prep & Kitchen Hygiene',
    duration: '20 mins',
    level: 'Beginner',
    lessonsCount: 3,
  },
  {
    id: 'crs-housekeeping',
    category: 'Housekeeping Skills',
    title: 'Everyday Tidying, Laundry & Sanitation',
    duration: '20 mins',
    level: 'Beginner',
    lessonsCount: 3,
  },
];

export const LearningAcademyModal: React.FC<LearningAcademyModalProps> = ({
  visible,
  onClose,
}) => {
  const [progressMap, setProgressMap] = useState<Record<string, number>>({});

  const completedCount = ACADEMY_COURSES.filter(
    c => (progressMap[c.id] ?? 0) >= 100,
  ).length;

  const handleAdvanceCourse = (course: AcademyCourse) => {
    const current = progressMap[course.id] ?? 0;
    const next = Math.min(100, current + 50);
    setProgressMap(prev => ({ ...prev, [course.id]: next }));
    if (next === 100) {
      Alert.alert(
        'Course Completed',
        `You completed "${course.title}". Note: Appuge learning certificates are internal skill records and not government-recognised licences.`,
      );
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.rowGap}>
            <BookOpen size={20} color={Colors.midnightNavy} />
            <Text style={styles.headerTitle}>Appuge Learning Academy</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X size={20} color={Colors.midnightNavy} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.summaryCard}>
            <Text style={Typography.sectionTitle}>
              Learn new skills, build confidence and grow your career with Appuge.
            </Text>
            <View style={styles.rowBetween}>
              <Text style={Typography.caption}>
                Completed: {completedCount} / {ACADEMY_COURSES.length} courses
              </Text>
              <View style={styles.rowGap}>
                <Award size={15} color={Colors.forestDeep} />
                <Text style={[Typography.captionStrong, { color: Colors.forestDeep }]}>
                  {completedCount} Certificates
                </Text>
              </View>
            </View>
          </View>

          {ACADEMY_COURSES.map(course => {
            const pct = progressMap[course.id] ?? 0;
            const completed = pct >= 100;
            return (
              <View key={course.id} style={styles.courseCard}>
                <View style={styles.rowBetween}>
                  <Text style={Typography.label}>{course.category.toUpperCase()}</Text>
                  <StatusBadge
                    compact
                    tone={completed ? 'verified' : pct > 0 ? 'gold' : 'neutral'}
                    label={
                      completed
                        ? 'Completed'
                        : pct > 0
                          ? `${pct}% In Progress`
                          : 'Not Started'
                    }
                  />
                </View>
                <Text style={Typography.cardTitle}>{course.title}</Text>
                <Text style={Typography.caption}>
                  {course.level} · {course.duration} · {course.lessonsCount} lessons
                </Text>
                {course.disclaimer ? (
                  <View style={styles.disclaimerBox}>
                    <Info size={14} color={Colors.inkSecondary} />
                    <Text style={[Typography.caption, { flex: 1 }]}>
                      {course.disclaimer}
                    </Text>
                  </View>
                ) : null}
                {completed ? (
                  <View style={styles.rowGap}>
                    <CheckCircle2 size={16} color={Colors.forestDeep} />
                    <Text style={[Typography.captionStrong, { color: Colors.forestDeep }]}>
                      Skill Record Saved
                    </Text>
                  </View>
                ) : (
                  <AtelierButton
                    label={pct > 0 ? 'Continue Course' : 'Start Course'}
                    variant="secondary"
                    onPress={() => handleAdvanceCourse(course)}
                  />
                )}
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.coolSilver,
  },
  headerTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: Colors.midnightNavy,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softAqua,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  summaryCard: {
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: Spacing.sm,
  },
  courseCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: Spacing.xs,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: Colors.softAqua,
    padding: Spacing.sm,
    borderRadius: Radii.md,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
});
