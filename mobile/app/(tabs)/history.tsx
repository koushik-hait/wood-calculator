import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { listLots, type LotRecord } from '@/src/db';
import { LotHistoryCard } from '@/src/features/history/LotHistoryCard';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

/** Saved lots history screen with live search by title, customer, or date. */
export default function HistoryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useSQLiteContext();
  const { colors } = useSettings();

  const [query, setQuery] = useState('');
  const [lots, setLots] = useState<LotRecord[]>([]);
  const requestIdRef = useRef(0);

  const loadLots = useCallback(
    async (searchText: string, isActive: () => boolean) => {
      const requestId = ++requestIdRef.current;
      try {
        const rows = await listLots(db, searchText.trim() ? { query: searchText } : {});
        if (isActive() && requestId === requestIdRef.current) {
          setLots(rows);
        }
      } catch {
        // Ignore transient SQLite read failures to avoid unhandled promise rejections.
      }
    },
    [db],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadLots(query, () => active);
      return () => {
        active = false;
      };
    }, [loadLots, query]),
  );

  const hasQuery = query.trim().length > 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <MaterialCommunityIcons name="magnify" size={20} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('history.searchPlaceholder')}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t('history.searchPlaceholder')}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {hasQuery ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.clear')}
              onPress={() => setQuery('')}
              hitSlop={8}
            >
              <MaterialCommunityIcons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <FlatList
        data={lots}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={lots.length === 0 ? styles.emptyList : styles.list}
        renderItem={({ item }) => (
          <LotHistoryCard
            lot={item}
            colors={colors}
            onPress={() => router.push({ pathname: '/lot/[id]', params: { id: String(item.id) } })}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {hasQuery ? t('history.noResultsTitle') : t('history.emptyTitle')}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
              {hasQuery ? t('history.noResultsSubtitle') : t('history.emptySubtitle')}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  searchWrap: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    minHeight: 46,
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  list: {
    padding: SPACING.lg,
    paddingTop: SPACING.sm,
    gap: SPACING.sm,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  emptyBox: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
