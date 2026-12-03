import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';

const stats = [
  { label: 'Valeur du stock', value: '24 580 €', change: '+12 %', icon: 'wallet-outline', color: '#176B87' },
  { label: 'Articles', value: '248', change: '18 catégories', icon: 'cube-outline', color: '#2D8C72' },
  { label: 'Alertes', value: '12', change: '5 critiques', icon: 'alert-circle-outline', color: '#DB7C3C' },
  { label: 'Commandes', value: '8', change: '3 à recevoir', icon: 'receipt-outline', color: '#6558A6' },
];

const alerts = [
  { name: 'Farine T45', category: 'Épicerie', stock: '2 kg', min: '10 kg', supplier: 'Moulins du Sud' },
  { name: 'Huile olive', category: 'Épicerie', stock: '3 L', min: '8 L', supplier: 'Provence Bio' },
  { name: 'Serviettes 40×40', category: 'Entretien', stock: '4 boîtes', min: '12 boîtes', supplier: 'Clean Service' },
];

export default function Dashboard() {
  const { profile, user } = useAuth();
  const initials = profile?.full_name
    ?.split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() ?? user?.email?.slice(0, 2).toUpperCase() ?? 'US';
  const displayName = profile?.full_name?.trim().split(' ')[0] || user?.email?.split('@')[0] || 'Utilisateur';
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.container, isWide && styles.containerWide]}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>Mardi 3 décembre</Text>
            <Text style={styles.title}>Bonjour, {displayName}</Text>
          </View>
          <Pressable style={styles.avatar} accessibilityLabel="Ouvrir le profil">
            <Text style={styles.avatarText}>{initials}</Text>
          </Pressable>
        </View>

        <View style={[styles.statsGrid, isWide && styles.statsGridWide]}>
          {stats.map((item) => (
            <View key={item.label} style={[styles.statCard, isWide && styles.statCardWide]}>
              <View style={[styles.statIcon, { backgroundColor: `${item.color}12` }]}> 
                <Ionicons name={item.icon as any} size={21} color={item.color} />
              </View>
              <Text style={styles.statValue}>{item.value}</Text>
              <Text style={styles.statLabel}>{item.label}</Text>
              <Text style={[styles.statChange, { color: item.color }]}>{item.change}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.contentGrid, isWide && styles.contentGridWide]}>
          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.panelTitle}>Alertes de stock</Text>
                <Text style={styles.panelSubtitle}>Articles sous le seuil minimum</Text>
              </View>
              <Pressable style={styles.textButton}><Text style={styles.textButtonText}>Tout voir</Text></Pressable>
            </View>
            {alerts.map((item, index) => (
              <View key={item.name} style={[styles.alertRow, index === alerts.length - 1 && styles.lastRow]}>
                <View style={styles.productIcon}><Ionicons name="cube-outline" size={18} color="#176B87" /></View>
                <View style={styles.productInfo}>
                  <Text style={styles.productName}>{item.name}</Text>
                  <Text style={styles.productMeta}>{item.category} · {item.supplier}</Text>
                </View>
                <View style={styles.stockInfo}><Text style={styles.stockValue}>{item.stock}</Text><Text style={styles.stockMeta}>sur {item.min}</Text></View>
                <View style={styles.warningDot} />
              </View>
            ))}
          </View>

          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.panelTitle}>Activité récente</Text>
                <Text style={styles.panelSubtitle}>Derniers mouvements</Text>
              </View>
            </View>
            {[
              ['arrow-down-circle-outline', 'Réception de farine', 'Il y a 18 min', '+20 kg', '#2D8C72'],
              ['arrow-up-circle-outline', 'Sortie pour cuisine', 'Il y a 1 h', '−4 L', '#DB7C3C'],
              ['mail-outline', 'Commande envoyée', 'Aujourd’hui, 9:30', '3 articles', '#6558A6'],
            ].map(([icon, title, time, value, color], index) => (
              <View key={title} style={[styles.activityRow, index === 2 && styles.lastRow]}>
                <View style={[styles.activityIcon, { backgroundColor: `${color}12` }]}><Ionicons name={icon as any} size={18} color={color} /></View>
                <View style={styles.productInfo}><Text style={styles.productName}>{title}</Text><Text style={styles.productMeta}>{time}</Text></View>
                <Text style={[styles.activityValue, { color }]}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        <Pressable style={styles.primaryButton}><Ionicons name="add" size={20} color="#FFF" /><Text style={styles.primaryButtonText}>Nouvel article</Text></Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' },
  container: { padding: 20, paddingBottom: 100 },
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
  statChange: { fontSize: 12, fontWeight: '700', marginTop: 8 },
  contentGrid: { gap: 16, marginTop: 16 },
  contentGridWide: { flexDirection: 'row' },
  panel: { flex: 1, backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#EDF0F4', paddingHorizontal: 16, marginBottom: 16 },
  panelHeader: { height: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#EEF1F5' },
  panelTitle: { color: '#182230', fontSize: 16, fontWeight: '800' },
  panelSubtitle: { color: '#8A94A6', fontSize: 12, marginTop: 3 },
  textButton: { padding: 8 },
  textButtonText: { color: '#176B87', fontWeight: '700', fontSize: 12 },
  alertRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  lastRow: { borderBottomWidth: 0 },
  productIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  productInfo: { flex: 1 },
  productName: { color: '#182230', fontWeight: '700', fontSize: 13 },
  productMeta: { color: '#8A94A6', fontSize: 11, marginTop: 4 },
  stockInfo: { alignItems: 'flex-end', marginRight: 10 },
  stockValue: { color: '#182230', fontWeight: '800', fontSize: 13 },
  stockMeta: { color: '#8A94A6', fontSize: 10, marginTop: 3 },
  warningDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#DB7C3C' },
  activityRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  activityIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  activityValue: { fontWeight: '800', fontSize: 12 },
  primaryButton: { height: 48, borderRadius: 12, backgroundColor: '#176B87', alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, marginTop: 4 },
  primaryButtonText: { color: '#FFF', fontWeight: '800', fontSize: 13 },
});
