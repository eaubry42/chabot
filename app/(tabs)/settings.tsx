import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';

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
  const [categoryCount, setCategoryCount] = useState(0);
  const [supplierCount, setSupplierCount] = useState(0);
  const [categoryVisible, setCategoryVisible] = useState(false);
  const [supplierVisible, setSupplierVisible] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierEmail, setSupplierEmail] = useState('');
  const [savingInventory, setSavingInventory] = useState(false);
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
      if (item.label === 'Catégories') return { ...item, value: String(categoryCount) };
      if (item.label === 'Fournisseurs') return { ...item, value: String(supplierCount) };
      if (item.label === 'Profil') return { ...item, value: profile?.full_name ?? user?.email ?? 'Utilisateur' };
      return item;
    }),
  }));

  const loadInventoryCounts = useCallback(async () => {
    if (!organization) {
      setCategoryCount(0);
      setSupplierCount(0);
      return;
    }

    const [categoriesResult, suppliersResult] = await Promise.all([
      supabase.from('categories').select('id', { count: 'exact', head: true }).eq('organization_id', organization.id),
      supabase.from('suppliers').select('id', { count: 'exact', head: true }).eq('organization_id', organization.id),
    ]);

    setCategoryCount(categoriesResult.count ?? 0);
    setSupplierCount(suppliersResult.count ?? 0);
  }, [organization]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadInventoryCounts();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadInventoryCounts]);

  const createCategory = async () => {
    const name = categoryName.trim();
    if (!organization) return;
    if (!name) {
      Alert.alert('Champ obligatoire', 'Indiquez le nom de la catégorie.');
      return;
    }

    setSavingInventory(true);
    const { error } = await supabase.from('categories').insert({
      name,
      organization_id: organization.id,
    });
    setSavingInventory(false);

    if (error) {
      Alert.alert('Erreur', error.message);
      return;
    }

    setCategoryName('');
    setCategoryVisible(false);
    await loadInventoryCounts();
  };

  const createSupplier = async () => {
    const name = supplierName.trim();
    const email = supplierEmail.trim();
    if (!organization) return;
    if (!name || !email) {
      Alert.alert('Champs obligatoires', 'Indiquez le nom et l’adresse email du fournisseur.');
      return;
    }

    setSavingInventory(true);
    const { error } = await supabase.from('suppliers').insert({
      name,
      email,
      organization_id: organization.id,
    });
    setSavingInventory(false);

    if (error) {
      Alert.alert('Erreur', error.message);
      return;
    }

    setSupplierName('');
    setSupplierEmail('');
    setSupplierVisible(false);
    await loadInventoryCounts();
  };

  return (
    <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={[styles.container, isWide && styles.containerWide]}>
      <Text style={styles.title}>Paramètres</Text>
      {displaySections.map((section) => <View key={section.title} style={styles.section}><Text style={styles.sectionTitle}>{section.title}</Text><View style={styles.panel}>{section.items.map((item, index) => (
        <Pressable key={item.label} onPress={() => {
          if (item.label === 'Catégories') setCategoryVisible(true);
          if (item.label === 'Fournisseurs') setSupplierVisible(true);
        }} style={[styles.row, index === section.items.length - 1 && styles.lastRow]}><View style={styles.rowIcon}><Ionicons name={item.icon as any} size={19} color="#176B87" /></View><Text style={styles.label}>{item.label}</Text><Text style={styles.value}>{item.value}</Text><Ionicons name="chevron-forward" size={18} color="#98A2B3" /></Pressable>
      ))}</View></View>)}
      <Pressable disabled={signingOut} onPress={logout} style={styles.logout}>{signingOut ? <ActivityIndicator color="#C74646" /> : <><Ionicons name="log-out-outline" size={18} color="#C74646" /><Text style={styles.logoutText}>Se déconnecter</Text></>}</Pressable>

      <Modal visible={categoryVisible} transparent animationType="slide" onRequestClose={() => setCategoryVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Nouvelle catégorie</Text>
            <Text style={styles.modalLabel}>Nom</Text>
            <TextInput value={categoryName} onChangeText={setCategoryName} placeholder="Ex. Épicerie" placeholderTextColor="#98A2B3" style={styles.modalInput} />
            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancel} onPress={() => setCategoryVisible(false)}><Text style={styles.modalCancelText}>Annuler</Text></Pressable>
              <Pressable disabled={savingInventory} style={styles.modalPrimary} onPress={() => void createCategory()}>
                {savingInventory ? <ActivityIndicator color="#FFF" /> : <Text style={styles.modalPrimaryText}>Créer</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={supplierVisible} transparent animationType="slide" onRequestClose={() => setSupplierVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Nouveau fournisseur</Text>
            <Text style={styles.modalLabel}>Nom</Text>
            <TextInput value={supplierName} onChangeText={setSupplierName} placeholder="Ex. Provence Bio" placeholderTextColor="#98A2B3" style={styles.modalInput} />
            <Text style={styles.modalLabel}>Adresse email</Text>
            <TextInput value={supplierEmail} onChangeText={setSupplierEmail} keyboardType="email-address" autoCapitalize="none" placeholder="contact@exemple.fr" placeholderTextColor="#98A2B3" style={styles.modalInput} />
            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancel} onPress={() => setSupplierVisible(false)}><Text style={styles.modalCancelText}>Annuler</Text></Pressable>
              <Pressable disabled={savingInventory} style={styles.modalPrimary} onPress={() => void createSupplier()}>
                {savingInventory ? <ActivityIndicator color="#FFF" /> : <Text style={styles.modalPrimaryText}>Créer</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView></SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' }, container: { padding: 20, paddingBottom: 100 }, containerWide: { maxWidth: 900, width: '100%', alignSelf: 'center', paddingHorizontal: 48 }, title: { color: '#182230', fontSize: 26, fontWeight: '800', marginBottom: 18 }, section: { marginBottom: 18 }, sectionTitle: { color: '#697386', fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }, panel: { backgroundColor: '#FFF', borderRadius: 14, borderWidth: 1, borderColor: '#EDF0F4', paddingHorizontal: 12 }, row: { height: 64, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F5' }, lastRow: { borderBottomWidth: 0 }, rowIcon: { width: 36, height: 36, borderRadius: 9, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginRight: 10 }, label: { flex: 1, color: '#182230', fontWeight: '700', fontSize: 13 }, value: { color: '#8A94A6', fontSize: 12, marginRight: 8 }, logout: { height: 48, borderRadius: 10, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#F0DCDC', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, logoutText: { color: '#C74646', fontWeight: '800', fontSize: 13 }, modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'center', alignItems: 'center' }, modalCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 20, width: '80%', maxWidth: 400 }, modalTitle: { color: '#182230', fontSize: 18, fontWeight: '800', marginBottom: 12 }, modalLabel: { color: '#697386', fontSize: 14, fontWeight: '600', marginBottom: 8 }, modalInput: { height: 48, borderRadius: 10, borderWidth: 1, borderColor: '#EDF0F4', paddingHorizontal: 12, fontSize: 14, color: '#182230', marginBottom: 16 }, modalActions: { flexDirection: 'row', justifyContent: 'space-between' }, modalCancel: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#F0DCDC', marginRight: 8 }, modalCancelText: { color: '#C74646', fontWeight: '800', fontSize: 14 }, modalPrimary: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, backgroundColor: '#176B87' }, modalPrimaryText: { color: '#FFF', fontWeight: '800', fontSize: 14 },
});
