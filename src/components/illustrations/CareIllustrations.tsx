import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { Colors } from '../../theme/colors';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface HeartbeatProps {
  width?: number;
  height?: number;
  reduceMotion?: boolean;
}

/**
 * Heartbeat-inspired continuous botanical line reveal for the Appuge brand splash.
 * Expresses "Heartbeats Wrapped With Love" without sterile medical ECG aesthetics.
 */
export const BrandHeartbeatLine: React.FC<HeartbeatProps> = ({
  width = 240,
  height = 76,
  reduceMotion = false,
}) => {
  const pathLength = 340;
  const dashOffset = useRef(
    new Animated.Value(reduceMotion ? 0 : pathLength),
  ).current;
  const glowScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) {
      dashOffset.setValue(0);
      glowScale.setValue(1);
      return;
    }

    const drawAnim = Animated.timing(dashOffset, {
      toValue: 0,
      duration: 1400,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: false,
    });

    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(glowScale, {
          toValue: 1.18,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glowScale, {
          toValue: 0.94,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    drawAnim.start();
    pulseAnim.start();

    return () => {
      drawAnim.stop();
      pulseAnim.stop();
    };
  }, [dashOffset, glowScale, reduceMotion]);

  return (
    <View style={styles.heartbeatWrap} accessibilityElementsHidden>
      <Animated.View
        style={[
          styles.pulseHalo,
          { transform: [{ scale: glowScale }] },
        ]}
      />
      <Svg width={width} height={height} viewBox="0 0 240 76">
        <Defs>
          <LinearGradient id="heartbeatGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={Colors.sage} stopOpacity="0.25" />
            <Stop offset="35%" stopColor={Colors.terracotta} stopOpacity="0.9" />
            <Stop offset="65%" stopColor={Colors.forestDeep} stopOpacity="1" />
            <Stop offset="100%" stopColor={Colors.sage} stopOpacity="0.25" />
          </LinearGradient>
        </Defs>

        {/* Subtle resting baseline */}
        <Path
          d="M 10 44 L 230 44"
          stroke={Colors.border}
          strokeWidth={1}
          strokeDasharray="3 4"
        />

        {/* Gentle organic heartbeat wave flowing into a protective cradle arc */}
        <AnimatedPath
          d="M 12 44 L 74 44 C 82 44, 86 35, 91 35 C 96 35, 98 54, 103 54 C 109 54, 114 14, 121 14 C 128 14, 132 61, 138 61 C 143 61, 147 39, 154 39 C 160 39, 165 44, 173 44 L 228 44"
          fill="none"
          stroke="url(#heartbeatGrad)"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${pathLength} ${pathLength}`}
          strokeDashoffset={dashOffset}
        />

        {/* Delicate botanical leaf buds */}
        <Path
          d="M 121 14 C 125 6, 133 6, 134 12 C 130 16, 124 16, 121 14 Z"
          fill={Colors.sagePale}
          stroke={Colors.sage}
          strokeWidth={1.2}
        />
        <Circle cx={121} cy={14} r={3} fill={Colors.terracotta} />
      </Svg>
    </View>
  );
};

/**
 * Official Appuge brand logo crest.
 */
export const BrandCrestSvg: React.FC<{ size?: number }> = ({ size = 84 }) => (
  <Image
    source={require('../../assets/appuge-logo.jpg')}
    style={{
      width: size,
      height: size,
      borderRadius: Math.round(size * 0.2),
    }}
    resizeMode="contain"
    accessibilityLabel="Appuge logo"
  />
);

/**
 * Onboarding Scene 1: Meaningful work caring for families.
 * Custom illustration of nurturing hands cradling warm morning light & botanical sprigs.
 */
export const CareHandsIllustration: React.FC<{ size?: number }> = ({ size = 230 }) => (
  <Svg width={size} height={size} viewBox="0 0 240 240">
    {/* Layered warm sanctuary backdrop */}
    <Circle cx={120} cy={120} r={96} fill={Colors.ivoryWarm} />
    <Circle cx={120} cy={112} r={74} fill={Colors.sagePale} opacity={0.7} />
    <Circle cx={120} cy={96} r={34} fill={Colors.sandPale} />
    <Circle cx={120} cy={96} r={22} fill={Colors.goldPale} />

    {/* Botanical sprigs */}
    <Path
      d="M 60 144 C 46 122, 49 92, 68 74 C 66 98, 68 120, 78 140 Z"
      fill={Colors.sage}
      opacity={0.25}
    />
    <Path
      d="M 180 144 C 194 122, 191 92, 172 74 C 174 98, 172 120, 162 140 Z"
      fill={Colors.sage}
      opacity={0.25}
    />

    {/* Sleeping baby / nurturing heart orb */}
    <Circle cx={120} cy={96} r={17} fill={Colors.terracottaPale} stroke={Colors.terracotta} strokeWidth={1.6} />
    <Path
      d="M 114 96 C 116 99, 124 99, 126 96"
      fill="none"
      stroke={Colors.forestDeep}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
    <Path
      d="M 111 89 Q 114 86 117 89 M 123 89 Q 126 86 129 89"
      fill="none"
      stroke={Colors.forest}
      strokeWidth={1.4}
      strokeLinecap="round"
    />

    {/* Left & right nurturing hands forming a protective cradle */}
    <Path
      d="M 46 154 C 66 144, 86 148, 108 164 C 122 174, 140 172, 162 158 C 174 150, 188 148, 194 154 C 182 176, 152 192, 120 192 C 88 192, 58 176, 46 154 Z"
      fill={Colors.sand}
      opacity={0.9}
    />
    <Path
      d="M 64 146 C 84 140, 102 147, 118 160 C 134 147, 156 140, 176 146"
      fill="none"
      stroke={Colors.forestDeep}
      strokeWidth={2}
      strokeLinecap="round"
    />

    {/* Gold accent star & calm breath arc */}
    <Circle cx={166} cy={68} r={4} fill={Colors.gold} opacity={0.85} />
    <Circle cx={74} cy={72} r={2.8} fill={Colors.terracotta} opacity={0.7} />
  </Svg>
);

/**
 * Onboarding Scene 2: Find verified families and suitable bookings.
 * Custom illustration of sanctuary arch, verified seal, and peaceful home rhythm.
 */
export const FamilySanctuaryIllustration: React.FC<{ size?: number }> = ({ size = 230 }) => (
  <Svg width={size} height={size} viewBox="0 0 240 240">
    <Circle cx={120} cy={120} r={96} fill={Colors.ivoryWarm} />
    {/* Sanctuary arch */}
    <Path
      d="M 56 184 L 56 106 C 56 68, 84 44, 120 44 C 156 44, 184 68, 184 106 L 184 184 Z"
      fill={Colors.ivory}
      stroke={Colors.border}
      strokeWidth={1.6}
    />
    <Path
      d="M 70 184 L 70 108 C 70 78, 92 58, 120 58 C 148 58, 170 78, 170 108 L 170 184 Z"
      fill={Colors.sagePale}
      opacity={0.65}
    />

    {/* Family / child silhouettes under roof */}
    <Path
      d="M 88 106 L 120 82 L 152 106"
      fill="none"
      stroke={Colors.forestDeep}
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx={108} cy={124} r={9} fill={Colors.forest} />
    <Path d="M 94 156 C 94 142, 122 142, 122 156 Z" fill={Colors.forest} />
    <Circle cx={134} cy={130} r={6.5} fill={Colors.terracotta} />
    <Path d="M 123 156 C 123 145, 145 145, 145 156 Z" fill={Colors.terracotta} />

    {/* Trust verification seal floating beside the home */}
    <Circle cx={170} cy={80} r={22} fill={Colors.forestDeep} />
    <Circle cx={170} cy={80} r={17} fill={Colors.ivory} />
    <Path
      d="M 162 80 L 168 86 L 179 74"
      fill="none"
      stroke={Colors.sageDeep}
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Approximate zone ring */}
    <Ellipse
      cx={120}
      cy={184}
      rx={68}
      ry={8}
      fill={Colors.sandPale}
    />
  </Svg>
);

/**
 * Onboarding Scene 3: Manage your schedule and earnings with confidence.
 * Custom illustration of editorial daily planner sheet, timepiece & calm balance.
 */
export const ScheduleCalmIllustration: React.FC<{ size?: number }> = ({ size = 230 }) => (
  <Svg width={size} height={size} viewBox="0 0 240 240">
    <Circle cx={120} cy={120} r={96} fill={Colors.ivoryWarm} />
    <Circle cx={120} cy={116} r={74} fill={Colors.sandPale} opacity={0.65} />

    {/* Editorial planner sheet */}
    <Rect
      x={64}
      y={54}
      width={112}
      height={132}
      rx={16}
      fill={Colors.ivory}
      stroke={Colors.border}
      strokeWidth={1.6}
    />
    {/* Planner header bar */}
    <Rect x={78} y={70} width={52} height={7} rx={3.5} fill={Colors.forestDeep} />
    <Rect x={78} y={83} width={84} height={3} rx={1.5} fill={Colors.border} />

    {/* Vertical timeline entries inside sheet */}
    <Path d="M 88 102 L 88 164" stroke={Colors.sageLight} strokeWidth={1.5} />
    <Circle cx={88} cy={104} r={5} fill={Colors.sage} />
    <Rect x={102} y={100} width={56} height={6} rx={3} fill={Colors.forest} />
    <Rect x={102} y={110} width={38} height={4} rx={2} fill={Colors.inkSubtle} opacity={0.5} />

    <Circle cx={88} cy={132} r={5} fill={Colors.terracotta} />
    <Rect x={102} y={128} width={60} height={6} rx={3} fill={Colors.forest} />
    <Rect x={102} y={138} width={44} height={4} rx={2} fill={Colors.inkSubtle} opacity={0.5} />

    <Circle cx={88} cy={160} r={5} fill={Colors.gold} />
    <Rect x={102} y={156} width={50} height={6} rx={3} fill={Colors.forest} />

    {/* Verified earnings emblem */}
    <G>
      <Circle cx={170} cy={156} r={24} fill={Colors.forestDeep} />
      <Circle cx={170} cy={156} r={20} fill="none" stroke={Colors.sand} strokeWidth={1.4} />
      <Path
        d="M 162 148 H 177 M 162 154 H 176 M 166 148 C 173 148, 173 158, 163 158 L 175 168"
        fill="none"
        stroke={Colors.ivory}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </G>
  </Svg>
);

/**
 * Empty state illustration: Calm sanctuary desk with tea cup, folded linen & botanical branch.
 */
export const EmptySanctuaryIllustration: React.FC<{ size?: number }> = ({ size = 160 }) => (
  <Svg width={size} height={size * 0.85} viewBox="0 0 180 152">
    <Ellipse cx={90} cy={128} rx={72} ry={12} fill={Colors.ivoryDeep} />
    <Circle cx={90} cy={72} r={54} fill={Colors.sagePale} opacity={0.65} />

    {/* Botanical branch */}
    <Path
      d="M 48 118 C 46 86, 58 58, 82 40"
      fill="none"
      stroke={Colors.sage}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
    <Path
      d="M 55 82 C 42 78, 42 64, 56 64 C 60 71, 60 78, 55 82 Z"
      fill={Colors.sage}
      opacity={0.35}
    />
    <Path
      d="M 67 60 C 62 48, 72 38, 82 46 C 80 54, 73 59, 67 60 Z"
      fill={Colors.sage}
      opacity={0.45}
    />

    {/* Folded linen & warm tea cup */}
    <Rect x={86} y={96} width={52} height={14} rx={7} fill={Colors.ivory} stroke={Colors.border} strokeWidth={1.3} />
    <Rect x={90} y={110} width={48} height={14} rx={7} fill={Colors.sandPale} stroke={Colors.sand} strokeWidth={1.2} />
    <Path
      d="M 58 98 H 86 V 114 C 86 121, 79 124, 72 124 C 65 124, 58 121, 58 114 Z"
      fill={Colors.ivory}
      stroke={Colors.forest}
      strokeWidth={1.5}
    />
    <Path
      d="M 86 102 C 92 102, 92 112, 86 112"
      fill="none"
      stroke={Colors.forest}
      strokeWidth={1.5}
      strokeLinecap="round"
    />
    {/* Gentle steam */}
    <Path
      d="M 68 88 C 66 82, 72 78, 70 72 M 77 88 C 75 82, 81 78, 79 72"
      fill="none"
      stroke={Colors.terracotta}
      strokeWidth={1.3}
      strokeLinecap="round"
      opacity={0.7}
    />
  </Svg>
);

const styles = StyleSheet.create({
  heartbeatWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pulseHalo: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.terracottaPale,
    opacity: 0.75,
  },
});
