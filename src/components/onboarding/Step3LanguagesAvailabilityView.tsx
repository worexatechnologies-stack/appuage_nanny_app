import React, { useState } from 'react';
import {
  LayoutAnimation,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Ellipse,
  Line,
  Path,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Mic,
  Plus,
  Search,
  X,
} from 'lucide-react-native';
import { PARTNER_LANGUAGES } from '../../data/constants';
import { Colors, FontFamilies, MIN_TOUCH_TARGET, Radii, Shadows, Spacing } from '../../theme';

const STEP3_COLORS = {
  forestPrimary: Colors.sage,
  forestDark: Colors.forestDeep,
  mintSoft: Colors.softAqua,
  mintLight: Colors.sageTint,
  bg: Colors.ivory,
  card: Colors.surface,
  ink: Colors.inkPrimary,
  inkSecondary: Colors.inkSecondary,
  inkMuted: Colors.inkMuted,
  border: Colors.border,
};

const WEEKDAYS_LIST = [
  { id: 'monday', label: 'Mon' },
  { id: 'tuesday', label: 'Tue' },
  { id: 'wednesday', label: 'Wed' },
  { id: 'thursday', label: 'Thu' },
  { id: 'friday', label: 'Fri' },
  { id: 'saturday', label: 'Sat' },
  { id: 'sunday', label: 'Sun' },
] as const;

export function buildAutoAvailabilitySummary(
  days: string[] = [],
  timings: string[] = [],
): string {
  const daySet = new Set(days.map(d => d.toLowerCase()));
  const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
  const isAllDays =
    daySet.size === 7;
  const isWeekdays =
    daySet.size === 5 && weekdays.every(d => daySet.has(d));
  const isWeekends =
    daySet.size === 2 && daySet.has('saturday') && daySet.has('sunday');

  let dayPart = 'Flexible days';
  if (isAllDays) {
    dayPart = 'All week';
  } else if (isWeekdays) {
    dayPart = 'Weekdays';
  } else if (isWeekends) {
    dayPart = 'Weekends';
  } else if (days.length > 0) {
    dayPart = days
      .map(d => WEEKDAYS_LIST.find(w => w.id === d)?.label || d)
      .join(', ');
  }

  const firstTiming = (timings[0] || '').trim();
  let shiftPart = 'daytime';
  if (firstTiming) {
    if (
      firstTiming.toLowerCase() === '24/7' ||
      firstTiming === '00:00-23:59'
    ) {
      shiftPart = '24/7 full-time (live-in)';
    } else {
      const startHour = Number(firstTiming.split(':')[0]);
      if (!Number.isNaN(startHour)) {
        if (startHour >= 20 || startHour < 5) {
          shiftPart = 'night shift';
        } else if (startHour >= 16) {
          shiftPart = 'evening';
        } else if (startHour >= 12) {
          shiftPart = 'afternoon';
        } else {
          shiftPart = 'daytime';
        }
      } else {
        shiftPart = firstTiming.toLowerCase();
      }
    }
  }

  return `${dayPart}, ${shiftPart}`;
}

const LanguageGlobeIllustration: React.FC = () => (
  <Svg width={96} height={74} viewBox="0 0 96 74">
    {/* Soft champagne aura */}
    <Circle cx={48} cy={38} r={30} fill="#F1F5F9" />
    {/* Globe */}
    <Circle
      cx={38}
      cy={38}
      r={18}
      fill="#EFF6FF"
      stroke={STEP3_COLORS.forestPrimary}
      strokeWidth={1.8}
    />
    <Ellipse
      cx={38}
      cy={38}
      rx={9}
      ry={18}
      fill="none"
      stroke={STEP3_COLORS.forestPrimary}
      strokeWidth={1.4}
    />
    <Line
      x1={20}
      y1={38}
      x2={56}
      y2={38}
      stroke={STEP3_COLORS.forestPrimary}
      strokeWidth={1.4}
    />
    <Path
      d="M23 29 Q38 33 53 29 M23 47 Q38 43 53 47"
      fill="none"
      stroke={STEP3_COLORS.forestPrimary}
      strokeWidth={1.3}
    />
    {/* Accent rays */}
    <Line
      x1={72}
      y1={14}
      x2={76}
      y2={9}
      stroke={STEP3_COLORS.forestPrimary}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
    <Line
      x1={80}
      y1={19}
      x2={86}
      y2={17}
      stroke={STEP3_COLORS.forestPrimary}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
    <Line
      x1={82}
      y1={26}
      x2={88}
      y2={27}
      stroke={STEP3_COLORS.forestPrimary}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
    {/* Speech bubble 1 (Aa) */}
    <Rect
      x={46}
      y={27}
      width={28}
      height={22}
      rx={11}
      fill="#FFFFFF"
      stroke="#CDE5DA"
      strokeWidth={1.4}
    />
    <SvgText
      x={60}
      y={42}
      fontSize={12}
      fontWeight="700"
      fill={STEP3_COLORS.forestPrimary}
      textAnchor="middle">
      Aa
    </SvgText>
    {/* Speech bubble 2 */}
    <Rect
      x={68}
      y={40}
      width={24}
      height={20}
      rx={10}
      fill={STEP3_COLORS.forestPrimary}
    />
    <Line
      x1={74}
      y1={47}
      x2={86}
      y2={47}
      stroke="#FFFFFF"
      strokeWidth={1.6}
      strokeLinecap="round"
    />
    <Line
      x1={74}
      y1={53}
      x2={82}
      y2={53}
      stroke="#FFFFFF"
      strokeWidth={1.6}
      strokeLinecap="round"
    />
  </Svg>
);

