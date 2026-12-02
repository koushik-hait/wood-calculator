import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { RADIUS, SPACING, type ThemeColors } from '../../theme';
import type { VoiceCaptureStatus } from './useVoiceCapture';

interface VoiceMicButtonProps {
  status: VoiceCaptureStatus;
  elapsedSeconds: number;
  interimTranscript: string;
  colors: ThemeColors;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.min(99, Math.floor(seconds)));
  return `0:${s < 10 ? `0${s}` : s}`;
}

/** Voice trigger button and live recording/processing status bar for Bengali measurement dictation. */
export function VoiceMicButton({
  status,
  elapsedSeconds,
  interimTranscript,
  colors,
  onStart,
  onStop,
  onCancel,
}: VoiceMicButtonProps) {
  const { t } = useTranslation();

  if (status === 'idle') {
    return (
      <Pressable
        testID="voice-mic-btn"
        accessibilityRole="button"
        accessibilityLabel={t('voice.actions.micButton')}
        onPress={onStart}
        style={[
          styles.micCardBtn,
          { backgroundColor: colors.secondary, borderColor: colors.secondary },
        ]}
      >
        <Ionicons name="mic" size={18} color={colors.secondaryText} />
        <Text style={[styles.micBtnText, { color: colors.secondaryText }]}>
          {t('voice.actions.micButton')}
        </Text>
      </Pressable>
    );
  }

  if (status === 'processing') {
    return (
      <View
        style={[
          styles.activeBar,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={[styles.activeText, { color: colors.text }]}>
          {t('voice.status.processing')}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.activeBar,
        { backgroundColor: colors.warningSurface, borderColor: colors.warning },
      ]}
    >
      <View style={styles.activeInfo}>
        <View style={styles.statusRow}>
          <Ionicons name="radio-button-on" size={16} color={colors.danger} />
          <Text style={[styles.activeText, { color: colors.text }]}>
            {status === 'recording_online'
              ? t('voice.status.listening', { elapsed: formatTimer(elapsedSeconds) })
              : t('voice.status.listeningOffline')}
          </Text>
        </View>
        {interimTranscript ? (
          <Text style={[styles.interimText, { color: colors.textMuted }]} numberOfLines={2}>
            {interimTranscript}
          </Text>
        ) : null}
      </View>
      <View style={styles.barActions}>
        <Pressable
          testID="voice-cancel-btn"
          accessibilityRole="button"
          onPress={onCancel}
          style={[styles.barBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Text style={[styles.barBtnText, { color: colors.text }]}>{t('voice.actions.cancel')}</Text>
        </Pressable>
        <Pressable
          testID="voice-stop-btn"
          accessibilityRole="button"
          onPress={onStop}
          style={[styles.barBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
        >
          <Text style={[styles.barBtnText, { color: colors.primaryText }]}>
            {t('voice.actions.stopAndParse')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  micCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  micBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  activeBar: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  activeInfo: {
    gap: SPACING.xs,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  activeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  interimText: {
    fontSize: 13,
  },
  barActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
  },
  barBtn: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
