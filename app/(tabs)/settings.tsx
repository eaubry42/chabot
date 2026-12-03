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

type OrganizationMember = {
  id: string;
  organization_id: string | null;
  full_name: string | null;
  role: 'admin' | 'member';
};

type InventoryOption = { id: string; name: string };
type SupplierOption = InventoryOption & { email: string };

export default function SettingsScreen() {
  const { width } = useWindowDimensions();
  const { signOut, profile, organization, user } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [categoryCount, setCategoryCount] = useState(0);
  const [supplierCount, setSupplierCount] = useState(0);
  const [memberCount, setMemberCount] = useState(0);
  const [categoryVisible, setCategoryVisible] = useState(false);
  const [supplierVisible, setSupplierVisible] = useState(false);
  const [membersVisible, setMembersVisible] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierEmail, setSupplierEmail] = useState('');
  const [savingInventory, setSavingInventory] = useState(false);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [categories, setCategories] = useState<InventoryOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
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
      if (item.label === 'Utilisateurs') return { ...item, value: `${memberCount} membre${memberCount > 1 ? 's' : ''}` };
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
      setCategories([]);
      setSuppliers([]);
      return;
    }

    const [categoriesResult, suppliersResult] = await Promise.all([
      supabase.from('categories').select('id, name').eq('organization_id', organization.id).order('name'),
      supabase.from('suppliers').select('id, name, email').eq('organization_id', organization.id).order('name'),
    ]);

    setCategories((categoriesResult.data ?? []) as InventoryOption[]);
    setSuppliers((suppliersResult.data ?? []) as SupplierOption[]);
    setCategoryCount(categoriesResult.data?.length ?? 0);
    setSupplierCount(suppliersResult.data?.length ?? 0);

    if (categoriesResult.error) Alert.alert('Erreur', categoriesResult.error.message);
    if (suppliersResult.error) Alert.alert('Erreur', suppliersResult.error.message);
  }, [organization]);

  const loadMembers = useCallback(async (showModal = false) => {
    if (!organization) {
      setMemberCount(0);
      setMembers([]);
      return;
    }

    if (showModal) setLoadingMembers(true);

    const currentMember: OrganizationMember | null = user
      ? {
          id: user.id,
          organization_id: organization.id,
          full_name: profile?.full_name
            ?? (typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : null),
          role: profile?.role ?? (organization.owner_id === user.id ? 'admin' : 'member'),
        }
      : null;

    const { data, error } = await supabase
      .from('profiles')
      .select('id, organization_id, full_name, role')
      .eq('organization_id', organization.id)
      .order('full_name', { ascending: true });

    let nextMembers = (data ?? []) as OrganizationMember[];

    if (error) {
      if (showModal) Alert.alert('Erreur', error.message);
      nextMembers = currentMember ? [currentMember] : [];
    } else if (currentMember) {
      nextMembers = nextMembers.filter((member) => member.id !== currentMember.id);
      nextMembers = [...nextMembers, currentMember];
    }

    nextMembers.sort((a, b) =>
      (a.full_name ?? '').localeCompare(b.full_name ?? '', 'fr', { sensitivity: 'base' })
    );

    setMembers(nextMembers);
    setMemberCount(nextMembers.length);
    setLoadingMembers(false);
  }, [organization, profile, user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadInventoryCounts();
      void loadMembers();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadInventoryCounts, loadMembers]);

  const getOrganizationId = async () => {
    if (organization?.id) return organization.id;

    const { data, error } = await supabase.rpc('ensure_current_profile');
    if (error) throw error;

    if (typeof data === 'string') return data;

    throw new Error('Aucune organisation associée à votre compte. Veuillez vous reconnecter.');
  };

  const createCategory = async () => {
    const name = categoryName.trim();
    if (!name) {
      Alert.alert('Champ obligatoire', 'Indiquez le nom de la catégorie.');
      return;
    }

    setSavingInventory(true);
    try {
      const organizationId = await getOrganizationId();
      const { error } = await supabase.from('categories').insert({
        name,
        organization_id: organizationId,
      });

      if (error) throw error;

      setCategoryName('');
      setCategoryVisible(false);
      await loadInventoryCounts();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Impossible de créer la catégorie.';
      Alert.alert('Erreur lors de la création', message);
    } finally {
      setSavingInventory(false);
    }
  };

  const saveCategory = async () => {
    const name = categoryName.trim();
    if (!name) {
      Alert.alert('Champ obligatoire', 'Indiquez le nom de la catégorie.');
      return;
    }

    if (editingCategoryId) {
      setSavingInventory(true);
      const { error } = await supabase
        .from('categories')
        .update({ name })
        .eq('id', editingCategoryId)
        .eq('organization_id', organization?.id);
      setSavingInventory(false);
      if (error) {
        Alert.alert('Erreur', error.message);
        return;
      }
      setEditingCategoryId(null);
      setCategoryName('');
      await loadInventoryCounts();
      return;
    }

    await createCategory();
  };

  const deleteCategory = (category: InventoryOption) => {
    Alert.alert('Supprimer la catégorie', `Voulez-vous supprimer « ${category.name} » ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive', onPress: async () => {
          setSavingInventory(true);
          const { error } = await supabase
            .from('categories')
            .delete()
            .eq('id', category.id)
            .eq('organization_id', organization?.id);
          setSavingInventory(false);
          if (error) Alert.alert('Erreur', error.message);
          else await loadInventoryCounts();
        },
      },
    ]);
  };

  const createSupplier = async () => {
    const name = supplierName.trim();
    const email = supplierEmail.trim();
    if (!name || !email) {
      Alert.alert('Champs obligatoires', 'Indiquez le nom et l’adresse email du fournisseur.');
      return;
    }

    setSavingInventory(true);
    try {
      const organizationId = await getOrganizationId();
      const { error } = await supabase.from('suppliers').insert({
        name,
        email,
        organization_id: organizationId,
      });

      if (error) throw error;

      setSupplierName('');
      setSupplierEmail('');
      setSupplierVisible(false);
      await loadInventoryCounts();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Impossible de créer le fournisseur.';
      Alert.alert('Erreur lors de la création', message);
    } finally {
      setSavingInventory(false);
    }
  };

  const saveSupplier = async () => {
    const name = supplierName.trim();
    const email = supplierEmail.trim();
    if (!name || !email) {
      Alert.alert('Champs obligatoires', 'Indiquez le nom et l’adresse email du fournisseur.');
      return;
    }

    if (editingSupplierId) {
      setSavingInventory(true);
      const { error } = await supabase
        .from('suppliers')
        .update({ name, email })
        .eq('id', editingSupplierId)
        .eq('organization_id', organization?.id);
      setSavingInventory(false);
      if (error) {
        Alert.alert('Erreur', error.message);
        return;
      }
      setEditingSupplierId(null);
      setSupplierName('');
      setSupplierEmail('');
      await loadInventoryCounts();
      return;
    }

    await createSupplier();
  };

  const deleteSupplier = (supplier: SupplierOption) => {
    Alert.alert('Supprimer le fournisseur', `Voulez-vous supprimer « ${supplier.name} » ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive', onPress: async () => {
          setSavingInventory(true);
          const { error } = await supabase
            .from('suppliers')
            .delete()
            .eq('id', supplier.id)
            .eq('organization_id', organization?.id);
          setSavingInventory(false);
          if (error) Alert.alert('Erreur', error.message);
          else await loadInventoryCounts();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={[styles.container, isWide && styles.containerWide]}>
      <Text style={styles.title}>Paramètres</Text>
      {displaySections.map((section) => <View key={section.title} style={styles.section}><Text style={styles.sectionTitle}>{section.title}</Text><View style={styles.panel}>{section.items.map((item, index) => (
        <Pressable key={item.label} onPress={() => {
          if (item.label === 'Utilisateurs') {
            setMembersVisible(true);
            void loadMembers(true);
          }
          if (item.label === 'Catégories') {
            setEditingCategoryId(null);
            setCategoryName('');
            void loadInventoryCounts();
            setCategoryVisible(true);
          }
          if (item.label === 'Fournisseurs') {
            setEditingSupplierId(null);
            setSupplierName('');
            setSupplierEmail('');
            void loadInventoryCounts();
            setSupplierVisible(true);
          }
        }} style={[styles.row, index === section.items.length - 1 && styles.lastRow]}><View style={styles.rowIcon}><Ionicons name={item.icon as any} size={19} color="#176B87" /></View><Text style={styles.label}>{item.label}</Text><Text style={styles.value}>{item.value}</Text><Ionicons name="chevron-forward" size={18} color="#98A2B3" /></Pressable>
      ))}</View></View>)}
      <Pressable disabled={signingOut} onPress={logout} style={styles.logout}>{signingOut ? <ActivityIndicator color="#C74646" /> : <><Ionicons name="log-out-outline" size={18} color="#C74646" /><Text style={styles.logoutText}>Se déconnecter</Text></>}</Pressable>

      <Modal visible={categoryVisible} transparent animationType="slide" onRequestClose={() => setCategoryVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.manageCard}>
            <View style={styles.manageHeader}>
              <Text style={styles.modalTitle}>Catégories</Text>
              <Pressable onPress={() => setCategoryVisible(false)}><Ionicons name="close" size={22} color="#697386" /></Pressable>
            </View>
            <Text style={styles.modalLabel}>{editingCategoryId ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</Text>
            <TextInput value={categoryName} onChangeText={setCategoryName} placeholder="Ex. Épicerie" placeholderTextColor="#98A2B3" style={styles.modalInput} />
            <View style={styles.modalActions}>
              {editingCategoryId && <Pressable style={styles.modalCancel} onPress={() => { setEditingCategoryId(null); setCategoryName(''); }}><Text style={styles.modalCancelText}>Annuler</Text></Pressable>}
              <Pressable disabled={savingInventory} style={styles.modalPrimary} onPress={() => void saveCategory()}>
                {savingInventory ? <ActivityIndicator color="#FFF" /> : <Text style={styles.modalPrimaryText}>{editingCategoryId ? 'Modifier' : 'Ajouter'}</Text>}
              </Pressable>
            </View>
            <Text style={styles.listTitle}>{categoryCount} catégorie{categoryCount > 1 ? 's' : ''}</Text>
            <ScrollView style={styles.manageList}>
              {categories.length === 0 ? <Text style={styles.emptyText}>Aucune catégorie.</Text> : categories.map((category) => (
                <View key={category.id} style={styles.manageRow}>
                  <Text style={styles.manageRowText}>{category.name}</Text>
                  <Pressable accessibilityLabel={`Modifier ${category.name}`} onPress={() => { setEditingCategoryId(category.id); setCategoryName(category.name); }}><Ionicons name="create-outline" size={20} color="#176B87" /></Pressable>
                  <Pressable accessibilityLabel={`Supprimer ${category.name}`} onPress={() => deleteCategory(category)}><Ionicons name="trash-outline" size={20} color="#C74646" /></Pressable>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={supplierVisible} transparent animationType="slide" onRequestClose={() => setSupplierVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.manageCard}>
            <View style={styles.manageHeader}>
              <Text style={styles.modalTitle}>Fournisseurs</Text>
              <Pressable onPress={() => setSupplierVisible(false)}><Ionicons name="close" size={22} color="#697386" /></Pressable>
            </View>
            <Text style={styles.modalLabel}>{editingSupplierId ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}</Text>
            <TextInput value={supplierName} onChangeText={setSupplierName} placeholder="Nom du fournisseur" placeholderTextColor="#98A2B3" style={styles.modalInput} />
            <TextInput value={supplierEmail} onChangeText={setSupplierEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Adresse email" placeholderTextColor="#98A2B3" style={styles.modalInput} />
            <View style={styles.modalActions}>
              {editingSupplierId && <Pressable style={styles.modalCancel} onPress={() => { setEditingSupplierId(null); setSupplierName(''); setSupplierEmail(''); }}><Text style={styles.modalCancelText}>Annuler</Text></Pressable>}
              <Pressable disabled={savingInventory} style={styles.modalPrimary} onPress={() => void saveSupplier()}>
                {savingInventory ? <ActivityIndicator color="#FFF" /> : <Text style={styles.modalPrimaryText}>{editingSupplierId ? 'Modifier' : 'Ajouter'}</Text>}
              </Pressable>
            </View>
            <Text style={styles.listTitle}>{supplierCount} fournisseur{supplierCount > 1 ? 's' : ''}</Text>
            <ScrollView style={styles.manageList}>
              {suppliers.length === 0 ? <Text style={styles.emptyText}>Aucun fournisseur.</Text> : suppliers.map((supplier) => (
                <View key={supplier.id} style={styles.manageRow}>
                  <View style={styles.manageRowInfo}>
                    <Text style={styles.manageRowText}>{supplier.name}</Text>
                    <Text style={styles.manageRowEmail}>{supplier.email}</Text>
                  </View>
                  <Pressable accessibilityLabel={`Modifier ${supplier.name}`} onPress={() => { setEditingSupplierId(supplier.id); setSupplierName(supplier.name); setSupplierEmail(supplier.email); }}><Ionicons name="create-outline" size={20} color="#176B87" /></Pressable>
                  <Pressable accessibilityLabel={`Supprimer ${supplier.name}`} onPress={() => deleteSupplier(supplier)}><Ionicons name="trash-outline" size={20} color="#C74646" /></Pressable>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={membersVisible} transparent animationType="slide" onRequestClose={() => setMembersVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.membersCard}>
            <View style={styles.membersHeader}>
              <Text style={styles.modalTitle}>Utilisateurs</Text>
              <Pressable onPress={() => setMembersVisible(false)} accessibilityLabel="Fermer la liste des utilisateurs">
                <Ionicons name="close" size={22} color="#697386" />
              </Pressable>
            </View>

            {loadingMembers ? (
              <ActivityIndicator color="#176B87" style={{ marginVertical: 24 }} />
            ) : members.length === 0 ? (
              <Text style={styles.emptyText}>Aucun utilisateur trouvé.</Text>
            ) : (
              <ScrollView style={styles.membersList}>
                {members.map((member) => (
                  <View key={member.id} style={styles.memberRow}>
                    <View style={styles.memberAvatar}>
                      <Text style={styles.memberAvatarText}>
                        {(member.full_name ?? 'Utilisateur')
                          .split(' ')
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((part) => part[0])
                          .join('')
                          .toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>{member.full_name?.trim() || 'Utilisateur'}</Text>
                      <Text style={styles.memberId}>{member.id.slice(0, 8)}</Text>
                    </View>
                    <View style={[styles.roleBadge, member.role === 'admin' ? styles.adminBadge : styles.memberBadge]}>
                      <Text style={[styles.roleText, member.role === 'admin' ? styles.adminRole : styles.memberRole]}>
                        {member.role === 'admin' ? 'Admin' : 'Membre'}
                      </Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView></SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' },
  container: { padding: 20, paddingBottom: 100 },
  containerWide: { maxWidth: 900, width: '100%', alignSelf: 'center', paddingHorizontal: 48 },
  title: { color: '#182230', fontSize: 26, fontWeight: '800', marginBottom: 18 },
  section: { marginBottom: 18 },
  sectionTitle: { color: '#697386', fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 },
  panel: { backgroundColor: '#FFF', borderRadius: 14, borderWidth: 1, borderColor: '#EDF0F4', paddingHorizontal: 12 },
  row: { height: 64, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  lastRow: { borderBottomWidth: 0 },
  rowIcon: { width: 36, height: 36, borderRadius: 9, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  label: { flex: 1, color: '#182230', fontWeight: '700', fontSize: 13 },
  value: { color: '#8A94A6', fontSize: 12, marginRight: 8 },
  logout: { height: 48, borderRadius: 10, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#F0DCDC', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  logoutText: { color: '#C74646', fontWeight: '800', fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'center', alignItems: 'center' },
  modalCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 20, width: '80%', maxWidth: 400 },
  manageCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 20, width: '90%', maxWidth: 520, maxHeight: '80%' },
  manageHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  modalTitle: { color: '#182230', fontSize: 18, fontWeight: '800', marginBottom: 12 },
  modalLabel: { color: '#697386', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  modalInput: { height: 48, borderRadius: 10, borderWidth: 1, borderColor: '#EDF0F4', paddingHorizontal: 12, fontSize: 14, color: '#182230', marginBottom: 16 },
  modalActions: { flexDirection: 'row', justifyContent: 'space-between' },
  modalCancel: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#F0DCDC', marginRight: 8 },
  modalCancelText: { color: '#C74646', fontWeight: '800', fontSize: 14 },
  modalPrimary: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, backgroundColor: '#176B87' },
  modalPrimaryText: { color: '#FFF', fontWeight: '800', fontSize: 14 },
  membersCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 20, width: '90%', maxWidth: 520, maxHeight: '80%' },
  membersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  membersList: { maxHeight: 420 },
  memberRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  memberAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  memberAvatarText: { color: '#176B87', fontWeight: '800', fontSize: 12 },
  memberInfo: { flex: 1 },
  memberName: { color: '#182230', fontWeight: '700', fontSize: 13 },
  memberId: { color: '#98A2B3', fontSize: 10, marginTop: 3 },
  roleBadge: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5 },
  adminBadge: { backgroundColor: '#EDF6F8' },
  memberBadge: { backgroundColor: '#F1F3F6' },
  roleText: { fontSize: 11, fontWeight: '800' },
  adminRole: { color: '#176B87' },
  memberRole: { color: '#697386' },
  emptyText: { textAlign: 'center', color: '#8A94A6', marginVertical: 24 },
  listTitle: { color: '#182230', fontWeight: '700', fontSize: 15, marginTop: 16, marginBottom: 8 },
  manageList: { width: '100%', borderTopWidth: 1, borderTopColor: '#F0F2F5' },
  manageRow: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  manageRowText: { color: '#182230', fontWeight: '600', fontSize: 14 },
  manageRowEmail: { color: '#8A94A6', fontSize: 12, marginTop: 4 },
  manageRowInfo: { flex: 1, marginRight: 8 },
});
