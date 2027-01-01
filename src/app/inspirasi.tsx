import { useCanteen } from '@/context/CanteenContext';
import {
  ExternalRecipe,
  ExternalRecipeResponse,
  fetchExternalMenuInspirations,
} from '@/services/api';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function InspirasiMenuScreen() {
  const { activeTheme } = useCanteen();
  const params = useLocalSearchParams<{ limit?: string }>();
  const requestedLimit = Number(params.limit) || 6;

  const [data, setData] = useState<ExternalRecipeResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRecipes = useCallback(() => {
    setLoading(true);
    setErrorMsg(null);

    fetchExternalMenuInspirations(requestedLimit)
      .then((res) => {
        setData(res);
      })
      .catch((err: unknown) => {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data resep eksternal.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [requestedLimit]);

  useEffect(() => {
    let cancelled = false;

    fetchExternalMenuInspirations(requestedLimit)
      .then((res) => {
        if (!cancelled) {
          setData(res);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data resep eksternal.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestedLimit]);

  const primaryColor = activeTheme?.primary || '#FF5E1E';
  const primaryDark = activeTheme?.primaryDark || '#C2410C';
  const primarySoft = activeTheme?.primarySoft || '#FFF7ED';

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Card */}
        <View style={[styles.heroCard, { backgroundColor: primarySoft, borderColor: primaryColor }]}>
          <Text style={[styles.heroBadge, { color: primaryDark }]}>
            🌐 ENDPOINT EKSTERNAL • DUMMYJSON RECIPES API
          </Text>
          <Text style={styles.heroTitle}>Inspirasi Menu Kantin Hari Ini</Text>
          <Text style={styles.heroDesc}>
            Data diambil secara asynchronous dari endpoint eksternal menggunakan fetch(), .then(), Promise.resolve(), dan Promise.reject() lalu dipetakan ke Interface TypeScript.
          </Text>

          {data && (
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.sourcePill,
                  { backgroundColor: data.source === 'external' ? '#dcfce7' : '#fef3c7' },
                ]}>
                <Text
                  style={[
                    styles.sourcePillText,
                    { color: data.source === 'external' ? '#15803d' : '#b45309' },
                  ]}>
                  {data.source === 'external' ? '● Live API Online' : '● Mode Offline Fallback'}
                </Text>
              </View>
              <Text style={styles.countText}>{data.recipes.length} rekomendasi dimuat</Text>
            </View>
          )}
        </View>

        {/* Action Navigation Buttons (demo push, back, replace) */}
        <View style={styles.navActionRow}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.navBtnSecondary}
            activeOpacity={0.8}>
            <Text style={styles.navBtnSecondaryText}>← Kembali (back)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.replace('/')}
            style={[styles.navBtnPrimary, { backgroundColor: primaryColor }]}
            activeOpacity={0.8}>
            <Text style={styles.navBtnPrimaryText}>🏠 Menu Utama (replace)</Text>
          </TouchableOpacity>
        </View>

        {/* Loading / Error / List */}
        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={primaryColor} />
            <Text style={styles.stateText}>Mengambil inspirasi menu dari API eksternal...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateBox}>
            <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
            <TouchableOpacity
              onPress={loadRecipes}
              style={[styles.retryBtn, { backgroundColor: primaryColor }]}>
              <Text style={styles.retryBtnText}>🔄 Coba Lagi</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.recipeList}>
            {(data?.recipes || []).map((recipe: ExternalRecipe) => (
              <View key={recipe.id} style={styles.recipeCard}>
                {recipe.image ? (
                  <Image source={{ uri: recipe.image }} style={styles.recipeImage} />
                ) : (
                  <View style={[styles.recipeImagePlaceholder, { backgroundColor: primarySoft }]}>
                    <Text style={{ fontSize: 28 }}>🍽️</Text>
                  </View>
                )}
                <View style={styles.recipeBody}>
                  <Text style={styles.recipeName} numberOfLines={2}>
                    {recipe.name}
                  </Text>
                  <Text style={styles.recipeMeta}>
                    {recipe.cuisine} • {recipe.difficulty} • ⭐ {recipe.rating}
                  </Text>
                  <Text style={styles.recipeTime}>
                    ⏱️ {recipe.prepTimeMinutes + recipe.cookTimeMinutes} menit • 🔥 {recipe.caloriesPerServing} kkal
                  </Text>
                  {recipe.tags.length > 0 && (
                    <View style={styles.tagsRow}>
                      {recipe.tags.slice(0, 3).map((tag) => (
                        <View key={tag} style={styles.tagChip}>
                          <Text style={styles.tagText}>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            ))}

            <TouchableOpacity
              onPress={loadRecipes}
              style={[styles.refreshBtn, { borderColor: primaryColor }]}
              activeOpacity={0.8}>
              <Text style={[styles.refreshBtnText, { color: primaryDark }]}>
                🔄 Muat Ulang Data API
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
  },
  heroCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    gap: 6,
  },
  heroBadge: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0f172a',
  },
  heroDesc: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  sourcePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  sourcePillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  countText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  navActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  navBtnSecondary: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  navBtnSecondaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  navBtnPrimary: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  navBtnPrimaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  stateBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  stateText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 13,
    color: '#b91c1c',
    fontWeight: '700',
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  recipeList: {
    gap: 12,
  },
  recipeCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  recipeImage: {
    width: 108,
    height: 112,
    backgroundColor: '#f1f5f9',
  },
  recipeImagePlaceholder: {
    width: 108,
    height: 112,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recipeBody: {
    flex: 1,
    padding: 12,
    gap: 4,
    justifyContent: 'center',
  },
  recipeName: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0f172a',
  },
  recipeMeta: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '700',
  },
  recipeTime: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 2,
  },
  tagChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#334155',
  },
  refreshBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
    ...(Platform.OS === 'web' ? { cursor: 'pointer' as any } : {}),
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
