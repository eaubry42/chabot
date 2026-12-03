import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';

const sections = [
  { title: 'Organisation', items: [
    { icon: 'business-outline', label: 'Établissement', value: 'Hôtel du Parc' },
    { icon: 'people-outline', label: 'Utilisateurs', value: '6 membres' },
  ]},
  { title: 'Inventaire', items: [
    { icon: 'grid-outline', label: 'Catégories', value: '18' },
    { icon: 'business-outline', label: 'Fournisseurs', value: '12' },
    { icon: 'notifications-outline', label: 'Alertes automatiques', value: 'Activées' },
  ]},
  { title: 'Compte', items: [
    { icon: 'person-outline', label: 'Profil', value: 'Amélie Martin' },
    { icon: 'shield-checkmark-outline', label: 'Sécurité', value: 'Mot de passe' },
  ]},
];

export default function SettingsScreen() {
  const { width } = useWindowDimensions();
  const { signOut, profile, organization, user } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const isWide = width >= 900;

  const logout = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const displaySections = sections.map((section) => ({
    ...section,
    items: section.items.map((item) => {
      if (item.label === 'Établissement') return { ...item, value: organization?.name ?? 'Non configuré' };
      if (item.label === 'Profil') return { ...item, value: profile?.full_name ?? user?.email ?? 'Utilisateur' };
      return item;
    }),
  }));

  return (
    <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={[styles.container, isWide && styles.containerWide]}>
      <Text style={styles.title}>Paramètres</Text>
      {displaySections.map((section) => <View key={section.title} style={styles.section}><Text style={styles.sectionTitle}>{section.title}</Text><View style={styles.panel}>{section.items.map((item, index) => (
        <Pressable key={item.label} style={[styles.row, index === section.items.length - 1 && styles.lastRow]}><View style={styles.rowIcon}><Ionicons name={item.icon as any} size={19} color="#176B87" /></View><Text style={styles.label}>{item.label}</Text><Text style={styles.value}>{item.value}</Text><Ionicons name="chevron-forward" size={18} color="#98A2B3" /></Pressable>
      ))}</View></View>)}
      <Pressable disabled={signingOut} onPress={logout} style={styles.logout}>{signingOut ? <ActivityIndicator color="#C74646" /> : <><Ionicons name="log-out-outline" size={18} color="#C74646" /><Text style={styles.logoutText}>Se déconnecter</Text></>}</Pressable>
    </ScrollView></SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' }, container: { padding: 20, paddingBottom: 100 }, containerWide: { maxWidth: 900, width: '100%', alignSelf: 'center', paddingHorizontal: 48 }, title: { color: '#182230', fontSize: 26, fontWeight: '800', marginBottom: 18 }, section: { marginBottom: 18 }, sectionTitle: { color: '#697386', fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }, panel: { backgroundColor: '#FFF', borderRadius: 14, borderWidth: 1, borderColor: '#EDF0F4', paddingHorizontal: 12 }, row: { height: 64, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F5' }, lastRow: { borderBottomWidth: 0 }, rowIcon: { width: 36, height: 36, borderRadius: 9, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginRight: 10 }, label: { flex: 1, color: '#182230', fontWeight: '700', fontSize: 13 }, value: { color: '#8A94A6', fontSize: 12, marginRight: 8 }, logout: { height: 48, borderRadius: 10, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#F0DCDC', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, logoutText: { color: '#C74646', fontWeight: '800', fontSize: 13 },
});
