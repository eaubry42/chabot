import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const orders = [
  { id: 'CMD-0248', supplier: 'Moulins du Sud', date: '03 déc.', items: 6, total: '842,00 €', status: 'À envoyer', color: '#176B87', bg: '#EDF6F8' },
  { id: 'CMD-0247', supplier: 'Clean Service', date: '02 déc.', items: 4, total: '318,50 €', status: 'Envoyée', color: '#6558A6', bg: '#F2F0FA' },
  { id: 'CMD-0246', supplier: 'Casa Italia', date: '28 nov.', items: 8, total: '624,00 €', status: 'À recevoir', color: '#DB7C3C', bg: '#FFF1E8' },
  { id: 'CMD-0245', supplier: 'Provence Bio', date: '25 nov.', items: 5, total: '493,20 €', status: 'Reçue', color: '#2D8C72', bg: '#EAF7F2' },
];

export default function OrdersScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  return (
    <SafeAreaView style={styles.safe}><View style={[styles.container, isWide && styles.containerWide]}>
      <View style={styles.header}><View><Text style={styles.title}>Commandes</Text><Text style={styles.subtitle}>8 commandes ce mois-ci</Text></View><Pressable style={styles.addButton}><Ionicons name="add" size={20} color="#FFF" /><Text style={styles.addText}>Nouvelle</Text></Pressable></View>
      <View style={styles.tabs}><Pressable style={[styles.tab, styles.activeTab]}><Text style={styles.activeTabText}>Toutes</Text></Pressable><Pressable style={styles.tab}><Text style={styles.tabText}>À envoyer</Text></Pressable><Pressable style={styles.tab}><Text style={styles.tabText}>À recevoir</Text></Pressable></View>
      <ScrollView contentContainerStyle={styles.list}>{orders.map((order) => (
        <Pressable key={order.id} style={styles.card}>
          <View style={styles.icon}><Ionicons name="receipt-outline" size={20} color="#176B87" /></View>
          <View style={styles.info}><Text style={styles.orderId}>{order.id}</Text><Text style={styles.supplier}>{order.supplier}</Text><Text style={styles.meta}>{order.date} · {order.items} articles</Text></View>
          <View style={styles.right}><Text style={styles.total}>{order.total}</Text><View style={[styles.status, { backgroundColor: order.bg }]}><View style={[styles.statusDot, { backgroundColor: order.color }]} /><Text style={[styles.statusText, { color: order.color }]}>{order.status}</Text></View></View>
        </Pressable>
      ))}</ScrollView>
    </View></SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' }, container: { flex: 1, padding: 20 }, containerWide: { maxWidth: 1400, width: '100%', alignSelf: 'center', paddingHorizontal: 48 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }, title: { color: '#182230', fontSize: 26, fontWeight: '800' }, subtitle: { color: '#8A94A6', fontSize: 13, marginTop: 4 }, addButton: { height: 44, borderRadius: 10, backgroundColor: '#176B87', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 }, addText: { color: '#FFF', fontWeight: '800', fontSize: 13 },
  tabs: { height: 44, flexDirection: 'row', gap: 6, marginBottom: 12 }, tab: { height: 36, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' }, activeTab: { backgroundColor: '#176B87' }, activeTabText: { color: '#FFF', fontWeight: '800', fontSize: 12 }, tabText: { color: '#697386', fontWeight: '700', fontSize: 12 },
  list: { paddingBottom: 100 }, card: { minHeight: 88, backgroundColor: '#FFF', borderRadius: 14, borderWidth: 1, borderColor: '#EDF0F4', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 8 }, icon: { width: 42, height: 42, borderRadius: 11, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginRight: 12 }, info: { flex: 1 }, orderId: { color: '#176B87', fontSize: 11, fontWeight: '800' }, supplier: { color: '#182230', fontSize: 14, fontWeight: '800', marginTop: 3 }, meta: { color: '#98A2B3', fontSize: 11, marginTop: 4 }, right: { alignItems: 'flex-end' }, total: { color: '#182230', fontWeight: '800', fontSize: 14, marginBottom: 8 }, status: { height: 26, borderRadius: 13, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 5 }, statusDot: { width: 6, height: 6, borderRadius: 3 }, statusText: { fontSize: 10, fontWeight: '800' },
});
