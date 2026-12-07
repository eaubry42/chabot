import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';

type DashboardItem = {
  id: string;
  name: string;
  quantity: number | string;
  minimum_quantity: number | string;
  unit: string;
  categories: { name: string } | null;
  suppliers: { name: string } | null;
};

type OpenOrder = { id: string; status: 'draft' | 'approved' | 'sent' };

type StockMovement = {
  id: string;
  movement_type: 'in' | 'out';
  quantity: number | string;
  note: string | null;
  created_at: string;
  items: { name: string; unit: string } | null;
};

type Stat = {
  label: string;
  value: string;
  detail: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
};

const numericValue = (value: number | string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatNumber = (value: number | string) =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(numericValue(value));

const formatDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function Dashboard() {
  const { profile, user, organization } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [items, setItems] = useState<DashboardItem[]>([]);
  const [categoryCount, setCategoryCount] = useState(0);
  const [openOrders, setOpenOrders] = useState<OpenOrder[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (refresh = false) => {
    if (!organization) {
      setItems([]);
      setCategoryCount(0);
      setOpenOrders([]);
      setMovements([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [itemsResult, categoriesResult, ordersResult, movementsResult] = await Promise.all([
        supabase
          .from('items')
          .select('id, name, quantity, minimum_quantity, unit, categories:category_id(name), suppliers:supplier_id(name)')
          .eq('organization_id', organization.id)
          .order('name', { ascending: true }),
        supabase
          .from('categories')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organization.id),
        supabase
          .from('orders')
          .select('id, status')
          .eq('organization_id', organization.id)
          .in('status', ['draft', 'approved', 'sent']),
        supabase
          .from('stock_movements')
          .select('id, movement_type, quantity, note, created_at, items:item_id(name, unit)')
          .eq('organization_id', organization.id)
          .order('created_at', { ascending: false })
          .limit(6),
      ]);

      const errorMessages = [
        itemsResult.error?.message,
        categoriesResult.error?.message,
        ordersResult.error?.message,
        movementsResult.error?.message,
      ].filter((message): message is string => Boolean(message));
      setError(errorMessages.length > 0 ? errorMessages.join('\n') : null);

      setItems((itemsResult.data ?? []) as unknown as DashboardItem[]);
      setCategoryCount(categoriesResult.count ?? 0);
      setOpenOrders((ordersResult.data ?? []) as OpenOrder[]);
      setMovements((movementsResult.data ?? []) as unknown as StockMovement[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Impossible de charger le tableau de bord.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [organization]);

  useFocusEffect(
    useCallback(() => {
      void loadDashboard();
    }, [loadDashboard])
  );

  const alertItems = useMemo(
    () => items
      .filter((item) => numericValue(item.quantity) <= numericValue(item.minimum_quantity))
      .sort((a, b) => {
        const ratio = (item: DashboardItem) => {
          const minimum = numericValue(item.minimum_quantity);
          return minimum > 0 ? numericValue(item.quantity) / minimum : 0;
        };
        return ratio(a) - ratio(b);
      }),
    [items]
  );

  const availableItemCount = items.filter((item) => numericValue(item.quantity) > 0).length;
  const criticalAlertCount = alertItems.filter((item) => numericValue(item.quantity) <= 0).length;
  const approvalCount = openOrders.filter((order) => order.status === 'draft').length;
  const sendCount = openOrders.filter((order) => order.status === 'approved').length;
  const inProgressCount = openOrders.filter((order) => order.status === 'sent').length;

  const stats: Stat[] = [
    {
      label: 'Articles',
      value: formatNumber(items.length),
      detail: `${formatNumber(categoryCount)} catégories`,
      icon: 'cube-outline',
      color: '#176B87',
    },
    {
      label: 'Références disponibles',
      value: formatNumber(availableItemCount),
      detail: `sur ${formatNumber(items.length)} articles`,
      icon: 'checkmark-circle-outline',
      color: '#2D8C72',
    },
    {
      label: 'Alertes de stock',
      value: formatNumber(alertItems.length),
      detail: `${formatNumber(criticalAlertCount)} en rupture`,
      icon: 'alert-circle-outline',
      color: '#DB7C3C',
    },
    {
      label: 'Commandes ouvertes',
      value: formatNumber(openOrders.length),
      detail: `${approvalCount} à valider · ${sendCount} à envoyer · ${inProgressCount} en cours`,
      icon: 'receipt-outline',
      color: '#6558A6',
    },
  ];

  const initials = profile?.full_name
    ?.split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() ?? user?.email?.slice(0, 2).toUpperCase() ?? 'US';
  const displayName = profile?.full_name?.trim().split(' ')[0] || user?.email?.split('@')[0] || 'Utilisateur';
  const currentDate = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const greetingDate = `${currentDate.charAt(0).toUpperCase()}${currentDate.slice(1)}`;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.container, isWide && styles.containerWide]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadDashboard(true)} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>{greetingDate}</Text>
            <Text style={styles.title}>Bonjour, {displayName}</Text>
          </View>
          <View style={styles.avatar} accessibilityLabel="Profil utilisateur">
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        </View>

        {error && (
          <Pressable style={styles.errorBanner} onPress={() => void loadDashboard()}>
            <Ionicons name="alert-circle-outline" size={19} color="#C74646" />
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.retryText}>Réessayer</Text>
          </Pressable>
        )}

        <View style={[styles.statsGrid, isWide && styles.statsGridWide]}>
          {stats.map((item) => (
            <View key={item.label} style={[styles.statCard, isWide && styles.statCardWide]}>
              <View style={[styles.statIcon, { backgroundColor: `${item.color}12` }]}>
                <Ionicons name={item.icon} size={21} color={item.color} />
              </View>
              <Text style={styles.statValue}>{loading ? '—' : item.value}</Text>
              <Text style={styles.statLabel}>{item.label}</Text>
              <Text style={[styles.statDetail, { color: item.color }]}>{loading ? 'Chargement…' : item.detail}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.contentGrid, isWide && styles.contentGridWide]}>
          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.panelTitle}>Alertes de stock</Text>
                <Text style={styles.panelSubtitle}>Articles au seuil minimum ou en dessous</Text>
              </View>
              <View style={styles.panelCount}>
                <Text style={styles.panelCountText}>{loading ? '—' : alertItems.length}</Text>
              </View>
            </View>
            {loading ? (
              <ActivityIndicator size="small" color="#176B87" style={styles.panelLoader} />
            ) : alertItems.length === 0 ? (
              <Text style={styles.emptyText}>Aucun article sous son seuil minimum.</Text>
            ) : (
              alertItems.slice(0, 5).map((item, index) => {
                const isCritical = numericValue(item.quantity) <= 0;
                return (
                  <View key={item.id} style={[styles.alertRow, index === Math.min(alertItems.length, 5) - 1 && styles.lastRow]}>
                    <View style={[styles.productIcon, isCritical && styles.productIconCritical]}>
                      <Ionicons name="cube-outline" size={18} color={isCritical ? '#C74646' : '#176B87'} />
                    </View>
                    <View style={styles.productInfo}>
                      <Text style={styles.productName}>{item.name}</Text>
                      <Text style={styles.productMeta}>
                        {item.categories?.name ?? 'Sans catégorie'} · {item.suppliers?.name ?? 'Sans fournisseur'}
                      </Text>
                    </View>
                    <View style={styles.stockInfo}>
                      <Text style={[styles.stockValue, isCritical && styles.stockValueCritical]}>
                        {formatNumber(item.quantity)} {item.unit}
                      </Text>
                      <Text style={styles.stockMeta}>min. {formatNumber(item.minimum_quantity)}</Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>

          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.panelTitle}>Mouvements récents</Text>
                <Text style={styles.panelSubtitle}>Dernières entrées et sorties de stock</Text>
              </View>
            </View>
            {loading ? (
              <ActivityIndicator size="small" color="#176B87" style={styles.panelLoader} />
            ) : movements.length === 0 ? (
              <Text style={styles.emptyText}>Aucun mouvement de stock enregistré.</Text>
            ) : movements.map((movement, index) => {
              const isIncoming = movement.movement_type === 'in';
              const color = isIncoming ? '#2D8C72' : '#DB7C3C';
              return (
                <View key={movement.id} style={[styles.activityRow, index === movements.length - 1 && styles.lastRow]}>
                  <View style={[styles.activityIcon, { backgroundColor: `${color}12` }]}>
                    <Ionicons
                      name={isIncoming ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'}
                      size={19}
                      color={color}
                    />
                  </View>
                  <View style={styles.productInfo}>
                    <Text style={styles.productName}>{movement.items?.name ?? 'Article indisponible'}</Text>
                    <Text style={styles.productMeta}>
                      {isIncoming ? 'Entrée' : 'Sortie'} · {formatDateTime(movement.created_at)}
                      {movement.note ? ` · ${movement.note}` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.activityValue, { color }]}>
                    {isIncoming ? '+' : '−'}{formatNumber(movement.quantity)} {movement.items?.unit ?? ''}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' },
  container: { flexGrow: 1, padding: 20, paddingBottom: 100 },
  containerWide: { paddingHorizontal: 48, maxWidth: 1400, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  eyebrow: { color: '#8A94A6', fontSize: 13, marginBottom: 4 },
  title: { color: '#182230', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#176B87', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFF', fontWeight: '800', fontSize: 13 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statsGridWide: { flexWrap: 'nowrap' },
  statCard: { width: '48.2%', minHeight: 150, backgroundColor: '#FFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#EDF0F4' },
  statCardWide: { width: '25%', minHeight: 154 },
  statIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  statValue: { color: '#182230', fontSize: 21, fontWeight: '800' },
  statLabel: { color: '#697386', fontSize: 12, marginTop: 3 },
  statDetail: { fontSize: 11, fontWeight: '700', lineHeight: 15, marginTop: 8 },
  contentGrid: { gap: 16, marginTop: 16 },
  contentGridWide: { flexDirection: 'row' },
  panel: { flex: 1, backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#EDF0F4', paddingHorizontal: 16, marginBottom: 16 },
  panelHeader: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderBottomWidth: 1, borderBottomColor: '#EEF1F5' },
  panelTitle: { color: '#182230', fontSize: 16, fontWeight: '800' },
  panelSubtitle: { color: '#8A94A6', fontSize: 11, marginTop: 3 },
  panelCount: { minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF1E8', paddingHorizontal: 6 },
  panelCountText: { color: '#DB7C3C', fontSize: 12, fontWeight: '800' },
  panelLoader: { marginVertical: 28 },
  emptyText: { color: '#8A94A6', fontSize: 12, lineHeight: 18, textAlign: 'center', paddingVertical: 24 },
  alertRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  lastRow: { borderBottomWidth: 0 },
  productIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  productIconCritical: { backgroundColor: '#FFF0F0' },
  productInfo: { flex: 1, minWidth: 0 },
  productName: { color: '#182230', fontWeight: '700', fontSize: 12 },
  productMeta: { color: '#8A94A6', fontSize: 10, lineHeight: 14, marginTop: 4 },
  stockInfo: { alignItems: 'flex-end', marginLeft: 8 },
  stockValue: { color: '#182230', fontWeight: '800', fontSize: 11 },
  stockValueCritical: { color: '#C74646' },
  stockMeta: { color: '#8A94A6', fontSize: 10, marginTop: 3 },
  activityRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  activityIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  activityValue: { maxWidth: 90, textAlign: 'right', fontWeight: '800', fontSize: 10, marginLeft: 8 },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, backgroundColor: '#FFF0F0', padding: 12, marginBottom: 14 },
  errorText: { flex: 1, color: '#C74646', fontSize: 12 },
  retryText: { color: '#176B87', fontWeight: '800', fontSize: 11 },
});
