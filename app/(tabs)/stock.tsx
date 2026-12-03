import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { useFocusEffect } from 'expo-router';

type StockItem = {
  id: string;
  name: string;
  sku: string | null;
  quantity: number | string;
  minimum_quantity: number | string;
  order_quantity: number | string;
  unit: string;
  category_id: string | null;
  supplier_id: string | null;
  categories: { name: string } | null;
  suppliers: { name: string } | null;
};

type Option = { id: string; name: string };

type ItemForm = {
  name: string;
  sku: string;
  quantity: string;
  minimumQuantity: string;
  orderQuantity: string;
  unit: string;
  categoryId: string | null;
  supplierId: string | null;
};

type StockMovement = {
  id: string;
  item_id: string;
  movement_type: 'in' | 'out';
  quantity: number | string;
  note: string | null;
  created_at: string;
  items: { name: string; unit: string } | null;
};

type MovementForm = {
  itemId: string | null;
  type: 'in' | 'out';
  quantity: string;
  note: string;
};

const EMPTY_FORM: ItemForm = {
  name: '', sku: '', quantity: '0', minimumQuantity: '0', orderQuantity: '0',
  unit: 'unités', categoryId: null, supplierId: null,
};

const EMPTY_MOVEMENT: MovementForm = {
  itemId: null,
  type: 'in',
  quantity: '1',
  note: '',
};

