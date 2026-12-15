import { View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl, Platform } from 'react-native';
import { useState, useEffect, useCallback, useRef } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ordersApi, OrderSummary } from '../../../services/api';
import { Colors } from '../../../constants/colors';
import OrderFormSheet from '../../../components/OrderFormSheet';
import CustomerFilterBanner from '../../../components/CustomerFilterBanner';
import Breadcrumbs from '../../../components/Breadcrumbs';
import { useCan } from '../../../store/auth';

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending:     { bg: '#FFF8E1', text: '#F57F17' },
  confirmed:   { bg: '#E3F2FD', text: '#1565C0' },
  in_progress: { bg: '#E8EAF6', text: '#283593' },
  ready:       { bg: '#FFF3E0', text: '#E65100' },
  delivered:   { bg: Colors.successLight, text: Colors.success },
  cancelled:   { bg: Colors.errorLight,   text: Colors.error   },
};
const PAY_COLORS: Record<string, { text: string }> = {
  pending: { text: Colors.error },
  partial: { text: '#E65100' },
  paid:    { text: Colors.success },
};

// Was one request with limit 100, so orders past the newest 100 were only
// reachable through search. Search still runs on the server over all orders.
const PAGE_SIZE = 20;

function fmtAmount(val: string) {
  const n = parseFloat(val || '0');
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}
function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
}

