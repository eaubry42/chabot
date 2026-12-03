import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';

type StockItem = {
  id: string;
  name: string;
  sku: string | null;
  quantity: number | string;
  minimum_quantity: number | string;
  unit: string;
  categories: { name: string } | null;
  suppliers: { name: string } | null;
};

export default function StockScreen() {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const { organization, session } = useAuth();
  const isWide = width >= 900;

  const loadItems = useCallback(async (isRefresh = false) => {
    if (!session || !organization) {
      setItems([]);
      setLoading(false);
      return;
    }

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    const { data, error: queryError } = await supabase
      .from('items')
      .select('id, name, sku, quantity, minimum_quantity, unit, categories:category_id(name), suppliers:supplier_id(name)')
      .eq('organization_id', organization.id)
      .order('name', { ascending: true });

    if (queryError) {
      setError(queryError.message);
      setItems([]);
    } else {
      setItems((data ?? []) as unknown as StockItem[]);
    }

    setLoading(false);
    setRefreshing(false);
  }, [organization, session]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadItems();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadItems]);

  const toNumber = (value: number | string) =>
    typeof value === 'number' ? value : Number(value) || 0;

  const filtered = items.filter((item) => {
    const search = query.trim().toLowerCase();
    if (!search) return true;
    return item.name.toLowerCase().includes(search)
      || item.sku?.toLowerCase().includes(search)
      || item.categories?.name.toLowerCase().includes(search)
      || item.suppliers?.name.toLowerCase().includes(search);
  });

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.container, isWide && styles.containerWide]}>
        <View style={styles.header}>
          <View><Text style={styles.title}>Stocks</Text><Text style={styles.subtitle}>{items.length} articles référencés</Text></View>
          <Pressable style={styles.addButton} onPress={() => {}}><Ionicons name="add" size={20} color="#FFF" /><Text style={styles.addText}>Ajouter</Text></Pressable>
        </View>

        <View style={styles.toolbar}>
          <View style={styles.search}><Ionicons name="search" size={18} color="#98A2B3" /><TextInput value={query} onChangeText={setQuery} placeholder="Rechercher un article…" placeholderTextColor="#98A2B3" style={styles.input} /></View>
          <Pressable style={styles.filter}><Ionicons name="options-outline" size={18} color="#4B5565" /><Text style={styles.filterText}>Filtres</Text></Pressable>
        </View>

        <View style={styles.tableHeader}><Text style={[styles.col, { flex: 2 }]}>Article</Text><Text style={[styles.col, { flex: 1 }]}>Catégorie</Text>{isWide && <Text style={[styles.col, { flex: 1 }]}>Fournisseur</Text>}<Text style={[styles.col, { flex: 1, textAlign: 'right' }]}>Stock</Text></View>
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadItems(true)} />}
        >
          {loading ? (
            <ActivityIndicator size="large" color="#176B87" style={{ marginTop: 20 }} />
          ) : error ? (
            <Pressable onPress={() => void loadItems()} style={styles.message}><Ionicons name="alert-circle-outline" size={20} color="#C74646" /><Text style={styles.errorText}>{error}</Text><Text style={styles.retryText}>Réessayer</Text></Pressable>
          ) : filtered.length === 0 ? (
            <Text style={styles.emptyText}>{query ? 'Aucun article ne correspond.' : 'Aucun article enregistré.'}</Text>
          ) : (
            filtered.map((item) => {
              const low = toNumber(item.quantity) <= toNumber(item.minimum_quantity);
              return (
                <Pressable key={item.id} style={styles.row}>
                  <View style={{ flex: 2, flexDirection: 'row', alignItems: 'center' }}>
                    <View style={[styles.itemIcon, low && styles.itemIconLow]}><Ionicons name="cube-outline" size={18} color={low ? '#DB7C3C' : '#176B87'} /></View>
                    <View><Text style={styles.itemName}>{item.name}</Text><Text style={styles.itemSku}>{item.sku ?? 'Sans SKU'}</Text></View>
                  </View>
                  <View style={{ flex: 1 }}><View style={styles.categoryBadge}><Text style={styles.categoryText}>{item.categories?.name ?? 'Sans catégorie'}</Text></View></View>
                  {isWide && <Text style={[styles.supplier, { flex: 1 }]}>{item.suppliers?.name ?? 'Sans fournisseur'}</Text>}
                  <View style={{ flex: 1, alignItems: 'flex-end' }}><Text style={[styles.stock, low && styles.stockLow]}>{item.quantity} {item.unit}</Text><Text style={styles.minimum}>min. {item.minimum_quantity}</Text></View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' }, container: { flex: 1, padding: 20 }, containerWide: { maxWidth: 1400, width: '100%', alignSelf: 'center', paddingHorizontal: 48 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }, title: { color: '#182230', fontSize: 26, fontWeight: '800' }, subtitle: { color: '#8A94A6', fontSize: 13, marginTop: 4 },
  addButton: { height: 44, borderRadius: 10, backgroundColor: '#176B87', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 }, addText: { color: '#FFF', fontWeight: '800', fontSize: 13 },
  toolbar: { flexDirection: 'row', gap: 10, marginBottom: 12 }, search: { flex: 1, height: 44, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E6EAF0', borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }, input: { flex: 1, color: '#182230' }, filter: { height: 44, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E6EAF0', borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 }, filterText: { color: '#4B5565', fontWeight: '700', fontSize: 12 },
  tableHeader: { height: 40, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 }, col: { color: '#8A94A6', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }, list: { paddingBottom: 100 }, row: { minHeight: 68, backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: '#EDF0F4', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginBottom: 8 },
  itemIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginRight: 10 }, itemIconLow: { backgroundColor: '#FFF1E8' }, itemName: { color: '#182230', fontWeight: '700', fontSize: 13 }, itemSku: { color: '#98A2B3', fontSize: 10, marginTop: 3 }, categoryBadge: { alignSelf: 'flex-start', backgroundColor: '#F1F3F6', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 }, categoryText: { color: '#697386', fontSize: 10, fontWeight: '700' }, supplier: { color: '#697386', fontSize: 12 }, stock: { color: '#182230', fontWeight: '800', fontSize: 13 }, stockLow: { color: '#DB7C3C' }, minimum: { color: '#98A2B3', fontSize: 10, marginTop: 3 },
  message: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF1F3', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#F5C2C7', margin: 12 },
  errorText: { color: '#C74646', fontSize: 14, flex: 1 },
  retryText: { color: '#176B87', fontWeight: '700', fontSize: 14 },
  emptyText: { textAlign: 'center', color: '#8A94A6', marginTop: 20 },
});