export default function StockScreen() {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<StockItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Option[]>([]);
  const [suppliers, setSuppliers] = useState<Option[]>([]);
  const [formVisible, setFormVisible] = useState(false);
  const [formData, setFormData] = useState<ItemForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [movementVisible, setMovementVisible] = useState(false);
  const [historyVisible, setHistoryVisible] = useState(false);
  const [movementData, setMovementData] = useState<MovementForm>(EMPTY_MOVEMENT);
  const [loadingMovements, setLoadingMovements] = useState(false);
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
      .select('id, name, sku, quantity, minimum_quantity, order_quantity, unit, category_id, supplier_id, categories:category_id(name), suppliers:supplier_id(name)')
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

  const loadCategories = useCallback(async () => {
    if (!organization) {
      setCategories([]);
      return;
    }

    const { data, error } = await supabase
      .from('categories')
      .select('id, name')
      .eq('organization_id', organization.id)
      .order('name', { ascending: true });

    if (error) setError(error.message);
    else setCategories((data ?? []) as Option[]);
  }, [organization]);

  const loadSuppliers = useCallback(async () => {
    if (!organization) {
      setSuppliers([]);
      return;
    }

    const { data, error } = await supabase
      .from('suppliers')
      .select('id, name')
      .eq('organization_id', organization.id)
      .order('name', { ascending: true });

    if (error) setError(error.message);
    else setSuppliers((data ?? []) as Option[]);
  }, [organization]);

  const loadMovements = useCallback(async (isRefresh = false) => {
    if (!organization) {
      setMovements([]);
      return;
    }

    if (isRefresh) setLoadingMovements(true);
    const { data, error: movementError } = await supabase
      .from('stock_movements')
      .select('id, item_id, movement_type, quantity, note, created_at, items:item_id(name, unit)')
      .eq('organization_id', organization.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (movementError) setError(movementError.message);
    else setMovements((data ?? []) as unknown as StockMovement[]);
    setLoadingMovements(false);
  }, [organization]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadItems();
      void loadCategories();
      void loadSuppliers();
      void loadMovements();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadCategories, loadItems, loadMovements, loadSuppliers]);

  useFocusEffect(
    useCallback(() => {
      void loadItems();
      void loadCategories();
      void loadSuppliers();
      void loadMovements();
    }, [loadCategories, loadItems, loadMovements, loadSuppliers])
  );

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

  const openAdd = () => {
    void loadCategories();
    void loadSuppliers();
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setFormVisible(true);
  };

  const openEdit = (item: StockItem) => {
    setEditingId(item.id);
    setFormData({
      name: item.name,
      sku: item.sku ?? '',
      quantity: String(toNumber(item.quantity)),
      minimumQuantity: String(toNumber(item.minimum_quantity)),
      orderQuantity: String(toNumber(item.order_quantity)),
      unit: item.unit,
      categoryId: item.category_id,
      supplierId: item.supplier_id,
    });
    setFormVisible(true);
  };

  const closeForm = () => {
    if (!saving) {
      setFormVisible(false);
      setEditingId(null);
      setFormData(EMPTY_FORM);
    }
  };

  const saveItem = async () => {
    if (!organization) return;

    const name = formData.name.trim();
    if (!name) {
      Alert.alert('Champ obligatoire', 'Indiquez le nom de l’article.');
      return;
    }

    const quantity = toNumber(formData.quantity);
    const minimumQuantity = toNumber(formData.minimumQuantity);
    const orderQuantity = toNumber(formData.orderQuantity);
    if (quantity < 0 || minimumQuantity < 0 || orderQuantity < 0) {
      Alert.alert('Valeur invalide', 'Les quantités ne peuvent pas être négatives.');
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      organization_id: organization.id,
      name,
      sku: formData.sku.trim() || null,
      quantity,
      minimum_quantity: minimumQuantity,
      order_quantity: orderQuantity,
      unit: formData.unit.trim() || 'unités',
      category_id: formData.categoryId,
      supplier_id: formData.supplierId,
    };

    try {
      const { error: saveError } = editingId
        ? await supabase.from('items').update(payload).eq('id', editingId).eq('organization_id', organization.id)
        : await supabase.from('items').insert(payload);

      if (saveError) throw saveError;

      setFormVisible(false);
      setEditingId(null);
      setFormData(EMPTY_FORM);
      await loadItems();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : 'Impossible d’enregistrer l’article.';
      Alert.alert('Erreur', message);
    } finally {
      setSaving(false);
    }
  };

  const deleteItem = (item: StockItem) => {
    Alert.alert(
      'Supprimer l’article',
      `Voulez-vous supprimer « ${item.name} » ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            if (!organization) return;
            const { error: deleteError } = await supabase
              .from('items')
              .delete()
              .eq('id', item.id)
              .eq('organization_id', organization.id);

            if (deleteError) {
              Alert.alert('Erreur', deleteError.message);
              return;
            }
            await loadItems(true);
          },
        },
      ]
    );
  };

  const openMovement = (item?: StockItem) => {
    setMovementData({ ...EMPTY_MOVEMENT, itemId: item?.id ?? items[0]?.id ?? null });
    setMovementVisible(true);
  };

  const closeMovement = () => {
    if (!saving) {
      setMovementVisible(false);
      setMovementData(EMPTY_MOVEMENT);
    }
  };

  const saveMovement = async () => {
    if (!movementData.itemId) {
      Alert.alert('Article obligatoire', 'Sélectionnez un article.');
      return;
    }

    const quantity = toNumber(movementData.quantity);
    if (quantity <= 0) {
      Alert.alert('Quantité invalide', 'La quantité doit être supérieure à zéro.');
      return;
    }

    setSaving(true);
    const { data, error: movementError } = await supabase.rpc('record_stock_movement', {
      p_item_id: movementData.itemId,
      p_movement_type: movementData.type,
      p_quantity: quantity,
      p_note: movementData.note.trim() || null,
    });

    setSaving(false);

    if (movementError) {
      Alert.alert('Mouvement impossible', movementError.message);
      return;
    }

    setMovementVisible(false);
    setMovementData(EMPTY_MOVEMENT);
    await Promise.all([loadItems(true), loadMovements(true)]);
    Alert.alert('Stock mis à jour', `Nouveau stock : ${toNumber(data as number | string)}.`);
  };

  const formatMovementDate = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString('fr-FR', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.container, isWide && styles.containerWide]}>
        <View style={styles.header}>
          <View><Text style={styles.title}>Stocks</Text><Text style={styles.subtitle}>{items.length} articles référencés</Text></View>
          <View style={styles.headerActions}>
            <Pressable style={styles.historyButton} onPress={() => { setHistoryVisible(true); void loadMovements(true); }}>
              <Ionicons name="time-outline" size={19} color="#176B87" />
            </Pressable>
            <Pressable style={styles.movementButton} onPress={() => openMovement()}>
              <Ionicons name="swap-horizontal-outline" size={19} color="#FFF" />
              <Text style={styles.addText}>Mouvement</Text>
            </Pressable>
            <Pressable style={styles.addButton} onPress={openAdd}><Ionicons name="add" size={20} color="#FFF" /><Text style={styles.addText}>Ajouter</Text></Pressable>
          </View>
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
                <Pressable key={item.id} style={styles.row} onPress={() => openEdit(item)} onLongPress={() => deleteItem(item)}>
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

        <Modal visible={formVisible} animationType="slide" transparent onRequestClose={closeForm}>
          <View style={styles.modalOverlay}>
            <ScrollView style={styles.modalContent} contentContainerStyle={styles.modalInner}>
                <Text style={styles.modalTitle}>{editingId ? 'Modifier l’article' : 'Ajouter un article'}</Text>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Nom de l&apos;article</Text>
                  <TextInput style={styles.formInput} value={formData.name} onChangeText={(text) => setFormData({ ...formData, name: text })} placeholder="Nom de l'article" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>SKU</Text>
                  <TextInput style={styles.formInput} value={formData.sku} onChangeText={(text) => setFormData({ ...formData, sku: text })} placeholder="SKU" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Quantité</Text>
                  <TextInput style={styles.formInput} value={String(formData.quantity)} onChangeText={(text) => setFormData({ ...formData, quantity: text })} placeholder="Quantité" keyboardType="numeric" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Quantité minimum</Text>
                  <TextInput style={styles.formInput} value={String(formData.minimumQuantity)} onChangeText={(text) => setFormData({ ...formData, minimumQuantity: text })} placeholder="Quantité minimum" keyboardType="numeric" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Quantité de commande</Text>
                  <TextInput style={styles.formInput} value={String(formData.orderQuantity)} onChangeText={(text) => setFormData({ ...formData, orderQuantity: text })} placeholder="Quantité de commande" keyboardType="numeric" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Unité</Text>
                  <TextInput style={styles.formInput} value={formData.unit} onChangeText={(text) => setFormData({ ...formData, unit: text })} placeholder="Unité" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Catégorie</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionList}>
                    <Pressable
                      style={[styles.option, formData.categoryId === null && styles.optionActive]}
                      onPress={() => setFormData({ ...formData, categoryId: null })}
                    >
                      <Text style={[styles.optionText, formData.categoryId === null && styles.optionTextActive]}>Aucune</Text>
                    </Pressable>
                    {categories.map((category) => (
                      <Pressable
                        key={category.id}
                        style={[styles.option, formData.categoryId === category.id && styles.optionActive]}
                        onPress={() => setFormData({ ...formData, categoryId: category.id })}
                      >
                        <Text style={[styles.optionText, formData.categoryId === category.id && styles.optionTextActive]}>{category.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Fournisseur</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionList}>
                    <Pressable
                      style={[styles.option, formData.supplierId === null && styles.optionActive]}
                      onPress={() => setFormData({ ...formData, supplierId: null })}
                    >
                      <Text style={[styles.optionText, formData.supplierId === null && styles.optionTextActive]}>Aucun</Text>
                    </Pressable>
                    {suppliers.map((supplier) => (
                      <Pressable
                        key={supplier.id}
                        style={[styles.option, formData.supplierId === supplier.id && styles.optionActive]}
                        onPress={() => setFormData({ ...formData, supplierId: supplier.id })}
                      >
                        <Text style={[styles.optionText, formData.supplierId === supplier.id && styles.optionTextActive]}>{supplier.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
                <View style={styles.buttonGroup}>
                  <Pressable disabled={saving} style={[styles.button, styles.buttonSecondary]} onPress={closeForm}>
                    <Text style={styles.buttonSecondaryText}>Annuler</Text>
                  </Pressable>
                  <Pressable disabled={saving} style={[styles.button, styles.buttonPrimary]} onPress={() => void saveItem()}>
                    {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.buttonPrimaryText}>{editingId ? 'Enregistrer' : 'Ajouter l’article'}</Text>}
                  </Pressable>
                </View>
            </ScrollView>
          </View>
        </Modal>

        <Modal visible={movementVisible} animationType="slide" transparent onRequestClose={closeMovement}>
          <View style={styles.modalOverlay}>
            <ScrollView style={styles.modalContent} contentContainerStyle={styles.modalInner}>
                <Text style={styles.modalTitle}>Ajouter un mouvement</Text>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Article</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionList}>
                    {items.map((item) => (
                      <Pressable
                        key={item.id}
                        style={[styles.option, movementData.itemId === item.id && styles.optionActive]}
                        onPress={() => setMovementData({ ...movementData, itemId: item.id })}
                      >
                        <Text style={[styles.optionText, movementData.itemId === item.id && styles.optionTextActive]}>{item.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Type de mouvement</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionList}>
                    <Pressable
                      style={[styles.option, movementData.type === 'in' && styles.optionActive]}
                      onPress={() => setMovementData({ ...movementData, type: 'in' })}
                    >
                      <Text style={[styles.optionText, movementData.type === 'in' && styles.optionTextActive]}>Entrée</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.option, movementData.type === 'out' && styles.optionActive]}
                      onPress={() => setMovementData({ ...movementData, type: 'out' })}
                    >
                      <Text style={[styles.optionText, movementData.type === 'out' && styles.optionTextActive]}>Sortie</Text>
                    </Pressable>
                  </ScrollView>
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Quantité</Text>
                  <TextInput style={styles.formInput} value={String(movementData.quantity)} onChangeText={(text) => setMovementData({ ...movementData, quantity: text })} placeholder="Quantité" keyboardType="numeric" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Note</Text>
                  <TextInput style={styles.formInput} value={movementData.note} onChangeText={(text) => setMovementData({ ...movementData, note: text })} placeholder="Note" />
                </View>
                <View style={styles.buttonGroup}>
                  <Pressable disabled={saving} style={[styles.button, styles.buttonSecondary]} onPress={closeMovement}>
                    <Text style={styles.buttonSecondaryText}>Annuler</Text>
                  </Pressable>
                  <Pressable disabled={saving} style={[styles.button, styles.buttonPrimary]} onPress={() => void saveMovement()}>
                    {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.buttonPrimaryText}>Enregistrer</Text>}
                  </Pressable>
                </View>
            </ScrollView>
          </View>
        </Modal>

        <Modal visible={historyVisible} animationType="slide" transparent onRequestClose={() => setHistoryVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.historyModal}>
              <View style={styles.historyHeader}>
                <Text style={styles.modalTitle}>Historique des mouvements</Text>
                <Pressable onPress={() => setHistoryVisible(false)} accessibilityLabel="Fermer l’historique">
                  <Ionicons name="close" size={22} color="#697386" />
                </Pressable>
              </View>
              {loadingMovements ? (
                <ActivityIndicator size="large" color="#176B87" style={{ marginVertical: 24 }} />
              ) : movements.length === 0 ? (
                <Text style={styles.emptyText}>Aucun mouvement enregistré.</Text>
              ) : (
                <ScrollView style={styles.historyList}>
                  {movements.map((movement) => {
                    const incoming = movement.movement_type === 'in';
                    return (
                      <View key={movement.id} style={styles.historyRow}>
                        <View style={[styles.movementIcon, incoming ? styles.movementIn : styles.movementOut]}>
                          <Ionicons name={incoming ? 'arrow-down-outline' : 'arrow-up-outline'} size={18} color={incoming ? '#2D8C72' : '#DB7C3C'} />
                        </View>
                        <View style={styles.historyInfo}>
                          <Text style={styles.historyName}>{movement.items?.name ?? 'Article supprimé'}</Text>
                          {movement.note ? <Text style={styles.historyNote}>{movement.note}</Text> : null}
                          <Text style={styles.historyDate}>{formatMovementDate(movement.created_at)}</Text>
                        </View>
                        <Text style={[styles.historyQuantity, incoming ? styles.quantityIn : styles.quantityOut]}>
                          {incoming ? '+' : '-'}{toNumber(movement.quantity)} {movement.items?.unit ?? ''}
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' }, container: { flex: 1, padding: 20 }, containerWide: { maxWidth: 1400, width: '100%', alignSelf: 'center', paddingHorizontal: 48 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }, title: { color: '#182230', fontSize: 26, fontWeight: '800' }, subtitle: { color: '#8A94A6', fontSize: 13, marginTop: 4 },
  addButton: { height: 44, borderRadius: 10, backgroundColor: '#176B87', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 }, addText: { color: '#FFF', fontWeight: '800', fontSize: 13 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  historyButton: { height: 44, width: 44, borderRadius: 10, backgroundColor: '#F1F3F6', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E6EAF0' },
  movementButton: { height: 44, borderRadius: 10, backgroundColor: '#176B87', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 },
  toolbar: { flexDirection: 'row', gap: 10, marginBottom: 12 }, search: { flex: 1, height: 44, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E6EAF0', borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }, input: { flex: 1, color: '#182230' }, filter: { height: 44, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E6EAF0', borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 }, filterText: { color: '#4B5565', fontWeight: '700', fontSize: 12 },
  tableHeader: { height: 40, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 }, col: { color: '#8A94A6', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }, list: { paddingBottom: 100 }, row: { minHeight: 68, backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: '#EDF0F4', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginBottom: 8 },
  itemIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginRight: 10 }, itemIconLow: { backgroundColor: '#FFF1E8' }, itemName: { color: '#182230', fontWeight: '700', fontSize: 13 }, itemSku: { color: '#98A2B3', fontSize: 10, marginTop: 3 }, categoryBadge: { alignSelf: 'flex-start', backgroundColor: '#F1F3F6', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 }, categoryText: { color: '#697386', fontSize: 10, fontWeight: '700' }, supplier: { color: '#697386', fontSize: 12 }, stock: { color: '#182230', fontWeight: '800', fontSize: 13 }, stockLow: { color: '#DB7C3C' }, minimum: { color: '#98A2B3', fontSize: 10, marginTop: 3 },
  message: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF1F3', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#F5C2C7', margin: 12 },
  errorText: { color: '#C74646', fontSize: 14, flex: 1 },
  retryText: { color: '#176B87', fontWeight: '700', fontSize: 14 },
  emptyText: { textAlign: 'center', color: '#8A94A6', marginTop: 20 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '90%', maxHeight: '90%', backgroundColor: '#FFF', borderRadius: 12, padding: 20 },
  modalInner: { paddingBottom: 8 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#182230', marginBottom: 16 },
  formGroup: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', color: '#182230', marginBottom: 8 },
  select: { position: 'relative' },
  selectButton: { height: 44, backgroundColor: '#F1F3F6', borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderWidth: 1, borderColor: '#E6EAF0' },
  selectText: { color: '#182230', fontSize: 14, flex: 1 },
  buttonGroup: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  button: { flex: 1, height: 44, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  buttonPrimary: { backgroundColor: '#176B87' },
  buttonSecondary: { backgroundColor: '#F5F7FA', borderWidth: 1, borderColor: '#E6EAF0' },
  buttonPrimaryText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  buttonSecondaryText: { color: '#176B87', fontWeight: '700', fontSize: 14 },
  optionList: { paddingVertical: 10, paddingHorizontal: 12, gap: 8 },
  option: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#F1F3F6', borderWidth: 1, borderColor: '#E6EAF0' },
  optionActive: { backgroundColor: '#176B87', borderColor: '#176B87' },
  optionText: { color: '#182230', fontSize: 14 },
  optionTextActive: { color: '#FFF' },
  formInput: { height: 44, borderWidth: 1, borderColor: '#E3E7ED', borderRadius: 10, paddingHorizontal: 12, color: '#182230', backgroundColor: '#FFF' },
  historyModal: { width: '90%', maxHeight: '90%', backgroundColor: '#FFF', borderRadius: 12, padding: 20 },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  historyList: { paddingBottom: 20 },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E6EAF0' },
  movementIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  movementIn: { backgroundColor: '#E8F6ED' },
  movementOut: { backgroundColor: '#FEF0F0' },
  historyInfo: { flex: 1 },
  historyName: { color: '#182230', fontWeight: '700', fontSize: 14 },
  historyNote: { color: '#697386', fontSize: 12, marginTop: 4 },
  historyDate: { color: '#98A2B3', fontSize: 11, marginTop: 4 },
  historyQuantity: { fontSize: 14, fontWeight: '700' },
  quantityIn: { color: '#2D8C72' },
  quantityOut: { color: '#DB7C3C' },
});
