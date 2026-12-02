import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listSpecies, type LotItemInput, type WoodSpecies } from '@/src/db';
import { formatCft } from '@/src/domain/math';
import { MeasurementForm } from '@/src/features/calculator/MeasurementForm';
import { useVoiceCapture, type VoiceErrorKind } from '@/src/features/voice/useVoiceCapture';
import { VoiceConfirmationSheet } from '@/src/features/voice/VoiceConfirmationSheet';
import { VoiceMicButton } from '@/src/features/voice/VoiceMicButton';
import { useLotCart } from '@/src/state/LotCartContext';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

const VOICE_NOTICE_KEYS = {
  offline: 'voice.status.offlineBanner',
  unconfigured: 'voice.status.proxyNotConfigured',
} as const;

const VOICE_ERROR_MESSAGE_KEYS: Record<VoiceErrorKind, string> = {
  permission_denied: 'voice.errors.permissionMessage',
  offline_pack_missing: 'voice.errors.offlinePackMissing',
  rate_limited: 'voice.errors.rateLimited',
  timeout: 'voice.errors.timeout',
  server_failed: 'voice.errors.serverFailed',
  speech_failed: 'voice.errors.speechFailed',
};

interface VoiceCardAction {
  testID: string;
  label: string;
  primary?: boolean;
  onPress: () => void;
}

