import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface SmartKantinLogoProps {
  size?: number;
  showText?: boolean;
  lightText?: boolean;
  tagline?: string;
}

export const SmartKantinLogo: React.FC<SmartKantinLogoProps> = ({
  size = 88,
  showText = false,
  lightText = true,
  tagline,
}) => {
  const iconRadius = Math.round(size * 0.28);
  const fontSize = Math.round(size * 0.45);

  return (
    <View style={styles.container}>
      {/* Outer Glow Ring */}
      <View
        style={[
          styles.glowRing,
          {
            width: size + 16,
            height: size + 16,
            borderRadius: (size + 16) / 2,
          },
        ]}
      />

      {/* Main Brand Badge */}
      <View
        style={[
          styles.badge,
          {
            width: size,
            height: size,
            borderRadius: iconRadius,
          },
        ]}>
        <Text style={[styles.emojiIcon, { fontSize }]}>🍱</Text>
        <View style={styles.sparkleBadge}>
          <Text style={styles.sparkleText}>⚡</Text>
        </View>
      </View>

      {/* Optional Brand Typography */}
      {showText && (
        <View style={styles.textContainer}>
          <View style={styles.titleRow}>
            <Text style={[styles.titleSmart, lightText && styles.textLight]}>Smart</Text>
            <Text style={styles.titleKantin}>Kantin</Text>
          </View>
          {tagline ? (
            <Text style={[styles.tagline, lightText ? styles.taglineLight : styles.taglineDark]}>
              {tagline}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRing: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  badge: {
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 10,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    position: 'relative',
  },
  emojiIcon: {
    textAlign: 'center',
  },
  sparkleBadge: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    backgroundColor: '#FF5E1E',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
  },
  sparkleText: {
    fontSize: 12,
    color: '#ffffff',
  },
  textContainer: {
    alignItems: 'center',
    marginTop: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleSmart: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
    color: '#0f172a',
  },
  titleKantin: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
    color: '#FFDE59',
  },
  textLight: {
    color: '#ffffff',
  },
  tagline: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
    letterSpacing: 0.3,
  },
  taglineLight: {
    color: 'rgba(255, 255, 255, 0.92)',
  },
  taglineDark: {
    color: '#64748b',
  },
});

