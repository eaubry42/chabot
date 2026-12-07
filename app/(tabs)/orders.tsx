import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';

type OrderStatus = 'draft' | 'approved' | 'sent' | 'received' | 'cancelled';
type Filter = 'all' | 'draft' | 'approved' | 'sent' | 'history';

type OrderLine = {
  id: string;
  quantity: number | string;
  items: { name: string; unit: string } | null;
};

type Order = {
  id: string;
  status: OrderStatus;
  created_at: string;
  approved_at: string | null;
  sent_at: string | null;
  received_at: string | null;
  suppliers: { name: string; email: string } | null;
  order_lines: OrderLine[];
};

type Supplier = { id: string; name: string; email: string };
type Item = { id: string; name: string; unit: string; supplier_id: string | null };
type ConfirmableStatus = 'received' | 'cancelled';
type Feedback = { title: string; message: string; type: 'success' | 'error' };

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Toutes' },
  { id: 'draft', label: 'À valider' },
  { id: 'approved', label: 'À envoyer' },
  { id: 'sent', label: 'En cours' },
  { id: 'history', label: 'Historique' },
];

const STATUS_FILTERS = FILTERS.filter(
  (tab): tab is { id: Exclude<Filter, 'all'>; label: string } => tab.id !== 'all'
);

const STATUS: Record<OrderStatus, { label: string; color: string; background: string }> = {
  draft: { label: 'À valider', color: '#6558A6', background: '#F2F0FA' },
  approved: { label: 'À envoyer', color: '#176B87', background: '#EDF6F8' },
  sent: { label: 'En cours', color: '#DB7C3C', background: '#FFF1E8' },
  received: { label: 'Reçue', color: '#2D8C72', background: '#EAF7F2' },
  cancelled: { label: 'Annulée', color: '#697386', background: '#F0F2F5' },
};

const isHistory = (status: OrderStatus) => status === 'received' || status === 'cancelled';
const formatDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};
const shortReference = (id: string) => `CMD-${id.slice(0, 8).toUpperCase()}`;