interface Step3Props {
  languages: string[];
  availabilityDays: string[];
  availabilityTimings: string[];
  availabilitySummary: string;
  onToggleLanguage: (lang: string) => void;
  onToggleDay: (dayId: string) => void;
  onOpenTimePicker: () => void;
  onSelectTiming?: (timing: string) => void;
  onClearLanguages?: () => void;
  onClearDays?: () => void;
}

export const Step3LanguagesAvailabilityView: React.FC<Step3Props> = ({
  languages,
  availabilityDays,
  availabilityTimings,
  availabilitySummary,
  onToggleLanguage,
  onToggleDay,
  onOpenTimePicker,
  onSelectTiming,
  onClearLanguages,
  onClearDays,
}) => {
  const [expandedPanel, setExpandedPanel] = useState<'languages' | 'days' | null>(null);
  const [langQuery, setLangQuery] = useState('');

  const filteredLanguages = PARTNER_LANGUAGES.filter(l =>
    l.toLowerCase().includes(langQuery.trim().toLowerCase()),
  );
  const rawTiming = availabilityTimings[0] || '';
  const is24x7Selected =
    rawTiming.toLowerCase() === '24/7' || rawTiming === '00:00-23:59';
  const displayTiming = is24x7Selected
    ? '24/7 · Full-time (Client place)'
    : rawTiming
      ? rawTiming.replace('-', ' - ')
      : '09:00 - 17:00';

  const computedSummary =
    availabilitySummary.trim() ||
    buildAutoAvailabilitySummary(availabilityDays, availabilityTimings);

  return (
    <View style={styles.root}>
      {/* Main Heading + Globe Illustration */}
      <View style={styles.heroRow}>
        <View style={styles.heroTextCol}>
          <Text style={styles.heroTitle}>Tell us when you're available.</Text>
        </View>
        <LanguageGlobeIllustration />
      </View>
      <Text style={styles.heroSubtitle}>
        Helps match you with comfortable households and daytime/night shifts.
      </Text>

      {/* Card 1: Spoken Languages */}
      <View style={styles.card}>
        <TouchableOpacity
          style={styles.cardHeader}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setExpandedPanel(p => (p === 'languages' ? null : 'languages'));
          }}
          activeOpacity={0.8}>
          <View style={styles.iconCircle}>
            <Mic size={18} color={STEP3_COLORS.forestPrimary} />
          </View>
          <Text numberOfLines={1} style={styles.cardTitle}>
            Spoken Languages
          </Text>
          <Text style={styles.countText}>{languages.length} selected</Text>
          {expandedPanel === 'languages' ? (
            <ChevronUp size={16} color={STEP3_COLORS.inkSecondary} />
          ) : (
            <ChevronDown size={16} color={STEP3_COLORS.inkSecondary} />
          )}
        </TouchableOpacity>

        {languages.length > 0 ? (
          <View style={styles.chipsWrap}>
            {languages.map(lang => (
              <TouchableOpacity
                key={lang}
                style={styles.mintChip}
                onPress={() => onToggleLanguage(lang)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${lang}`}>
                <Text style={styles.mintChipText}>{lang}</Text>
                <X size={14} color={STEP3_COLORS.forestPrimary} strokeWidth={2.2} />
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyHint}>No languages selected yet</Text>
        )}

        <TouchableOpacity
          style={styles.outlinedBtn}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setExpandedPanel(p => (p === 'languages' ? null : 'languages'));
          }}
          activeOpacity={0.82}
          accessibilityRole="button"
          testID="reg-languages-multiselect">
          <Plus size={16} color={STEP3_COLORS.forestPrimary} />
          <Text style={styles.outlinedBtnText}>
            {expandedPanel === 'languages' ? 'Done Adding Languages' : 'Add Language'}
          </Text>
        </TouchableOpacity>

        {expandedPanel === 'languages' ? (
          <View style={styles.inlineMenu}>
            <View style={styles.inlineSearchRow}>
              <Search size={15} color={STEP3_COLORS.inkMuted} />
              <TextInput
                value={langQuery}
                onChangeText={setLangQuery}
                placeholder="Search languages..."
                placeholderTextColor={STEP3_COLORS.inkMuted}
                style={styles.inlineSearchInput}
              />
            </View>
            {filteredLanguages.map(lang => {
              const selected = languages.includes(lang);
              return (
                <TouchableOpacity
                  key={lang}
                  style={[styles.inlineOption, selected && styles.inlineOptionSelected]}
                  onPress={() => onToggleLanguage(lang)}>
                  <Text
                    style={[
                      styles.inlineOptionText,
                      selected && { color: STEP3_COLORS.forestPrimary, fontWeight: '700' },
                    ]}>
                    {lang}
                  </Text>
                  {selected ? (
                    <Check size={16} color={STEP3_COLORS.forestPrimary} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
            <View style={styles.inlineMenuFooter}>
              {onClearLanguages ? (
                <TouchableOpacity
                  onPress={onClearLanguages}
                  disabled={languages.length === 0}
                  accessibilityRole="button">
                  <Text style={styles.clearAllText}>Clear All</Text>
                </TouchableOpacity>
              ) : <View />}
              <TouchableOpacity
                style={styles.doneBtn}
                onPress={() => setExpandedPanel(null)}
                accessibilityRole="button">
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </View>

      {/* Card 2: Available Weekdays */}
      <View style={styles.card}>
        <TouchableOpacity
          style={styles.cardHeader}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setExpandedPanel(p => (p === 'days' ? null : 'days'));
          }}
          activeOpacity={0.8}>
          <View style={styles.iconCircle}>
            <Calendar size={18} color={STEP3_COLORS.forestPrimary} />
          </View>
          <Text numberOfLines={1} style={styles.cardTitle}>
            Available Weekdays
          </Text>
          <Text style={styles.countText}>{availabilityDays.length} selected</Text>
          {expandedPanel === 'days' ? (
            <ChevronUp size={16} color={STEP3_COLORS.inkSecondary} />
          ) : (
            <ChevronDown size={16} color={STEP3_COLORS.inkSecondary} />
          )}
        </TouchableOpacity>

        <View style={styles.chipsWrap}>
          {WEEKDAYS_LIST.map(day => {
            const selected = availabilityDays.includes(day.id);
            return (
              <TouchableOpacity
                key={day.id}
                style={[styles.dayChip, selected && styles.mintChip]}
                onPress={() => onToggleDay(day.id)}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}>
                <Text
                  style={[
                    styles.dayChipText,
                    selected && styles.mintChipText,
                  ]}>
                  {day.label}
                </Text>
                {selected ? (
                  <X size={13} color={STEP3_COLORS.forestPrimary} strokeWidth={2.2} />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={styles.outlinedBtn}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setExpandedPanel(p => (p === 'days' ? null : 'days'));
          }}
          activeOpacity={0.82}
          accessibilityRole="button"
          testID="reg-weekdays-multiselect">
          <Plus size={16} color={STEP3_COLORS.forestPrimary} />
          <Text style={styles.outlinedBtnText}>
            {expandedPanel === 'days' ? 'Done Selecting Days' : 'Add More Days'}
          </Text>
        </TouchableOpacity>

        {expandedPanel === 'days' ? (
          <View style={styles.inlineMenu}>
            {WEEKDAYS_LIST.map(day => {
              const selected = availabilityDays.includes(day.id);
              return (
                <TouchableOpacity
                  key={day.id}
                  style={[styles.inlineOption, selected && styles.inlineOptionSelected]}
                  onPress={() => onToggleDay(day.id)}>
                  <Text
                    style={[
                      styles.inlineOptionText,
                      selected && { color: STEP3_COLORS.forestPrimary, fontWeight: '700' },
                    ]}>
                    {day.label}
                  </Text>
                  {selected ? (
                    <Check size={16} color={STEP3_COLORS.forestPrimary} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
            <View style={styles.inlineMenuFooter}>
              {onClearDays ? (
                <TouchableOpacity
                  onPress={onClearDays}
                  disabled={availabilityDays.length === 0}
                  accessibilityRole="button">
                  <Text style={styles.clearAllText}>Clear All</Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}
              <TouchableOpacity
                style={styles.doneBtn}
                onPress={() => setExpandedPanel(null)}
                accessibilityRole="button">
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </View>

      {/* Card 3: Availability Timings */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconCircle}>
            <Clock size={18} color={STEP3_COLORS.forestPrimary} />
          </View>
          <Text numberOfLines={1} style={styles.cardTitle}>
            Availability Timings
          </Text>
        </View>

        <TouchableOpacity
          style={styles.mintField}
          onPress={onOpenTimePicker}
          activeOpacity={0.82}
          accessibilityRole="button"
          testID="reg-timings-picker">
          <Clock size={17} color={STEP3_COLORS.forestPrimary} />
          <Text style={styles.mintFieldText}>{displayTiming}</Text>
          <ChevronDown size={18} color={STEP3_COLORS.inkSecondary} />
        </TouchableOpacity>

        {onSelectTiming ? (
          <View style={styles.chipsWrap}>
            <TouchableOpacity
              style={[styles.dayChip, is24x7Selected && styles.mintChip]}
              onPress={() =>
                onSelectTiming(is24x7Selected ? '09:00-17:00' : '24/7')
              }
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityState={{ selected: is24x7Selected }}
              testID="reg-timings-24x7-btn">
              <Text
                style={[
                  styles.dayChipText,
                  is24x7Selected && styles.mintChipText,
                ]}>
                24/7 · Full-time (Client place)
              </Text>
              {is24x7Selected ? (
                <Check size={14} color={STEP3_COLORS.forestPrimary} strokeWidth={2.4} />
              ) : null}
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {/* Card 4: Availability Summary */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconCircle}>
            <FileText size={18} color={STEP3_COLORS.forestPrimary} />
          </View>
          <Text style={styles.cardTitle}>Availability Summary</Text>
        </View>

        <View style={styles.mintField}>
          <Calendar size={17} color={STEP3_COLORS.forestPrimary} />
          <Text style={styles.mintFieldText}>{computedSummary}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    gap: Spacing.md,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  heroTextCol: {
    flex: 1,
  },
  heroTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    color: STEP3_COLORS.forestPrimary,
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    lineHeight: 20,
    color: STEP3_COLORS.inkSecondary,
    marginTop: -6,
    marginBottom: 4,
  },
  card: {
    backgroundColor: STEP3_COLORS.card,
    borderRadius: 20,
    padding: Spacing.base,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...Shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: STEP3_COLORS.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 16,
    fontWeight: '700',
    color: STEP3_COLORS.ink,
  },
  countText: {
    fontFamily: FontFamilies.sans,
    fontSize: 13,
    color: STEP3_COLORS.inkMuted,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  mintChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: STEP3_COLORS.mintSoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  mintChipText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13.5,
    fontWeight: '600',
    color: STEP3_COLORS.forestPrimary,
  },
  dayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: STEP3_COLORS.card,
    borderWidth: 1,
    borderColor: STEP3_COLORS.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  dayChipText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13.5,
    fontWeight: '600',
    color: STEP3_COLORS.inkSecondary,
  },
  emptyHint: {
    fontFamily: FontFamilies.sans,
    fontSize: 13,
    color: STEP3_COLORS.inkMuted,
  },
  outlinedBtn: {
    minHeight: MIN_TOUCH_TARGET - 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: STEP3_COLORS.border,
    backgroundColor: STEP3_COLORS.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  outlinedBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    fontWeight: '600',
    color: STEP3_COLORS.ink,
  },
  mintField: {
    minHeight: 48,
    borderRadius: Radii.md,
    backgroundColor: STEP3_COLORS.mintLight,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  mintFieldText: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    fontWeight: '600',
    color: STEP3_COLORS.ink,
  },
  inlineMenu: {
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: STEP3_COLORS.border,
    backgroundColor: STEP3_COLORS.card,
    overflow: 'hidden',
  },
  inlineSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    backgroundColor: STEP3_COLORS.bg,
    borderBottomWidth: 1,
    borderBottomColor: STEP3_COLORS.border,
  },
  inlineSearchInput: {
    flex: 1,
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: STEP3_COLORS.ink,
    paddingVertical: 2,
  },
  inlineOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: STEP3_COLORS.border,
  },
  inlineOptionSelected: {
    backgroundColor: STEP3_COLORS.mintLight,
  },
  inlineOptionText: {
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: STEP3_COLORS.ink,
  },
  inlineMenuFooter: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: STEP3_COLORS.border,
  },
  clearAllText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: STEP3_COLORS.inkSecondary,
  },
  doneBtn: {
    minHeight: 34,
    paddingHorizontal: 16,
    borderRadius: Radii.pill,
    backgroundColor: STEP3_COLORS.forestPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: Colors.inkInverse,
  },
});
