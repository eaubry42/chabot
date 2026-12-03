import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const items = [
  { name: 'Farine T45', sku: 'ALI-001', category: 'Épicerie', stock: 2, min: 10, unit: 'kg', supplier: 'Moulins du Sud' },
  { name: 'Huile d’olive', sku: 'ALI-018', category: 'Épicerie', stock: 3, min: 8, unit: 'L', supplier: 'Provence Bio' },
  { name: 'Tomates pelées', sku: 'ALI-042', category: 'Conserves', stock: 24, min: 12, unit: 'boîtes', supplier: 'Casa Italia' },
  { name: 'Serviettes 40×40', sku: 'ENT-007', category: 'Entretien', stock: 4, min: 12, unit: 'boîtes', supplier: 'Clean Service' },
  { name: 'Lessive professionnelle', sku: 'ENT-015', category: 'Entretien', stock: 18, min: 6, unit: 'L', supplier: 'Clean Service' },
  { name: 'Tasses à café', sku: 'EQU-009', category: 'Équipement', stock: 42, min: 20, unit: 'pièces', supplier: 'Hôtellerie Plus' },
];

export default function StockScreen() {
  const [query, setQuery] = useState('');
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const filtered = items.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()) || item.category.toLowerCase().includes(query.toLowerCase()));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.container, isWide && styles.containerWide]}>
        <View style={styles.header}>
          <View><Text style={styles.title}>Stocks</Text><Text style={styles.subtitle}>{items.length} articles référencés</Text></View>
          <Pressable style={styles.addButton}><Ionicons name="add" size={20} color="#FFF" /><Text style={styles.addText}>Ajouter</Text></Pressable>
        </View>

        <View style={styles.toolbar}>
          <View style={styles.search}><Ionicons name="search" size={18} color="#98A2B3" /><TextInput value={query} onChangeText={setQuery} placeholder="Rechercher un article…" placeholderTextColor="#98A2B3" style={styles.input} /></View>
          <Pressable style={styles.filter}><Ionicons name="options-outline" size={18} color="#4B5565" /><Text style={styles.filterText}>Filtres</Text></Pressable>
        </View>

        <View style={styles.tableHeader}><Text style={[styles.col, { flex: 2 }]}>Article</Text><Text style={[styles.col, { flex: 1 }]}>Catégorie</Text>{isWide && <Text style={[styles.col, { flex: 1 }]}>Fournisseur</Text>}<Text style={[styles.col, { flex: 1, textAlign: 'right' }]}>Stock</Text></View>
        <ScrollView contentContainerStyle={styles.list}>
          {filtered.map((item) => {
            const low = item.stock <= item.min;
            return (
              <Pressable key={item.sku} style={styles.row}>
                <View style={{ flex: 2, flexDirection: 'row', alignItems: 'center' }}>
                  <View style={[styles.itemIcon, low && styles.itemIconLow]}><Ionicons name="cube-outline" size={18} color={low ? '#DB7C3C' : '#176B87'} /></View>
                  <View><Text style={styles.itemName}>{item.name}</Text><Text style={styles.itemSku}>{item.sku}</Text></View>
                </View>
                <View style={{ flex: 1 }}><View style={styles.categoryBadge}><Text style={styles.categoryText}>{item.category}</Text></View></View>
                {isWide && <Text style={[styles.supplier, { flex: 1 }]}>{item.supplier}</Text>}
                <View style={{ flex: 1, alignItems: 'flex-end' }}><Text style={[styles.stock, low && styles.stockLow]}>{item.stock} {item.unit}</Text><Text style={styles.minimum}>min. {item.min}</Text></View>
              </Pressable>
            );
          })}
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
});