export default function OrdersScreen() {
  const { organization } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [orders, setOrders] = useState<Order[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [lineQuantities, setLineQuantities] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [statusConfirmation, setStatusConfirmation] = useState<{ order: Order; status: ConfirmableStatus } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const loadData = useCallback(async (refresh = false) => {
    if (!organization) {
      setOrders([]);
      setSuppliers([]);
      setItems([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [ordersResult, suppliersResult, itemsResult] = await Promise.all([
        supabase
          .from('orders')
          .select('id, status, created_at, approved_at, sent_at, received_at, suppliers:supplier_id(name, email), order_lines(id, quantity, items:item_id(name, unit))')
          .eq('organization_id', organization.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('suppliers')
          .select('id, name, email')
          .eq('organization_id', organization.id)
          .order('name', { ascending: true }),
        supabase
          .from('items')
          .select('id, name, unit, supplier_id')
          .eq('organization_id', organization.id)
          .order('name', { ascending: true }),
      ]);

      const errors = [ordersResult.error, suppliersResult.error, itemsResult.error].filter(Boolean);
      if (errors.length > 0) setError(errors.map((queryError) => queryError?.message).join('\n'));

      setOrders((ordersResult.data ?? []) as unknown as Order[]);
      setSuppliers((suppliersResult.data ?? []) as Supplier[]);
      setItems((itemsResult.data ?? []) as Item[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Impossible de charger les commandes.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [organization]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const counts = useMemo(() => ({
    all: orders.length,
    draft: orders.filter((order) => order.status === 'draft').length,
    approved: orders.filter((order) => order.status === 'approved').length,
    sent: orders.filter((order) => order.status === 'sent').length,
    history: orders.filter((order) => isHistory(order.status)).length,
  }), [orders]);

  const visibleOrders = orders.filter((order) => {
    if (filter === 'all') return true;
    if (filter === 'history') return isHistory(order.status);
    return order.status === filter;
  });

  const availableItems = selectedSupplierId
    ? items.filter((item) => item.supplier_id === selectedSupplierId || item.supplier_id === null)
    : [];
  const selectedLineCount = Object.values(lineQuantities)
    .filter((value) => Number(value.replace(',', '.')) > 0).length;

  const openCreateForm = () => {
    setSelectedSupplierId(null);
    setLineQuantities({});
    setFormVisible(true);
  };

  const createOrder = async () => {
    if (!selectedSupplierId) {
      Alert.alert('Fournisseur obligatoire', 'Sélectionnez le fournisseur de cette commande.');
      return;
    }

    const hasInvalidQuantity = Object.values(lineQuantities).some((value) => {
      if (!value.trim()) return false;
      const quantity = Number(value.replace(',', '.'));
      return !Number.isFinite(quantity) || quantity <= 0;
    });
    if (hasInvalidQuantity) {
      Alert.alert('Quantité invalide', 'Chaque quantité renseignée doit être supérieure à zéro.');
      return;
    }

    const lines = Object.entries(lineQuantities)
      .map(([itemId, value]) => ({ item_id: itemId, quantity: Number(value.replace(',', '.')) }))
      .filter((line) => line.quantity > 0);

    if (lines.length === 0) {
      Alert.alert('Articles obligatoires', 'Ajoutez au moins un article à la commande.');
      return;
    }

    setSaving(true);
    try {
      const { error: createError } = await supabase.rpc('create_order', {
        p_supplier_id: selectedSupplierId,
        p_lines: lines,
      });

      if (createError) {
        Alert.alert('Création impossible', createError.message);
        return;
      }

      setFormVisible(false);
      setLineQuantities({});
      await loadData(true);
      Alert.alert('Commande créée', 'La commande est maintenant en attente de validation.');
    } catch (createError) {
      Alert.alert('Création impossible', createError instanceof Error ? createError.message : 'Une erreur inattendue est survenue.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (order: Order, nextStatus: OrderStatus) => {
    try {
      const { error: statusError } = await supabase.rpc('update_order_status', {
        p_order_id: order.id,
        p_status: nextStatus,
      });

      if (statusError) {
        setFeedback({ title: 'Mise à jour impossible', message: statusError.message, type: 'error' });
        return;
      }

      await loadData(true);
      const messages: Record<OrderStatus, string> = {
        draft: 'La commande est enregistrée en brouillon.',
        approved: 'La commande est validée et prête à être envoyée.',
        sent: 'La commande est marquée comme envoyée.',
        received: 'La commande est réceptionnée et les quantités ont été ajoutées au stock.',
        cancelled: 'La commande a été annulée et conservée dans l’historique.',
      };
      setFeedback({ title: 'Commande mise à jour', message: messages[nextStatus], type: 'success' });
    } catch (statusError) {
      setFeedback({
        title: 'Mise à jour impossible',
        message: statusError instanceof Error ? statusError.message : 'Une erreur inattendue est survenue.',
        type: 'error',
      });
    }
  };

  const runStatusChange = (order: Order, nextStatus: OrderStatus) => {
    setFeedback(null);
    setUpdatingOrderId(order.id);
    void changeStatus(order, nextStatus).finally(() => setUpdatingOrderId(null));
  };

  const requestStatusChange = (order: Order, nextStatus: OrderStatus) => {
    if (nextStatus !== 'received' && nextStatus !== 'cancelled') {
      runStatusChange(order, nextStatus);
      return;
    }

    setStatusConfirmation({ order, status: nextStatus });
  };

  const actionsFor = (order: Order): { label: string; status: OrderStatus; secondary?: boolean }[] => {
    if (order.status === 'draft') {
      return [{ label: 'Valider', status: 'approved' }, { label: 'Annuler', status: 'cancelled', secondary: true }];
    }
    if (order.status === 'approved') {
      return [{ label: 'Marquer envoyée', status: 'sent' }, { label: 'Annuler', status: 'cancelled', secondary: true }];
    }
    if (order.status === 'sent') {
      return [{ label: 'Réceptionner', status: 'received' }, { label: 'Annuler', status: 'cancelled', secondary: true }];
    }
    return [];
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.pageContent, isWide && styles.pageContentWide]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadData(true)} />}
      >
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>GESTION DES ACHATS</Text>
            <Text style={styles.title}>Commandes</Text>
          </View>
          <Pressable style={styles.addButton} onPress={openCreateForm}>
            <Ionicons name="add" size={20} color="#FFF" />
            <Text style={styles.addText}>{isWide ? 'Nouvelle commande' : 'Créer'}</Text>
          </Pressable>
        </View>
        <Text style={styles.subtitle}>Pilotez vos commandes, de la validation à la réception.</Text>

        {feedback && (
          <View style={[styles.feedback, feedback.type === 'error' ? styles.feedbackError : styles.feedbackSuccess]}>
            <Ionicons
              name={feedback.type === 'error' ? 'alert-circle-outline' : 'checkmark-circle-outline'}
              size={20}
              color={feedback.type === 'error' ? '#C74646' : '#2D8C72'}
            />
            <View style={styles.feedbackContent}>
              <Text style={styles.feedbackTitle}>{feedback.title}</Text>
              <Text style={styles.feedbackMessage}>{feedback.message}</Text>
            </View>
            <Pressable accessibilityLabel="Fermer le message" onPress={() => setFeedback(null)}>
              <Ionicons name="close" size={19} color="#697386" />
            </Pressable>
          </View>
        )}

        <View style={styles.overview}>
          <View style={styles.overviewHeader}>
            <View>
              <Text style={styles.sectionTitle}>Suivi des commandes</Text>
              <Text style={styles.sectionSubtitle}>Choisissez une étape pour filtrer la liste.</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: filter === 'all' }}
              style={[styles.allFilter, filter === 'all' && styles.allFilterActive]}
              onPress={() => setFilter('all')}
            >
              <Text style={[styles.allFilterText, filter === 'all' && styles.allFilterTextActive]}>Toutes</Text>
              <Text style={[styles.allFilterCount, filter === 'all' && styles.allFilterTextActive]}>{counts.all}</Text>
            </Pressable>
          </View>

          <View style={styles.filterGrid}>
            {STATUS_FILTERS.map((tab) => {
              const isSelected = filter === tab.id;
              const color = tab.id === 'history' ? '#697386' : STATUS[tab.id].color;
              return (
                <Pressable
                  key={tab.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.filterCard,
                    isSelected && { borderColor: color, backgroundColor: `${color}10` },
                  ]}
                  onPress={() => setFilter(tab.id)}
                >
                  <View style={styles.filterCardTop}>
                    <Text style={styles.filterLabel}>{tab.label}</Text>
                    <Text style={[styles.filterCount, { color }]}>{counts[tab.id]}</Text>
                  </View>
                  <Text style={styles.filterHint}>
                    {tab.id === 'draft' ? 'À examiner' : tab.id === 'approved' ? 'Prêtes à partir' : tab.id === 'sent' ? 'Chez le fournisseur' : 'Terminées'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {error && (
          <Pressable style={styles.errorBanner} onPress={() => void loadData()}>
            <Ionicons name="alert-circle-outline" size={19} color="#C74646" />
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.retryText}>Réessayer</Text>
          </Pressable>
        )}

        <View style={styles.listHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              {filter === 'all' ? 'Toutes les commandes' : FILTERS.find((tab) => tab.id === filter)?.label}
            </Text>
            {!loading && (
              <Text style={styles.sectionSubtitle}>
                {visibleOrders.length} commande{visibleOrders.length === 1 ? '' : 's'}
              </Text>
            )}
          </View>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#176B87" style={styles.loader} />
        ) : visibleOrders.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}><Ionicons name="receipt-outline" size={24} color="#176B87" /></View>
            <Text style={styles.emptyTitle}>Aucune commande ici</Text>
            <Text style={styles.emptyText}>
              {filter === 'all'
                ? 'Créez une commande pour commencer à suivre vos achats.'
                : 'Les commandes de cette étape apparaîtront ici.'}
            </Text>
            {filter === 'all' && (
              <Pressable style={styles.emptyButton} onPress={openCreateForm}>
                <Text style={styles.emptyButtonText}>Créer une commande</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={[styles.orderGrid, isWide && styles.orderGridWide]}>
            {visibleOrders.map((order) => {
              const status = STATUS[order.status];
              const actions = actionsFor(order);
              const orderDate = order.status === 'approved' && order.approved_at
                ? `Validée le ${formatDate(order.approved_at)}`
                : order.status === 'sent' && order.sent_at
                  ? `Envoyée le ${formatDate(order.sent_at)}`
                  : order.status === 'received' && order.received_at
                    ? `Reçue le ${formatDate(order.received_at)}`
                    : `Créée le ${formatDate(order.created_at)}`;
              return (
                <View key={order.id} style={[styles.card, isWide && styles.cardWide]}>
                  <View style={styles.cardHeader}>
                    <View>
                      <Text style={styles.orderId}>{shortReference(order.id)}</Text>
                      <Text style={styles.orderDate}>{orderDate}</Text>
                    </View>
                    <View style={[styles.status, { backgroundColor: status.background }]}>
                      <View style={[styles.statusDot, { backgroundColor: status.color }]} />
                      <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
                    </View>
                  </View>

                  <View style={styles.supplierBlock}>
                    <View style={styles.supplierIcon}>
                      <Ionicons name="business-outline" size={19} color="#176B87" />
                    </View>
                    <View style={styles.supplierInfo}>
                      <Text style={styles.supplierName}>{order.suppliers?.name ?? 'Fournisseur inconnu'}</Text>
                      {order.suppliers?.email ? (
                        <Text style={styles.supplierEmail}>{order.suppliers.email}</Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.lineList}>
                    <View style={styles.lineHeading}>
                      <Text style={styles.lineHeadingText}>ARTICLES</Text>
                      <Text style={styles.lineCount}>{order.order_lines.length}</Text>
                    </View>
                    {order.order_lines.map((line) => (
                      <View key={line.id} style={styles.orderLine}>
                        <Text style={styles.lineName}>{line.items?.name ?? 'Article indisponible'}</Text>
                        <Text style={styles.lineQuantity}>
                          {line.quantity} {line.items?.unit ?? ''}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {actions.length > 0 && (
                    <View style={styles.actions}>
                      {actions.map((action) => (
                        <Pressable
                          key={action.status}
                          disabled={updatingOrderId !== null}
                          style={[
                            styles.actionButton,
                            action.secondary ? styles.actionSecondary : styles.actionPrimary,
                            updatingOrderId !== null && styles.actionDisabled,
                          ]}
                          onPress={() => {
                            if (action.status === 'cancelled' || action.status === 'received') {
                              requestStatusChange(order, action.status);
                            } else {
                              runStatusChange(order, action.status);
                            }
                          }}
                        >
                          {updatingOrderId === order.id && !action.secondary ? (
                            <ActivityIndicator color="#FFF" />
                          ) : (
                            <>
                              <Text style={[styles.actionText, action.secondary && styles.actionTextSecondary]}>
                                {action.label}
                              </Text>
                              {!action.secondary && <Ionicons name="arrow-forward" size={16} color="#FFF" />}
                            </>
                          )}
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={formVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!saving) setFormVisible(false);
        }}
      >
        <View style={[styles.modalOverlay, isWide && styles.modalOverlayWide]}>
          <View style={[styles.modalCard, isWide && styles.modalCardWide]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <View style={styles.modalIcon}>
                  <Ionicons name="cart-outline" size={22} color="#176B87" />
                </View>
                <View style={styles.modalTitleGroup}>
                  <Text style={styles.modalTitle}>Composer une commande</Text>
                  <Text style={styles.modalSubtitle}>Elle commencera par « À valider ».</Text>
                </View>
              </View>
              <Pressable disabled={saving} accessibilityLabel="Fermer" onPress={() => setFormVisible(false)}>
                <Ionicons name="close-circle" size={26} color="#98A2B3" />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.formContent}>
              <View style={styles.formSection}>
                <View style={styles.stepHeader}>
                  <View style={styles.stepNumber}><Text style={styles.stepNumberText}>1</Text></View>
                  <View>
                    <Text style={styles.stepTitle}>Choisir un fournisseur</Text>
                    <Text style={styles.stepSubtitle}>Les articles disponibles s’adapteront au choix.</Text>
                  </View>
                </View>
                {suppliers.length === 0 ? (
                  <Text style={styles.emptyText}>Ajoutez d’abord un fournisseur dans les paramètres.</Text>
                ) : (
                  <View style={styles.supplierOptions}>
                    {suppliers.map((supplier) => {
                      const selected = selectedSupplierId === supplier.id;
                      return (
                        <Pressable
                          key={supplier.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          style={[styles.supplierOption, selected && styles.supplierOptionActive]}
                          onPress={() => {
                            setSelectedSupplierId(supplier.id);
                            setLineQuantities({});
                          }}
                        >
                          <View style={[styles.supplierOptionIcon, selected && styles.supplierOptionIconActive]}>
                            <Ionicons name="business-outline" size={18} color={selected ? '#176B87' : '#697386'} />
                          </View>
                          <View style={styles.supplierOptionInfo}>
                            <Text style={[styles.supplierOptionText, selected && styles.supplierOptionTextActive]}>
                              {supplier.name}
                            </Text>
                            <Text style={styles.supplierOptionEmail}>{supplier.email}</Text>
                          </View>
                          <Ionicons
                            name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                            size={21}
                            color={selected ? '#176B87' : '#C7CDD5'}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>

              <View style={styles.formSection}>
                <View style={styles.stepHeader}>
                  <View style={[styles.stepNumber, !selectedSupplierId && styles.stepNumberMuted]}>
                    <Text style={styles.stepNumberText}>2</Text>
                  </View>
                  <View>
                    <Text style={styles.stepTitle}>Ajouter des articles</Text>
                    <Text style={styles.stepSubtitle}>Saisissez les quantités à commander.</Text>
                  </View>
                </View>
                {!selectedSupplierId ? (
                  <View style={styles.formHint}>
                    <Ionicons name="arrow-up-outline" size={17} color="#8A94A6" />
                    <Text style={styles.formHintText}>Sélectionnez d’abord un fournisseur.</Text>
                  </View>
                ) : availableItems.length === 0 ? (
                  <Text style={styles.emptyText}>Aucun article associé à ce fournisseur.</Text>
                ) : (
                  <View style={styles.itemOptions}>
                    {availableItems.map((item) => (
                      <View key={item.id} style={styles.itemOption}>
                        <View style={styles.itemOptionInfo}>
                          <Text style={styles.itemOptionName}>{item.name}</Text>
                          <Text style={styles.itemOptionUnit}>Unité : {item.unit}</Text>
                        </View>
                        <TextInput
                          accessibilityLabel={`Quantité de ${item.name}`}
                          value={lineQuantities[item.id] ?? ''}
                          onChangeText={(value) => setLineQuantities((current) => ({ ...current, [item.id]: value }))}
                          keyboardType="decimal-pad"
                          placeholder="0"
                          placeholderTextColor="#98A2B3"
                          style={styles.quantityInput}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <View style={styles.selectionSummary}>
                <Text style={styles.selectionCount}>{selectedLineCount} article{selectedLineCount === 1 ? '' : 's'}</Text>
                <Text style={styles.selectionHint}>À valider après création</Text>
              </View>
              <Pressable
                disabled={saving || suppliers.length === 0 || availableItems.length === 0}
                style={[
                  styles.saveButton,
                  (saving || suppliers.length === 0 || availableItems.length === 0) && styles.actionDisabled,
                ]}
                onPress={() => void createOrder()}
              >
                {saving ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <>
                    <Text style={styles.saveButtonText}>Créer</Text>
                    <Ionicons name="arrow-forward" size={17} color="#FFF" />
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={statusConfirmation !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusConfirmation(null)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <View
              style={[
                styles.confirmIcon,
                statusConfirmation?.status === 'cancelled' && styles.confirmIconDestructive,
              ]}
            >
              <Ionicons
                name={statusConfirmation?.status === 'received' ? 'cube-outline' : 'close-circle-outline'}
                size={24}
                color={statusConfirmation?.status === 'cancelled' ? '#C74646' : '#176B87'}
              />
            </View>
            <Text style={styles.confirmTitle}>
              {statusConfirmation?.status === 'received' ? 'Confirmer la réception' : 'Annuler cette commande ?'}
            </Text>
            <Text style={styles.confirmDescription}>
              {statusConfirmation?.status === 'received'
                ? `La réception de ${shortReference(statusConfirmation.order.id)} ajoutera ses quantités au stock.`
                : `${shortReference(statusConfirmation?.order.id ?? '')} sera conservée dans l’historique.`}
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                disabled={updatingOrderId !== null}
                style={styles.confirmCancel}
                onPress={() => setStatusConfirmation(null)}
              >
                <Text style={styles.confirmCancelText}>Retour</Text>
              </Pressable>
              <Pressable
                disabled={updatingOrderId !== null || statusConfirmation === null}
                style={[
                  styles.confirmSubmit,
                  statusConfirmation?.status === 'cancelled' && styles.confirmSubmitDestructive,
                  updatingOrderId !== null && styles.actionDisabled,
                ]}
                onPress={() => {
                  if (!statusConfirmation) return;
                  const { order, status } = statusConfirmation;
                  setStatusConfirmation(null);
                  runStatusChange(order, status);
                }}
              >
                <Text style={styles.confirmSubmitText}>
                  {statusConfirmation?.status === 'received' ? 'Réceptionner' : 'Annuler'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' },
  pageContent: { flexGrow: 1, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 42 },
  pageContentWide: { width: '100%', maxWidth: 1320, alignSelf: 'center', paddingHorizontal: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  heading: { flex: 1 },
  eyebrow: { color: '#176B87', fontSize: 10, fontWeight: '800', letterSpacing: 1.4, marginBottom: 5 },
  title: { color: '#182230', fontSize: 29, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: '#697386', fontSize: 13, lineHeight: 19, marginTop: 5 },
  addButton: { minHeight: 44, borderRadius: 12, backgroundColor: '#176B87', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 15 },
  addText: { color: '#FFF', fontWeight: '800', fontSize: 12 },
  overview: { backgroundColor: '#FFF', borderRadius: 18, borderWidth: 1, borderColor: '#E9EDF2', padding: 15, marginTop: 22 },
  overviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 13 },
  sectionTitle: { color: '#182230', fontSize: 16, fontWeight: '800' },
  sectionSubtitle: { color: '#8A94A6', fontSize: 11, marginTop: 4 },
  allFilter: { width: 92, minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#E3E7ED', borderRadius: 10, backgroundColor: '#FFF', paddingHorizontal: 9 },
  allFilterActive: { backgroundColor: '#182230', borderColor: '#182230' },
  allFilterText: { color: '#697386', fontSize: 11, fontWeight: '800' },
  allFilterTextActive: { color: '#FFF' },
  allFilterCount: { width: 25, color: '#697386', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 9 },
  filterCard: { width: '48%', minHeight: 76, justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#EDF0F4', backgroundColor: '#FCFDFE', paddingHorizontal: 12, paddingVertical: 10 },
  filterCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  filterLabel: { flexShrink: 1, color: '#344054', fontSize: 12, fontWeight: '800' },
  filterCount: { width: 30, fontSize: 19, fontWeight: '800', textAlign: 'right' },
  filterHint: { color: '#8A94A6', fontSize: 10, marginTop: 4 },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 12, padding: 12, marginTop: 14 },
  feedbackError: { backgroundColor: '#FFF0F0' },
  feedbackSuccess: { backgroundColor: '#EAF7F2' },
  feedbackContent: { flex: 1 },
  feedbackTitle: { color: '#182230', fontSize: 12, fontWeight: '800' },
  feedbackMessage: { color: '#697386', fontSize: 11, lineHeight: 16, marginTop: 3 },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFF0F0', borderRadius: 10, padding: 12, marginTop: 14 },
  errorText: { flex: 1, color: '#C74646', fontSize: 12 },
  retryText: { color: '#176B87', fontWeight: '800', fontSize: 11 },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 25, marginBottom: 12 },
  loader: { marginTop: 28 },
  emptyState: { minHeight: 250, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#E9EDF2', padding: 24 },
  emptyIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#EDF6F8', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { color: '#182230', fontSize: 17, fontWeight: '800' },
  emptyText: { color: '#8A94A6', fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 6 },
  emptyButton: { marginTop: 16, backgroundColor: '#176B87', borderRadius: 9, paddingHorizontal: 14, paddingVertical: 11 },
  emptyButtonText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  orderGrid: { gap: 11 },
  orderGridWide: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: { width: '100%', backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#E9EDF2', padding: 15 },
  cardWide: { width: '49.2%', marginBottom: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  orderId: { color: '#176B87', fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
  orderDate: { color: '#98A2B3', fontSize: 10, marginTop: 4 },
  status: { minHeight: 26, borderRadius: 13, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, gap: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: '800' },
  supplierBlock: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, marginTop: 14 },
  supplierIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#EAF4F6', alignItems: 'center', justifyContent: 'center' },
  supplierInfo: { flex: 1 },
  supplierName: { color: '#182230', fontSize: 13, fontWeight: '800' },
  supplierEmail: { color: '#8A94A6', fontSize: 10, marginTop: 3 },
  lineList: { marginTop: 15 },
  lineHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: '#F0F2F5', marginBottom: 3 },
  lineHeadingText: { color: '#98A2B3', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  lineCount: { color: '#697386', fontSize: 10, fontWeight: '700' },
  orderLine: { minHeight: 31, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lineName: { color: '#4B5565', fontSize: 11, flex: 1 },
  lineQuantity: { color: '#182230', fontSize: 11, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: '#F0F2F5', marginTop: 12, paddingTop: 12 },
  actionButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 10, paddingHorizontal: 10 },
  actionPrimary: { flex: 1, backgroundColor: '#176B87' },
  actionSecondary: { flex: 1, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E3E7ED' },
  actionDisabled: { opacity: 0.6 },
  actionText: { color: '#FFF', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  actionTextSecondary: { color: '#697386' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(24,34,48,0.48)', justifyContent: 'flex-end' },
  modalOverlayWide: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { maxHeight: '92%', backgroundColor: '#FFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 14 },
  modalCardWide: { width: '100%', maxWidth: 620, borderRadius: 22, paddingHorizontal: 24, paddingTop: 14 },
  modalHandle: { width: 38, height: 4, alignSelf: 'center', borderRadius: 2, backgroundColor: '#D9DEE5', marginBottom: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: '#EEF1F5' },
  modalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  modalIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#EAF4F6', alignItems: 'center', justifyContent: 'center' },
  modalTitleGroup: { flex: 1 },
  modalTitle: { color: '#182230', fontSize: 17, fontWeight: '800' },
  modalSubtitle: { color: '#8A94A6', fontSize: 11, marginTop: 3 },
  formContent: { paddingTop: 5, paddingBottom: 18 },
  formSection: { paddingTop: 14, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: '#EEF1F5' },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  stepNumber: { width: 29, height: 29, borderRadius: 15, backgroundColor: '#176B87', alignItems: 'center', justifyContent: 'center' },
  stepNumberMuted: { backgroundColor: '#AAB3C0' },
  stepNumberText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  stepTitle: { color: '#182230', fontSize: 13, fontWeight: '800' },
  stepSubtitle: { color: '#8A94A6', fontSize: 10, marginTop: 3 },
  supplierOptions: { gap: 7 },
  supplierOption: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, borderWidth: 1, borderColor: '#E9EDF2', backgroundColor: '#FFF', paddingHorizontal: 10 },
  supplierOptionActive: { borderColor: '#176B87', backgroundColor: '#F2FAFB' },
  supplierOptionIcon: { width: 35, height: 35, borderRadius: 10, backgroundColor: '#F1F3F6', alignItems: 'center', justifyContent: 'center' },
  supplierOptionIconActive: { backgroundColor: '#DFF0F3' },
  supplierOptionInfo: { flex: 1 },
  supplierOptionText: { color: '#344054', fontSize: 12, fontWeight: '700' },
  supplierOptionTextActive: { color: '#176B87' },
  supplierOptionEmail: { color: '#98A2B3', fontSize: 10, marginTop: 3 },
  formHint: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 10, backgroundColor: '#F7F9FB', paddingHorizontal: 12 },
  formHintText: { color: '#8A94A6', fontSize: 11 },
  itemOptions: { borderTopWidth: 1, borderTopColor: '#F0F2F5' },
  itemOption: { minHeight: 58, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F5', gap: 12 },
  itemOptionInfo: { flex: 1 },
  itemOptionName: { color: '#182230', fontSize: 12, fontWeight: '700' },
  itemOptionUnit: { color: '#98A2B3', fontSize: 10, marginTop: 3 },
  quantityInput: { width: 72, height: 39, borderWidth: 1, borderColor: '#DDE3EA', borderRadius: 10, backgroundColor: '#FFF', textAlign: 'center', color: '#182230', fontSize: 13, fontWeight: '700' },
  modalFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: '#EEF1F5', paddingTop: 12 },
  selectionSummary: { flex: 1 },
  selectionCount: { color: '#182230', fontSize: 12, fontWeight: '800' },
  selectionHint: { color: '#8A94A6', fontSize: 10, marginTop: 3 },
  saveButton: { minWidth: 112, minHeight: 43, flexDirection: 'row', borderRadius: 11, backgroundColor: '#176B87', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  saveButtonText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  confirmOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(24,34,48,0.5)', padding: 22 },
  confirmCard: { width: '100%', maxWidth: 380, alignItems: 'center', borderRadius: 20, backgroundColor: '#FFF', padding: 22 },
  confirmIcon: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: '#EAF4F6', marginBottom: 14 },
  confirmIconDestructive: { backgroundColor: '#FFF0F0' },
  confirmTitle: { color: '#182230', fontSize: 17, fontWeight: '800', textAlign: 'center' },
  confirmDescription: { color: '#697386', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 },
  confirmActions: { width: '100%', flexDirection: 'row', gap: 9, marginTop: 20 },
  confirmCancel: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: '#E3E7ED' },
  confirmCancelText: { color: '#697386', fontSize: 12, fontWeight: '800' },
  confirmSubmit: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#176B87' },
  confirmSubmitDestructive: { backgroundColor: '#C74646' },
  confirmSubmitText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
});