export default function OrdersScreen() {
  const may = useCan();
  const { customerId, customerName } = useLocalSearchParams<{ customerId?: string; customerName?: string }>();
  const [items, setItems]         = useState<OrderSummary[]>([]);
  const [search, setSearch]       = useState('');
  const [query, setQuery]         = useState('');  // search text once typing pauses
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [total, setTotal]         = useState(0);
  const [showForm, setShowForm]   = useState(false);
  const requestNo = useRef(0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // A new search or customer filter always starts again at page 1.
  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => { setPage(1); }, [customerId]);

  const fetchItems = useCallback(async (silent = false) => {
    // Only the latest request may update the list (fast page taps can
    // otherwise show an older page's response last).
    const req = ++requestNo.current;
    if (!silent) setLoading(true);
    try {
      const { data } = await ordersApi.list({
        search: query || undefined,
        customerId: customerId ? parseInt(customerId) : undefined,
        sort: 'orderDate',
        page,
        limit: PAGE_SIZE,
      });
      if (req !== requestNo.current) return;
      // The last page can empty out (orders deleted elsewhere) — step back.
      if (data.orders.length === 0 && page > 1) {
        setPage(Math.max(1, Math.ceil(data.total / PAGE_SIZE)));
        return;
      }
      setItems(data.orders);
      setTotal(data.total);
    } catch { if (req === requestNo.current) setItems([]); }
    finally { if (req === requestNo.current) { setLoading(false); setRefreshing(false); } }
  }, [query, customerId, page]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  // Silent refresh whenever this screen regains focus (e.g. after deleting an order in detail view)
  useFocusEffect(useCallback(() => { fetchItems(true); }, [fetchItems]));

  const renderItem = ({ item }: { item: OrderSummary }) => {
    const sc = STATUS_COLORS[item.status] ?? STATUS_COLORS.pending;
    const pc = PAY_COLORS[item.paymentStatus] ?? PAY_COLORS.pending;
    return (
      <TouchableOpacity style={styles.card} onPress={() => router.push(`/(app)/orders/${item.id}` as any)} activeOpacity={0.75}>
        <View style={styles.cardMain}>
          <View style={styles.cardTop}>
            <Text style={styles.orderNo}>{item.orderNo}</Text>
            <View style={[styles.badge, { backgroundColor: sc.bg }]}>
              <Text style={[styles.badgeText, { color: sc.text }]}>{item.status.replace('_', ' ').toUpperCase()}</Text>
            </View>
          </View>
          {item.customer && <Text style={styles.name} numberOfLines={1}>{item.customer.customerName}</Text>}
          {item.project  && <Text style={styles.sub}  numberOfLines={1}>{item.project.projectNo} · {item.project.name}</Text>}
          <View style={styles.meta}>
            <Text style={styles.amount}>{fmtAmount(item.totalAmount)}</Text>
            <Text style={[styles.payBadge, { color: pc.text }]}>{item.paymentStatus.toUpperCase()}</Text>
            <Text style={styles.date}>{fmtDate(item.orderDate)}</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Breadcrumbs moduleKey="orders" />
      {customerId && customerName ? (
        <CustomerFilterBanner
          name={customerName}
          onClear={() => router.setParams({ customerId: undefined, customerName: undefined })}
        />
      ) : null}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={16} color={Colors.textMuted} />
          <TextInput style={styles.searchInput} placeholder="Search orders, customers..." placeholderTextColor={Colors.textMuted}
            value={search} onChangeText={setSearch} autoCorrect={false} autoCapitalize="none"
            autoComplete="new-password" textContentType="none" importantForAutofill="no" />
          {search ? <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={16} color={Colors.textMuted} /></TouchableOpacity> : null}
        </View>
        <Text style={styles.totalText}>{total} orders</Text>
      </View>

      {loading ? <View style={styles.center}><ActivityIndicator size="large" color={Colors.accent} /></View> : (
        <FlatList data={items} keyExtractor={i => String(i.id)} renderItem={renderItem}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchItems(true); }} tintColor={Colors.accent} />}
          contentContainerStyle={styles.list} ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          ListEmptyComponent={<View style={styles.center}><Ionicons name="receipt-outline" size={48} color={Colors.textMuted} /><Text style={styles.emptyText}>No orders found</Text></View>}
          ListFooterComponent={total > PAGE_SIZE ? (
            <View style={styles.pager}>
              <TouchableOpacity style={[styles.pageBtn, page <= 1 && styles.pageBtnOff]} disabled={page <= 1}
                onPress={() => setPage((p) => p - 1)} activeOpacity={0.75}>
                <Ionicons name="chevron-back" size={16} color={Colors.textPrimary} />
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <View style={styles.pageInfo}>
                <Text style={styles.pageInfoMain}>Page {page} of {pages}</Text>
                <Text style={styles.pageInfoSub}>
                  {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
                </Text>
              </View>
              <TouchableOpacity style={[styles.pageBtn, page >= pages && styles.pageBtnOff]} disabled={page >= pages}
                onPress={() => setPage((p) => p + 1)} activeOpacity={0.75}>
                <Text style={styles.pageBtnText}>Next</Text>
                <Ionicons name="chevron-forward" size={16} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>
          ) : null}
        />
      )}

      {/* FAB */}
      {may('orders.create') && (
        <TouchableOpacity style={styles.fab} onPress={() => setShowForm(true)} activeOpacity={0.85}>
          <Ionicons name="add" size={26} color="#111" />
        </TouchableOpacity>
      )}

      <OrderFormSheet
        visible={showForm}
        onClose={() => setShowForm(false)}
        onSaved={(newId) => {
          if (newId) {
            // The order screen then offers the WhatsApp order confirmation.
            router.push(`/(app)/orders/${newId}?offerWhatsapp=1` as any);
          } else {
            fetchItems(true);
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  searchRow: { padding: 12, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.background, borderRadius: 8, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 10, height: 40 },
  searchInput: { flex: 1, fontSize: 14, color: Colors.textPrimary, ...Platform.select({ web: { outlineStyle: 'none' } }) },
  totalText: { fontSize: 12, color: Colors.textMuted },
  list: { padding: 12 },
  card: { backgroundColor: Colors.surface, borderRadius: 8, borderWidth: 1, borderColor: Colors.border, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardMain: { flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  orderNo: { fontSize: 12, fontWeight: '700', color: Colors.accent },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  badgeText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  name: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  sub:  { fontSize: 11, color: Colors.textSecondary, marginTop: 1, marginBottom: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  amount: { fontSize: 14, fontWeight: '800', color: Colors.textPrimary },
  payBadge: { fontSize: 10, fontWeight: '700' },
  date: { fontSize: 11, color: Colors.textMuted, marginLeft: 'auto' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60, gap: 10 },
  emptyText: { color: Colors.textSecondary, fontSize: 14 },
  // Bottom padding keeps Next clear of the floating + button.
  pager: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, marginBottom: 72 },
  pageBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 14,
    borderRadius: 8, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface,
  },
  pageBtnOff: { opacity: 0.4 },
  pageBtnText: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },
  pageInfo: { flex: 1, alignItems: 'center' },
  pageInfoMain: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },
  pageInfoSub: { fontSize: 11, color: Colors.textMuted, marginTop: 1 },
  fab: {
    position: 'absolute', bottom: 24, right: 20,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: Colors.accent,
    justifyContent: 'center', alignItems: 'center',
    elevation: 8,
    ...Platform.select({
      web: { boxShadow: '0 4px 8px rgba(0,0,0,0.25)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8 },
    }),
  },
});
