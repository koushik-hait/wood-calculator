import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  createSpecies,
  type CreateSpeciesInput,
  deleteSpecies,
  listSpecies,
  toggleSpeciesFavorite,
  updateSpecies,
  type WoodSpecies,
} from '@/src/db';
import { EditSpeciesModal } from '@/src/features/species/EditSpeciesModal';
import { SpeciesListItem } from '@/src/features/species/SpeciesListItem';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

/** Screen for managing local wood species, bilingual names, favorites, and default CFT rates. */
export default function SpeciesScreen() {
  const { t } = useTranslation();
  const db = useSQLiteContext();
  const { language, currencyCode, colors } = useSettings();

  const [speciesList, setSpeciesList] = useState<WoodSpecies[]>([]);
  const [modalMode, setModalMode] = useState<'closed' | 'create' | WoodSpecies>('closed');
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadSpecies = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    try {
      const rows = await listSpecies(db);
      if (mountedRef.current && requestId === requestIdRef.current) {
        setSpeciesList(rows);
      }
    } catch {
      // Keep previous list if read fails.
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void loadSpecies();
      return () => {
        requestIdRef.current += 1;
      };
    }, [loadSpecies]),
  );

  const editingSpecies =
    modalMode !== 'closed' && modalMode !== 'create' ? modalMode : undefined;

  const handleSaveSpecies = async (input: CreateSpeciesInput) => {
    try {
      if (modalMode === 'create') {
        await createSpecies(db, input);
      } else if (editingSpecies) {
        await updateSpecies(db, editingSpecies.id, input);
      }
      await loadSpecies();
    } catch (err) {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
      throw err;
    }
  };

  const handleToggleFavorite = async (id: number) => {
    try {
      await toggleSpeciesFavorite(db, id);
      await loadSpecies();
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    }
  };

  const handleConfirmDelete = (species: WoodSpecies) => {
    Alert.alert(t('species.confirm.deleteTitle'), t('species.confirm.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteSpecies(db, species.id);
              await loadSpecies();
            } catch {
              Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
            }
          })();
        },
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Pressable
          testID="species-add-btn"
          accessibilityRole="button"
          accessibilityLabel={t('species.actions.add')}
          onPress={() => setModalMode('create')}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.addBtnText, { color: colors.primaryText }]}>
            + {t('species.actions.add')}
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={speciesList}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={speciesList.length === 0 ? styles.emptyList : styles.list}
        renderItem={({ item }) => (
          <SpeciesListItem
            species={item}
            language={language}
            currencyCode={currencyCode}
            colors={colors}
            onToggleFavorite={() => void handleToggleFavorite(item.id)}
            onEdit={() => setModalMode(item)}
            onDelete={() => handleConfirmDelete(item)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {t('species.emptyTitle')}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
              {t('species.emptySubtitle')}
            </Text>
          </View>
        }
      />

      <EditSpeciesModal
        visible={modalMode !== 'closed'}
        title={editingSpecies ? t('species.editTitle') : t('species.addTitle')}
        initialSpecies={editingSpecies}
        currencyCode={currencyCode}
        colors={colors}
        onClose={() => setModalMode('closed')}
        onSave={handleSaveSpecies}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  addBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  list: {
    padding: SPACING.lg,
    gap: SPACING.sm,
    paddingBottom: SPACING.xl * 2,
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
