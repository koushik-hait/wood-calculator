import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SegmentedControl } from '@/src/components/SegmentedControl';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

/** Offline preferences screen for language, theme, default units, currency, shop profile, and species rates. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const {
    hydrated,
    language,
    theme,
    unitSystem,
    currencyCode,
    shopName,
    userName,
    colors,
    setLanguage,
    setTheme,
    setUnitSystem,
    setCurrencyCode,
    setShopName,
    setUserName,
  } = useSettings();

  const [shopNameDraft, setShopNameDraft] = useState(shopName);
  const [userNameDraft, setUserNameDraft] = useState(userName);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (hydrated) {
      setShopNameDraft(shopName);
    }
  }, [hydrated, shopName]);

  useEffect(() => {
    if (hydrated) {
      setUserNameDraft(userName);
    }
  }, [hydrated, userName]);

  const profileDirty =
    shopNameDraft.trim() !== shopName || userNameDraft.trim() !== userName;
  const saveDisabled = !profileDirty || savingProfile;

  const handleSaveProfile = async () => {
    if (saveDisabled) return;
    setSavingProfile(true);
    setSavedBanner(false);
    try {
      await setShopName(shopNameDraft);
      await setUserName(userNameDraft);
      setSavedBanner(true);
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('settings.sections.language')}
          </Text>
          <SegmentedControl
            options={[
              { value: 'en' as const, label: t('settings.languages.en') },
              { value: 'bn' as const, label: t('settings.languages.bn') },
            ]}
            value={language}
            onChange={(v) => void setLanguage(v).catch(() => {})}
            colors={colors}
          />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('settings.sections.theme')}
          </Text>
          <SegmentedControl
            options={[
              { value: 'system' as const, label: t('settings.themes.system') },
              { value: 'light' as const, label: t('settings.themes.light') },
              { value: 'dark' as const, label: t('settings.themes.dark') },
            ]}
            value={theme}
            onChange={(v) => void setTheme(v).catch(() => {})}
            colors={colors}
          />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('settings.sections.units')}
          </Text>
          <SegmentedControl
            options={[
              { value: 'imperial' as const, label: t('units.imperial') },
              { value: 'metric' as const, label: t('units.metric') },
            ]}
            value={unitSystem}
            onChange={(v) => void setUnitSystem(v).catch(() => {})}
            colors={colors}
          />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('settings.sections.currency')}
          </Text>
          <SegmentedControl
            options={[
              { value: 'INR' as const, label: t('settings.currencies.INR') },
              { value: 'BDT' as const, label: t('settings.currencies.BDT') },
            ]}
            value={currencyCode}
            onChange={(v) => void setCurrencyCode(v).catch(() => {})}
            colors={colors}
          />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('settings.sections.profile')}
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('settings.profile.shopName')}
            </Text>
            <TextInput
              testID="settings-shop-name-input"
              value={shopNameDraft}
              onChangeText={(text) => {
                setShopNameDraft(text);
                if (savedBanner) setSavedBanner(false);
              }}
              placeholder={t('settings.profile.shopNamePlaceholder')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('settings.profile.shopName')}
              editable={!savingProfile}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('settings.profile.userName')}
            </Text>
            <TextInput
              testID="settings-user-name-input"
              value={userNameDraft}
              onChangeText={(text) => {
                setUserNameDraft(text);
                if (savedBanner) setSavedBanner(false);
              }}
              placeholder={t('settings.profile.userNamePlaceholder')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('settings.profile.userName')}
              editable={!savingProfile}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            />
          </View>

          <Text style={[styles.helperText, { color: colors.textMuted }]}>
            {t('settings.profile.helper')}
          </Text>

          {savedBanner ? (
            <View
              testID="settings-profile-saved-banner"
              accessibilityLiveRegion="polite"
              style={[
                styles.savedBanner,
                { backgroundColor: colors.successSurface, borderColor: colors.primary },
              ]}
            >
              <MaterialCommunityIcons
                name="check-circle-outline"
                size={18}
                color={colors.primary}
              />
              <Text style={[styles.savedBannerText, { color: colors.text }]}>
                {t('settings.profile.saved')}
              </Text>
            </View>
          ) : null}

          <Pressable
            testID="settings-save-profile-btn"
            accessibilityRole="button"
            accessibilityLabel={t('settings.profile.save')}
            accessibilityState={{ disabled: saveDisabled }}
            disabled={saveDisabled}
            onPress={() => void handleSaveProfile()}
            style={[
              styles.saveBtn,
              {
                backgroundColor: saveDisabled ? colors.surfaceMuted : colors.primary,
                opacity: saveDisabled ? 0.65 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.saveBtnText,
                { color: saveDisabled ? colors.textMuted : colors.primaryText },
              ]}
            >
              {t('settings.profile.save')}
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('settings.sections.species')}
          </Text>
          <Pressable
            testID="settings-manage-species-btn"
            accessibilityRole="button"
            accessibilityLabel={t('settings.speciesNav.title')}
            accessibilityHint={t('settings.speciesNav.subtitle')}
            onPress={() => router.push('/species')}
            style={({ pressed }) => [
              styles.navRow,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <MaterialCommunityIcons name="tree-outline" size={22} color={colors.primary} />
            <View style={styles.navTextCol}>
              <Text style={[styles.navTitle, { color: colors.text }]}>
                {t('settings.speciesNav.title')}
              </Text>
              <Text style={[styles.navSubtitle, { color: colors.textMuted }]}>
                {t('settings.speciesNav.subtitle')}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
          </Pressable>
        </View>

        <Text style={[styles.footer, { color: colors.textMuted }]}>{t('settings.footer')}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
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
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: SPACING.xs,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 17,
  },
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  savedBannerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  saveBtn: {
    minHeight: 46,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  navTextCol: {
    flex: 1,
    gap: 2,
  },
  navTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  navSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: SPACING.sm,
    lineHeight: 18,
  },
});