/** Main Calculator tab screen with quick unit/language toggles, voice input, and Add-to-Lot workflow. */
export default function CalculatorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useSQLiteContext();
  const { language, unitSystem, currencyCode, colors, setLanguage, setUnitSystem } = useSettings();
  const { addItem } = useLotCart();

  const [speciesList, setSpeciesList] = useState<WoodSpecies[]>([]);
  const [lastAddedCft, setLastAddedCft] = useState<string | null>(null);
  const voice = useVoiceCapture({ unitSystem, speciesList });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void listSpecies(db)
        .then((rows) => {
          if (active) setSpeciesList(rows);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [db]),
  );

  const handleAddToLot = (item: LotItemInput) => {
    const added = addItem(item);
    setLastAddedCft(formatCft(added.volumeCft));
  };

  const renderVoiceErrorCard = () => {
    const { errorKind } = voice;
    if (!errorKind) return null;

    const isWarningTone =
      errorKind === 'permission_denied' || errorKind === 'offline_pack_missing';

    const actions: VoiceCardAction[] = [];
    if (errorKind === 'permission_denied') {
      actions.push({
        testID: 'voice-open-settings-btn',
        label: t('voice.actions.openSettings'),
        primary: true,
        onPress: () => void Linking.openSettings(),
      });
    } else if (errorKind === 'offline_pack_missing') {
      actions.push({
        testID: 'voice-download-pack-btn',
        label: t('voice.actions.downloadPack'),
        primary: true,
        onPress: () => void voice.triggerOfflineDownload(),
      });
    } else {
      actions.push({
        testID: 'voice-retry-btn',
        label: t('voice.actions.retry'),
        primary: true,
        onPress: () =>
          void (errorKind === 'speech_failed'
            ? voice.startVoiceCapture()
            : voice.retryOnlineUpload()),
      });
      if (errorKind !== 'speech_failed') {
        actions.push({
          testID: 'voice-use-offline-btn',
          label: t('voice.actions.useOffline'),
          onPress: () => void voice.switchToOfflineAfterError(),
        });
      }
    }
    actions.push({
      testID: 'voice-error-manual-btn',
      label: t('voice.actions.enterManually'),
      onPress: voice.dismissError,
    });

    return (
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.voiceCard,
          {
            backgroundColor: isWarningTone ? colors.warningSurface : colors.dangerSurface,
            borderColor: isWarningTone ? colors.warning : colors.danger,
          },
        ]}
      >
        {errorKind === 'permission_denied' ? (
          <Text style={[styles.voiceCardTitle, { color: colors.text }]}>
            {t('voice.errors.permissionTitle')}
          </Text>
        ) : null}
        <Text style={[styles.voiceCardMessage, { color: colors.text }]}>
          {t(VOICE_ERROR_MESSAGE_KEYS[errorKind])}
        </Text>
        <View style={styles.voiceCardActions}>
          {actions.map((action) => (
            <Pressable
              key={action.testID}
              testID={action.testID}
              accessibilityRole="button"
              onPress={action.onPress}
              style={[
                styles.voiceActionBtn,
                action.primary
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text
                style={[
                  styles.voiceActionText,
                  { color: action.primary ? colors.primaryText : colors.text },
                ]}
              >
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <Text style={[styles.heading, { color: colors.text }]} numberOfLines={1}>
              {t('app.name')}
            </Text>
            <View style={styles.pillGroup}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  unitSystem === 'imperial' ? t('units.imperial') : t('units.metric')
                }
                onPress={() =>
                  void setUnitSystem(unitSystem === 'imperial' ? 'metric' : 'imperial').catch(
                    () => {},
                  )
                }
                style={[
                  styles.quickPill,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.quickPillText, { color: colors.text }]}>
                  {unitSystem === 'imperial' ? t('units.imperial') : t('units.metric')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={language === 'en' ? 'Switch to Bengali' : 'Switch to English'}
                onPress={() => void setLanguage(language === 'en' ? 'bn' : 'en').catch(() => {})}
                style={[
                  styles.quickPill,
                  { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
              >
                <Text style={[styles.quickPillText, { color: colors.primaryText }]}>
                  {language === 'en' ? 'বাংলা' : 'EN'}
                </Text>
              </Pressable>
            </View>
          </View>

          <VoiceMicButton
            status={voice.status}
            elapsedSeconds={voice.elapsedSeconds}
            interimTranscript={voice.interimTranscript}
            colors={colors}
            onStart={() => void voice.startVoiceCapture()}
            onStop={() => void voice.stopVoiceCapture()}
            onCancel={() => void voice.cancelVoiceCapture()}
          />

          {voice.bannerNotice ? (
            <View
              accessibilityLiveRegion="polite"
              style={[
                styles.banner,
                { backgroundColor: colors.warningSurface, borderColor: colors.warning },
              ]}
            >
              <Text style={[styles.bannerText, { color: colors.text }]}>
                {t(VOICE_NOTICE_KEYS[voice.bannerNotice])}
              </Text>
            </View>
          ) : null}

          {renderVoiceErrorCard()}

          {lastAddedCft ? (
            <View
              accessibilityLiveRegion="polite"
              style={[
                styles.banner,
                { backgroundColor: colors.successSurface, borderColor: colors.primary },
              ]}
            >
              <Text style={[styles.bannerText, { color: colors.text }]}>
                {t('calc.feedback.addedToLot', { cft: lastAddedCft })}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setLastAddedCft(null);
                  router.push('/(tabs)/lot');
                }}
              >
                <Text style={[styles.bannerLink, { color: colors.primary }]}>
                  {t('calc.actions.viewLot')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <MeasurementForm
            unitSystem={unitSystem}
            currencyCode={currencyCode}
            language={language}
            speciesList={speciesList}
            colors={colors}
            resetDimensionsAfterSubmit
            onManageSpecies={() => router.push('/species')}
            onSubmit={handleAddToLot}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <VoiceConfirmationSheet
        visible={voice.session !== null}
        session={voice.session}
        source={voice.source}
        currencyCode={currencyCode}
        language={language}
        speciesList={speciesList}
        colors={colors}
        onConfirmItems={(items) => {
          let total = 0;
          for (const it of items) {
            total += addItem(it).volumeCft;
          }
          setLastAddedCft(formatCft(total));
          voice.dismissSession();
        }}
        onRetry={() => {
          voice.dismissSession();
          void voice.startVoiceCapture();
        }}
        onEnterManually={voice.dismissSession}
        onClose={voice.dismissSession}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: SPACING.xl * 2,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  heading: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
  },
  pillGroup: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  quickPill: {
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  bannerText: {
    flex: 1,
    marginRight: SPACING.sm,
    fontSize: 13,
    fontWeight: '600',
  },
  bannerLink: {
    fontSize: 13,
    fontWeight: '800',
  },
  voiceCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  voiceCardTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  voiceCardMessage: {
    fontSize: 13,
    fontWeight: '600',
  },
  voiceCardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  voiceActionBtn: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
