import { JwtTokenInspectorModal } from '@/components/JwtTokenInspectorModal';
import { LoginModal } from '@/components/LoginModal';
import { MenuItemCard } from '@/components/MenuItemCard';
import { MenuItemDetailModal } from '@/components/MenuItemDetailModal';
import { QrisPaymentCard } from '@/components/QrisPaymentCard';
import { ThemeModal } from '@/components/ThemeModal';
import { TopUpModal } from '@/components/TopUpModal';
import {
  DELIVERY_FEE,
  DELIVERY_LOCATIONS,
  DeliveryMethod,
  MenuItem,
} from '@/constants/canteenData';
import { useCanteen } from '@/context/CanteenContext';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const CATEGORIES = [
  { id: 'semua', label: 'Semua', icon: '🍽️' },
  { id: 'makanan-berat', label: 'Makanan', icon: '🍲' },
  { id: 'camilan', label: 'Camilan', icon: '🥟' },
  { id: 'minuman', label: 'Minuman', icon: '🥤' },
  { id: 'paket-hemat', label: 'Paket', icon: '⭐' },
  { id: 'sehat', label: 'Sehat', icon: '🥗' },
];

const QUICK_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'terlaris', label: 'Terlaris' },
  { id: 'rating', label: 'Rating 4.8+' },
  { id: 'murah', label: 'Di bawah 15rb' },
  { id: 'cepat', label: 'Cepat (< 5 mnt)' },
];

const PROMO_BANNERS = [
  {
    id: 1,
    tag: 'PROMO',
    title: 'Hemat Rp 3.000 · SMARTHEMAT',
    desc: 'Berlaku untuk semua paket favorit.',
    code: 'SMARTHEMAT',
    accent: '#FF5E1E',
    icon: '🍱',
  },
  {
    id: 2,
    tag: 'PRE-ORDER',
    title: 'Pesan Dulu, Bebas Antre',
    desc: 'Ambil hangat pas jam istirahat.',
    code: 'BEBASANTRE',
    accent: '#0284c7',
    icon: '⏱️',
  },
  {
    id: 3,
    tag: 'SMARTPAY',
    title: 'Cashback 10% · PAY10',
    desc: 'Khusus pembayaran SmartPay.',
    code: 'PAY10',
    accent: '#059669',
    icon: '🎁',
  },
];

const NOTE_CHIPS = ['Pedas', 'Tidak Pedas', 'Kuah Dipisah', 'Sedikit Es', 'Bungkus'];

export default function HomeScreen() {
  const {
    user,
    role,
    inspectMenuWithToken,
    menu,
    cart,
    addToCart,
    updateCartQty,
    updateCartItemNote,
    checkout,
    balance,
    activeTheme,
  } = useCanteen();

  const { width: screenWidth } = useWindowDimensions();
  const isDesktop = screenWidth >= 1024;
  const numColumns = isDesktop ? 3 : 2;

  const [selectedCategory, setSelectedCategory] = useState('semua');
  const [activeQuickFilter, setActiveQuickFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCartVisible, setIsCartVisible] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isTopUpModalOpen, setIsTopUpModalOpen] = useState(false);
  const [isJwtModalOpen, setIsJwtModalOpen] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [detailModalItem, setDetailModalItem] = useState<MenuItem | null>(null);

  const [promoIndex, setPromoIndex] = useState(0);
  const [isBalanceHidden, setIsBalanceHidden] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('SmartPay (Saldo Kartu)');
  const [pickupSlot, setPickupSlot] = useState('Istirahat 1 (09.45 - 10.15)');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('ambil');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [editingNoteItemId, setEditingNoteItemId] = useState<string | null>(null);

  // Voucher state
  const [voucherCode, setVoucherCode] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{ code: string; discount: number } | null>(null);

  const primaryColor = activeTheme?.primary || '#FF5E1E';
  const primaryDarkColor = activeTheme?.primaryDark || '#C2410C';
  const primarySoftColor = activeTheme?.primarySoft || '#fff7ed';

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return 'Selamat Pagi';
    if (hour >= 11 && hour < 15) return 'Selamat Siang';
    if (hour >= 15 && hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  }, []);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return menu.filter((item) => {
      const matchesCategory = selectedCategory === 'semua' || item.category === selectedCategory;
      const matchesSearch =
        item.name.toLowerCase().includes(q) ||
        item.stan.toLowerCase().includes(q);

      let matchesQuick = true;
      if (activeQuickFilter === 'terlaris') {
        matchesQuick = item.soldCount >= 50 || item.tags.includes('Terlaris') || item.tags.includes('Top Choice');
      } else if (activeQuickFilter === 'rating') {
        matchesQuick = item.rating >= 4.8;
      } else if (activeQuickFilter === 'murah') {
        matchesQuick = item.price <= 15000;
      } else if (activeQuickFilter === 'cepat') {
        matchesQuick = item.prepTime.includes('2') || item.prepTime.includes('3') || item.prepTime.includes('5');
      }

      return matchesCategory && matchesSearch && matchesQuick;
    });
  }, [menu, selectedCategory, searchQuery, activeQuickFilter]);

  // Pad baris terakhir grid agar kartu tetap proporsional di FlatList multi-kolom
  const gridData = useMemo(() => {
    const items: (MenuItem | null)[] = [...filteredMenu];
    const remainder = items.length % numColumns;
    if (remainder !== 0) {
      const padCount = numColumns - remainder;
      for (let i = 0; i < padCount; i++) {
        items.push(null);
      }
    }
    return items;
  }, [filteredMenu, numColumns]);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cart) {
      map.set(c.id, c.qty);
    }
    return map;
  }, [cart]);

  const cartTotalCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );
  const rawCartTotalPrice = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart]
  );
  const discountAmount = appliedVoucher ? appliedVoucher.discount : 0;
  const deliveryFee = deliveryMethod === 'antar' ? DELIVERY_FEE : 0;
  const cartTotalPrice = Math.max(0, rawCartTotalPrice - discountAmount + deliveryFee);
  const isBalanceInsufficient = paymentMethod.includes('SmartPay') && balance < cartTotalPrice;

  const handleApplyVoucher = useCallback(() => {
    const code = voucherCode.trim().toUpperCase();
    if (!code) return;

    if (code === 'SMARTHEMAT') {
      setAppliedVoucher({ code: 'SMARTHEMAT', discount: 3000 });
      const msg = 'Voucher SMARTHEMAT aktif! Potongan Rp 3.000.';
      if (Platform.OS === 'web') alert(msg);
      else Alert.alert('Voucher Berhasil 🎉', msg);
    } else if (code === 'PAY10') {
      const discount = Math.round(rawCartTotalPrice * 0.1);
      setAppliedVoucher({ code: 'PAY10', discount });
      const msg = `Voucher PAY10 aktif! Cashback 10% (Rp ${discount.toLocaleString('id-ID')}).`;
      if (Platform.OS === 'web') alert(msg);
      else Alert.alert('Voucher Berhasil 🎉', msg);
    } else {
      const msg = 'Kode voucher tidak valid. Gunakan SMARTHEMAT atau PAY10.';
      if (Platform.OS === 'web') alert(msg);
      else Alert.alert('Voucher Tidak Valid', msg);
    }
  }, [voucherCode, rawCartTotalPrice]);

  const handleSimulateCardTap = useCallback(() => {
    const msg = `📡 Kartu RFID SmartPay (${user?.name || 'Siswa'}) terdeteksi di mesin kasir!\nSinyal: Kuat (NFC Aktif)\nSaldo Terdaftar: Rp ${balance.toLocaleString('id-ID')}`;
    if (Platform.OS === 'web') alert(msg);
    else Alert.alert('NFC SmartPay Terbaca ⚡', msg);
  }, [user?.name, balance]);

  const handleCheckout = useCallback(() => {
    if (cart.length === 0) return;

    if (deliveryMethod === 'antar' && !deliveryLocation.trim()) {
      const msg = 'Harap isi lokasi pengantaran (misal: Ruang Kelas XII MIPA 2 / Perpustakaan).';
      if (Platform.OS === 'web') alert(msg);
      else Alert.alert('Lokasi Antar Belum Diisi', msg);
      return;
    }

    if (isBalanceInsufficient) {
      const msg = 'Saldo SmartPay Anda tidak mencukupi untuk pesanan ini. Silakan isi saldo terlebih dahulu.';
      if (Platform.OS === 'web') alert(msg);
      else Alert.alert('Saldo Tidak Cukup', msg);
      return;
    }

    const cleanStudentIdentity =
      user?.nim && user?.majorOrClass
        ? `${user.nim} • ${user.majorOrClass}`
        : user?.majorOrClass || user?.nim || user?.detail;

    const queueNum = checkout(
      paymentMethod,
      pickupSlot,
      user?.name,
      cleanStudentIdentity,
      discountAmount,
      {
        method: deliveryMethod,
        location: deliveryMethod === 'antar' ? deliveryLocation.trim() : undefined,
        note: deliveryMethod === 'antar' ? deliveryNote.trim() : undefined,
        fee: deliveryFee,
      }
    );
    setIsCartVisible(false);
    setAppliedVoucher(null);
    setVoucherCode('');

    const methodInfo =
      deliveryMethod === 'antar'
        ? `Pesanan akan diantar ke: ${deliveryLocation.trim()}.`
        : 'Silakan ambil di stan kantin sesuai jadwal.';
    const successMsg = `Pesanan Berhasil Disimpan!\nNomor Antrean Anda: ${queueNum}.\n${methodInfo}\nAnda akan menerima notifikasi & getaran saat pesanan selesai.`;
    if (Platform.OS === 'web') alert(successMsg);
    else Alert.alert('Pesanan Diterima 🎉', successMsg);
  }, [
    cart.length,
    deliveryMethod,
    deliveryLocation,
    deliveryNote,
    deliveryFee,
    isBalanceInsufficient,
    checkout,
    paymentMethod,
    pickupSlot,
    user,
    discountAmount,
  ]);

  const handleInspectMenu = useCallback(async (item: MenuItem) => {
    try {
      const res = await inspectMenuWithToken(item.id);
      if (res.success && res.data) {
        const info = `Menu: ${res.data.name}\nHarga: Rp ${res.data.price.toLocaleString('id-ID')}\nStan: ${res.data.stan}\nStok: ${res.data.stock} porsi\nToken JWT Bearer: Terverifikasi Valid`;
        if (Platform.OS === 'web') alert(info);
        else Alert.alert('Detail API Menu (JWT) 🔑', info);
      }
    } catch {
      // ignore
    }
  }, [inspectMenuWithToken]);

  const handleOpenDetail = useCallback((item: MenuItem) => {
    setDetailModalItem(item);
  }, []);

  const getRibbonForCategory = useCallback((cat: string, stock: number) => {
    if (stock === 0) return { label: 'HABIS', bg: '#ef4444' };
    if (stock <= 5) return { label: `SISA ${stock}`, bg: '#f59e0b' };
    switch (cat) {
      case 'paket-hemat':
        return { label: 'COMBO', bg: '#8b5cf6' };
      case 'makanan-berat':
        return { label: 'FAVORIT', bg: primaryColor };
      case 'minuman':
        return { label: 'SEGAR', bg: '#0284c7' };
      case 'sehat':
        return { label: 'SEHAT', bg: '#10b981' };
      default:
        return null;
    }
  }, [primaryColor]);

  const currentPromo = PROMO_BANNERS[promoIndex];

  const renderMenuItem = useCallback(
    ({ item }: { item: MenuItem | null }) => {
      if (!item) {
        return <View style={{ flex: 1 }} />;
      }
      return (
        <MenuItemCard
          item={item}
          cartQty={cartQtyMap.get(item.id) ?? 0}
          primaryColor={primaryColor}
          ribbon={getRibbonForCategory(item.category, item.stock)}
          onPressDetail={handleOpenDetail}
          onLongPressInspect={handleInspectMenu}
          onAdd={addToCart}
          onUpdateQty={updateCartQty}
        />
      );
    },
    [cartQtyMap, primaryColor, getRibbonForCategory, handleOpenDetail, handleInspectMenu, addToCart, updateCartQty]
  );

  const keyExtractor = useCallback((item: MenuItem | null, index: number) => (item ? item.id : `spacer-${index}`), []);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        key={`menu-grid-${numColumns}`}
        data={gridData}
        numColumns={numColumns}
        keyExtractor={keyExtractor}
        renderItem={renderMenuItem}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={Platform.OS !== 'web'}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        columnWrapperStyle={styles.menuGridColumnWrapper}
        contentContainerStyle={[
          styles.scrollContent,
          cartTotalCount > 0 && { paddingBottom: 96 },
        ]}
        ListHeaderComponent={
          <View style={styles.listHeaderStack}>
            {/* 1. Header Minimalis */}
            <View style={styles.headerRow}>
              <View style={styles.greetingBox}>
                <Text style={styles.greetingSubtext}>{greeting}</Text>
                <Text style={styles.greetingName} numberOfLines={1}>
                  {user ? user.name : 'Tamu'}
                </Text>
              </View>

              <View style={styles.headerRightActions}>
                <TouchableOpacity
                  onPress={() => setIsThemeModalOpen(true)}
                  style={styles.headerCircleBtn}
                  accessibilityLabel="Ganti Tema">
                  <Text style={{ fontSize: 15 }}>{activeTheme?.icon || '🎨'}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => router.push('/pengaturan' as any)}
                  style={styles.avatarCircle}
                  accessibilityLabel="Buka Profil">
                  <Text style={{ fontSize: 17 }}>
                    {user?.avatar || (user?.role === 'pengelola' ? '👨‍🍳' : '🎓')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 2. SmartPay Compact Wallet */}
            {role === 'siswa' && (
              <View style={styles.smartPayCard}>
                <TouchableOpacity
                  style={styles.smartPayLeft}
                  activeOpacity={0.8}
                  onPress={handleSimulateCardTap}
                  onLongPress={() => setIsJwtModalOpen(true)}>
                  <Text style={styles.smartPayBrandTitle}>SmartPay</Text>
                  <View style={styles.smartPayBalanceRow}>
                    <Text style={styles.smartPayBalanceValue}>
                      {isBalanceHidden ? 'Rp ••••••' : `Rp ${balance.toLocaleString('id-ID')}`}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setIsBalanceHidden(!isBalanceHidden)}
                      hitSlop={8}
                      style={styles.eyeToggleBtn}>
                      <Text style={styles.eyeToggleText}>{isBalanceHidden ? '👁️' : '🙈'}</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>

                <View style={styles.smartPayRightActions}>
                  <TouchableOpacity
                    onPress={() => router.push('/antrean' as any)}
                    style={styles.riwayatBtn}
                    activeOpacity={0.8}>
                    <Text style={styles.riwayatBtnText}>Riwayat</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setIsTopUpModalOpen(true)}
                    style={[styles.topUpPillBtn, { backgroundColor: primaryColor }]}
                    activeOpacity={0.85}>
                    <Text style={styles.topUpPillText}>+ Isi Saldo</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* 3. Banner Promo Ringkas */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => {
                if (currentPromo.code === 'SMARTHEMAT') {
                  setVoucherCode('SMARTHEMAT');
                  setIsCartVisible(true);
                } else {
                  setPromoIndex((prev) => (prev + 1) % PROMO_BANNERS.length);
                }
              }}
              style={styles.promoCard}>
              <View style={styles.promoLeftContent}>
                <Text style={[styles.promoTagText, { color: primaryDarkColor }]}>
                  {currentPromo.tag}
                </Text>
                <Text style={styles.promoHeading} numberOfLines={1}>
                  {currentPromo.title}
                </Text>
                <View style={styles.promoCtaRow}>
                  <View style={[styles.promoCtaBtn, { backgroundColor: primaryColor }]}>
                    <Text style={styles.promoCtaBtnText}>Pakai</Text>
                  </View>
                  <View style={styles.promoDotsContainer}>
                    {PROMO_BANNERS.map((_, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.promoMiniDot,
                          idx === promoIndex && [styles.promoMiniDotActive, { backgroundColor: primaryColor }],
                        ]}
                      />
                    ))}
                  </View>
                </View>
              </View>
              <View style={styles.promoRightVisual}>
                <View style={[styles.promoIconCircle, { backgroundColor: primarySoftColor }]}>
                  <Text style={{ fontSize: 30 }}>{currentPromo.icon}</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* 4. Search & Kategori */}
            <View style={styles.searchBarWrapper}>
              <Text style={styles.searchBarIcon}>🔍</Text>
              <TextInput
                style={styles.searchBarInput}
                placeholder="Cari makanan atau minuman..."
                placeholderTextColor="#94a3b8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            {searchQuery !== '' && (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
                <Text style={{ color: '#64748b', fontSize: 12, fontWeight: 'bold' }}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Kategori Menu (Clean Horizontal Chips) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScrollContent}
            style={styles.categoriesScroll}>
            {CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => setSelectedCategory(cat.id)}
                  style={[
                    styles.categoryChip,
                    isActive
                      ? [styles.categoryChipActive, { backgroundColor: primaryColor, borderColor: primaryColor }]
                      : styles.categoryChipInactive,
                  ]}
                  activeOpacity={0.8}>
                  <Text style={styles.categoryChipIcon}>{cat.icon}</Text>
                  <Text
                    style={[
                      styles.categoryChipText,
                      isActive ? styles.categoryChipTextActive : styles.categoryChipTextInactive,
                    ]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Quick Filters (Paling Laris, Rating, Harga) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickFiltersContent}
            style={styles.quickFiltersScroll}>
            {QUICK_FILTERS.map((qf) => {
              const isActive = activeQuickFilter === qf.id;
              return (
                <TouchableOpacity
                  key={qf.id}
                  onPress={() => setActiveQuickFilter(qf.id)}
                  style={[
                    styles.quickFilterPill,
                    isActive && [styles.quickFilterPillActive, { borderColor: primaryColor, backgroundColor: primarySoftColor }],
                  ]}
                  activeOpacity={0.8}>
                  <Text
                    style={[
                      styles.quickFilterText,
                      isActive && { color: primaryDarkColor, fontWeight: '800' },
                    ]}>
                    {qf.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Section Header */}
          <View style={styles.menuSectionHeaderRow}>
            <Text style={styles.menuSectionTitle}>Menu</Text>
            <Text style={styles.menuSectionSubtitle}>
              {filteredMenu.length} tersedia
            </Text>
          </View>
        </View>
        }
      />

      {/* Compact Bottom Cart Bar — selalu tepat di atas bottom tab bar */}
      {cartTotalCount > 0 && (
        <View style={styles.floatingCartContainer}>
          <TouchableOpacity
            onPress={() => setIsCartVisible(true)}
            activeOpacity={0.9}
            style={styles.floatingCartInner}>
            <View style={styles.floatingCartLeft}>
              <View style={[styles.cartBadgeInline, { backgroundColor: primaryColor }]}>
                <Text style={styles.cartBadgeInlineText}>{cartTotalCount}</Text>
              </View>
              <View>
                <Text style={styles.cartTotalText}>
                  Rp {cartTotalPrice.toLocaleString('id-ID')}
                </Text>
                <Text style={styles.cartItemsCountText}>
                  {cartTotalCount} item
                </Text>
              </View>
            </View>

            <View style={[styles.checkoutMainBtn, { backgroundColor: primaryColor }]}>
              <Text style={styles.checkoutMainBtnText}>Lihat Pesanan →</Text>
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* Modal Keranjang & Checkout */}
      <Modal visible={isCartVisible} animationType="slide" transparent onRequestClose={() => setIsCartVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Rincian Pesanan</Text>
                <Text style={styles.modalSubtitle}>
                  {cartTotalCount} item • {deliveryMethod === 'antar' ? 'Diantar ke Lokasi' : 'Diambil di Stan'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setIsCartVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {cart.map((cartItem) => (
                <View key={cartItem.id} style={styles.cartCard}>
                  <View style={styles.cartRowTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cartItemTitle}>{cartItem.name}</Text>
                      <Text style={[styles.cartItemPrice, { color: primaryColor }]}>
                        Rp {cartItem.price.toLocaleString('id-ID')}
                      </Text>
                    </View>

                    <View style={styles.qtyControl}>
                      <TouchableOpacity
                        onPress={() => updateCartQty(cartItem.id, cartItem.qty - 1)}
                        style={styles.qtyBtn}>
                        <Text style={styles.qtyBtnText}>-</Text>
                      </TouchableOpacity>
                      <Text style={styles.qtyText}>{cartItem.qty}</Text>
                      <TouchableOpacity
                        onPress={() => updateCartQty(cartItem.id, cartItem.qty + 1)}
                        style={styles.qtyBtn}>
                        <Text style={styles.qtyBtnText}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.itemSubtotalRow}>
                    <Text style={styles.itemSubtotalLabel}>Subtotal</Text>
                    <Text style={styles.itemSubtotalVal}>
                      Rp {(cartItem.price * cartItem.qty).toLocaleString('id-ID')}
                    </Text>
                  </View>

                  {/* Notes per Item */}
                  <View style={styles.notesSection}>
                    <View style={styles.notesHeaderRow}>
                      <Text style={styles.notesLabel}>Catatan Stan:</Text>
                      {editingNoteItemId !== cartItem.id && (
                        <TouchableOpacity onPress={() => setEditingNoteItemId(cartItem.id)}>
                          <Text style={[styles.editNoteBtnText, { color: primaryColor }]}>
                            {cartItem.note ? 'Ubah' : '+ Tambah Catatan'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {editingNoteItemId === cartItem.id ? (
                      <View style={styles.noteInputBox}>
                        <TextInput
                          style={styles.noteInput}
                          placeholder="Contoh: jangan pedas, kuah dipisah..."
                          placeholderTextColor="#94a3b8"
                          value={cartItem.note || ''}
                          onChangeText={(txt) => updateCartItemNote(cartItem.id, txt)}
                        />
                        <View style={styles.quickChipsRow}>
                          {NOTE_CHIPS.map((chip) => (
                            <TouchableOpacity
                              key={chip}
                              onPress={() => {
                                const current = cartItem.note ? `${cartItem.note}, ${chip}` : chip;
                                updateCartItemNote(cartItem.id, current);
                              }}
                              style={styles.chipBtn}>
                              <Text style={styles.chipText}>+{chip}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <TouchableOpacity
                          onPress={() => setEditingNoteItemId(null)}
                          style={[styles.saveNoteBtn, { backgroundColor: primaryColor }]}>
                          <Text style={styles.saveNoteBtnText}>✓ Simpan Catatan</Text>
                        </TouchableOpacity>
                      </View>
                    ) : cartItem.note ? (
                      <Text style={styles.noteSavedText}>&quot;{cartItem.note}&quot;</Text>
                    ) : (
                      <Text style={styles.noNotePlaceholder}>Tidak ada catatan khusus</Text>
                    )}
                  </View>
                </View>
              ))}

              <View style={styles.divider} />

              {/* Voucher Code Box */}
              <View style={styles.voucherBox}>
                <Text style={styles.formLabel}>Kode Voucher Promo</Text>
                <View style={styles.voucherInputRow}>
                  <TextInput
                    style={styles.voucherInput}
                    placeholder="Masukkan voucher (SMARTHEMAT)"
                    placeholderTextColor="#94a3b8"
                    value={voucherCode}
                    onChangeText={setVoucherCode}
                    autoCapitalize="characters"
                  />
                  <TouchableOpacity
                    onPress={handleApplyVoucher}
                    style={[styles.voucherApplyBtn, { backgroundColor: primaryColor }]}>
                    <Text style={styles.voucherApplyBtnText}>Gunakan</Text>
                  </TouchableOpacity>
                </View>

                {appliedVoucher && (
                  <View style={styles.appliedVoucherBadge}>
                    <Text style={styles.appliedVoucherText}>
                      ✓ Voucher {appliedVoucher.code} Aktif (-Rp {appliedVoucher.discount.toLocaleString('id-ID')})
                    </Text>
                    <TouchableOpacity onPress={() => setAppliedVoucher(null)}>
                      <Text style={styles.removeVoucherText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Pilihan Metode Penerimaan: Diambil vs Diantar */}
              <Text style={styles.formLabel}>Metode Penerimaan Pesanan</Text>
              <View style={styles.deliveryToggleRow}>
                <TouchableOpacity
                  onPress={() => setDeliveryMethod('ambil')}
                  activeOpacity={0.85}
                  style={[
                    styles.deliveryOptionCard,
                    deliveryMethod === 'ambil' && {
                      backgroundColor: primarySoftColor,
                      borderColor: primaryColor,
                    },
                  ]}>
                  <Text style={styles.deliveryOptionIcon}>🏃</Text>
                  <Text
                    style={[
                      styles.deliveryOptionTitle,
                      deliveryMethod === 'ambil' && { color: primaryDarkColor },
                    ]}>
                    Ambil Sendiri
                  </Text>
                  <Text style={styles.deliveryOptionSub}>Gratis • Ambil di stan</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setDeliveryMethod('antar');
                    if (!deliveryLocation && user?.majorOrClass) {
                      setDeliveryLocation(user.majorOrClass);
                    }
                  }}
                  activeOpacity={0.85}
                  style={[
                    styles.deliveryOptionCard,
                    deliveryMethod === 'antar' && {
                      backgroundColor: primarySoftColor,
                      borderColor: primaryColor,
                    },
                  ]}>
                  <Text style={styles.deliveryOptionIcon}>🛵</Text>
                  <Text
                    style={[
                      styles.deliveryOptionTitle,
                      deliveryMethod === 'antar' && { color: primaryDarkColor },
                    ]}>
                    Diantar
                  </Text>
                  <Text style={styles.deliveryOptionSub}>
                    +Rp {DELIVERY_FEE.toLocaleString('id-ID')} • Ke lokasi
                  </Text>
                </TouchableOpacity>
              </View>

              {deliveryMethod === 'antar' && (
                <View style={styles.deliveryDetailsBox}>
                  <Text style={styles.deliveryDetailsLabel}>Lokasi Pengantaran *</Text>
                  <TextInput
                    style={styles.deliveryInput}
                    placeholder="Contoh: Ruang Kelas XII MIPA 2 / Lab Komputer"
                    placeholderTextColor="#94a3b8"
                    value={deliveryLocation}
                    onChangeText={setDeliveryLocation}
                  />
                  <View style={styles.deliveryChipsWrap}>
                    {DELIVERY_LOCATIONS.map((loc) => (
                      <TouchableOpacity
                        key={loc}
                        onPress={() => setDeliveryLocation(loc)}
                        style={[
                          styles.deliveryChip,
                          deliveryLocation === loc && {
                            backgroundColor: primarySoftColor,
                            borderColor: primaryColor,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.deliveryChipText,
                            deliveryLocation === loc && { color: primaryDarkColor, fontWeight: '800' },
                          ]}>
                          {loc}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={[styles.deliveryDetailsLabel, { marginTop: 8 }]}>
                    Catatan Pengantaran (Opsional)
                  </Text>
                  <TextInput
                    style={styles.deliveryInput}
                    placeholder="Contoh: Titip di meja depan / hubungi saat tiba"
                    placeholderTextColor="#94a3b8"
                    value={deliveryNote}
                    onChangeText={setDeliveryNote}
                  />
                </View>
              )}

              <Text style={[styles.formLabel, { marginTop: 8 }]}>
                {deliveryMethod === 'antar' ? 'Waktu Pengantaran' : 'Waktu Pengambilan di Stan'}
              </Text>
              {[
                'Istirahat 1 (09.45 - 10.15)',
                'Istirahat 2 (12.00 - 12.30)',
                'Jam Pulang Sekolah (15.00 - 15.30)',
              ].map((slot) => (
                <TouchableOpacity
                  key={slot}
                  onPress={() => setPickupSlot(slot)}
                  style={[
                    styles.optionPill,
                    pickupSlot === slot && {
                      backgroundColor: primarySoftColor,
                      borderColor: primaryColor,
                    },
                  ]}>
                  <Text style={pickupSlot === slot ? [styles.optionTextActive, { color: primaryDarkColor }] : styles.optionText}>
                    {pickupSlot === slot ? '🔘 ' : '⚪ '} {slot}
                  </Text>
                </TouchableOpacity>
              ))}

              <Text style={[styles.formLabel, { marginTop: 14 }]}>Metode Pembayaran</Text>
              {[
                { name: 'SmartPay (Saldo Kartu)', desc: `Saldo Anda: Rp ${balance.toLocaleString('id-ID')}` },
                { name: 'QRIS Sekolah Digital', desc: 'Scan QRIS dinamis — bebas biaya admin' },
                { name: 'Tunai di Kasir Kantin', desc: deliveryMethod === 'antar' ? 'Bayar uang pas saat pesanan tiba' : 'Bayar uang pas saat mengambil' },
              ].map((m) => (
                <TouchableOpacity
                  key={m.name}
                  onPress={() => setPaymentMethod(m.name)}
                  style={[
                    styles.optionPill,
                    paymentMethod === m.name && {
                      backgroundColor: primarySoftColor,
                      borderColor: primaryColor,
                    },
                  ]}>
                  <View style={{ flex: 1 }}>
                    <Text style={paymentMethod === m.name ? [styles.optionTextActive, { color: primaryDarkColor }] : styles.optionText}>
                      {paymentMethod === m.name ? '🔘 ' : '⚪ '} {m.name}
                    </Text>
                    <Text style={styles.optionSubtext}>{m.desc}</Text>
                  </View>
                </TouchableOpacity>
              ))}

              {paymentMethod.includes('QRIS') && (
                <View style={{ marginTop: 8 }}>
                  <QrisPaymentCard
                    amount={cartTotalPrice}
                    purposeLabel={
                      deliveryMethod === 'antar'
                        ? `Pesanan Diantar • ${deliveryLocation || 'Lokasi Sekolah'}`
                        : 'Pesanan Ambil di Stan Kantin'
                    }
                    referencePrefix="ORDER"
                    primaryColor={primaryColor}
                    size={172}
                  />
                </View>
              )}

              <View style={styles.totalCalcCard}>
                <View style={styles.calcRow}>
                  <Text style={styles.calcLabel}>Total Harga ({cartTotalCount} item)</Text>
                  <Text style={styles.calcValue}>Rp {rawCartTotalPrice.toLocaleString('id-ID')}</Text>
                </View>
                {deliveryMethod === 'antar' && (
                  <View style={styles.calcRow}>
                    <Text style={styles.calcLabel}>Biaya Pengantaran</Text>
                    <Text style={styles.calcValue}>
                      Rp {DELIVERY_FEE.toLocaleString('id-ID')}
                    </Text>
                  </View>
                )}
                {appliedVoucher && (
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcLabel, { color: '#059669' }]}>Diskon Voucher</Text>
                    <Text style={[styles.calcValue, { color: '#059669' }]}>
                      -Rp {appliedVoucher.discount.toLocaleString('id-ID')}
                    </Text>
                  </View>
                )}
                <View style={[styles.calcRow, styles.calcTotalRow]}>
                  <Text style={styles.calcTotalLabel}>Total Tagihan</Text>
                  <Text style={[styles.calcTotalVal, { color: primaryColor }]}>
                    Rp {cartTotalPrice.toLocaleString('id-ID')}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                disabled={isBalanceInsufficient}
                onPress={handleCheckout}
                style={[
                  styles.confirmOrderBtn,
                  { backgroundColor: primaryColor },
                  isBalanceInsufficient && styles.confirmOrderBtnDisabled,
                ]}>
                <Text style={styles.confirmOrderBtnText}>
                  {isBalanceInsufficient
                    ? 'Saldo Tidak Cukup'
                    : paymentMethod.includes('QRIS')
                    ? 'Saya Sudah Bayar QRIS & Konfirmasi ➔'
                    : deliveryMethod === 'antar'
                    ? 'Pesan & Antar Sekarang ➔'
                    : 'Konfirmasi Pesanan Sekarang ➔'}
                </Text>
              </TouchableOpacity>
              <View style={{ height: 30 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Item Detail */}
      <MenuItemDetailModal
        item={detailModalItem}
        visible={detailModalItem !== null}
        onClose={() => setDetailModalItem(null)}
      />

      {/* Modal Top Up */}
      <TopUpModal
        visible={isTopUpModalOpen}
        onClose={() => setIsTopUpModalOpen(false)}
      />

      {/* Modal Switch Theme */}
      <ThemeModal
        visible={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
      />

      {/* Modal Login */}
      <LoginModal
        visible={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      {/* Modal JWT Token Inspector */}
      <JwtTokenInspectorModal
        visible={isJwtModalOpen}
        onClose={() => setIsJwtModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingTop: Platform.OS === 'web' ? 56 : 0,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 1040,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
  },
  listHeaderStack: {
    gap: 12,
    marginBottom: 10,
  },
  menuSectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  cartBadgeInline: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeInlineText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  menuGridColumnWrapper: {
    gap: 12,
    marginBottom: 12,
  },
  mainWrapper: {
    width: '100%',
    maxWidth: 1040,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 16,
  },

  // 1. Header Minimalis
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  greetingBox: {
    flex: 1,
  },
  greetingSubtext: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  greetingName: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  roleBadgeCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  roleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  roleTextCompact: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '700',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  cartBadgeDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  cartBadgeDotText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // 2. Redesign SmartPay: Digital Wallet Compact
  smartPayCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  smartPayLeft: {
    flex: 1,
    gap: 2,
  },
  smartPayHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smartPayBrandIcon: {
    fontSize: 13,
  },
  smartPayBrandTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  rfidTag: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  rfidTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
  },
  jwtMiniLink: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: '#f1f5f9',
  },
  jwtMiniLinkText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
  },
  smartPayBalanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginVertical: 1,
  },
  smartPayBalanceValue: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.4,
  },
  eyeToggleBtn: {
    padding: 2,
  },
  eyeToggleText: {
    fontSize: 13,
  },
  smartPayHolderText: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  smartPayRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 10,
  },
  topUpPillBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  topUpPillText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  tapRfidBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  tapRfidText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
  },
  smartPaySubActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  riwayatBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  riwayatBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },

  // 3. Redesign Promo Banner Card
  promoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  promoLeftContent: {
    flex: 1,
    gap: 4,
  },
  promoTagBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  promoTagText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  promoHeading: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  promoSubhead: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 15,
  },
  promoCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  promoCtaBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  promoCtaBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  promoDotsContainer: {
    flexDirection: 'row',
    gap: 4,
  },
  promoMiniDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#cbd5e1',
  },
  promoMiniDotActive: {
    width: 14,
  },
  promoRightVisual: {
    marginLeft: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  promoIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // 4. Search Bar
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  searchBarIcon: {
    fontSize: 14,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    height: '100%',
  },
  clearSearchBtn: {
    padding: 4,
  },

  // Categories Horizontal Scroll
  categoriesScroll: {
    marginHorizontal: -4,
  },
  categoriesScrollContent: {
    gap: 8,
    paddingHorizontal: 4,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    gap: 5,
  },
  categoryChipActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  categoryChipInactive: {
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
  },
  categoryChipIcon: {
    fontSize: 13,
  },
  categoryChipText: {
    fontSize: 12,
  },
  categoryChipTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  categoryChipTextInactive: {
    color: '#475569',
    fontWeight: '700',
  },

  // Quick Filters
  quickFiltersScroll: {
    marginHorizontal: -4,
  },
  quickFiltersContent: {
    gap: 6,
    paddingHorizontal: 4,
  },
  quickFilterPill: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  quickFilterPillActive: {
    borderWidth: 1.2,
  },
  quickFilterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },

  // Section Header
  menuSectionHeader: {
    marginTop: 4,
  },
  menuSectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  menuSectionSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },

  // 5. Menu Items Grid (Responsive & Compact)
  menuGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  foodCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 4,
  },
  foodImageContainer: {
    position: 'relative',
    width: '100%',
    height: 120,
    backgroundColor: '#f1f5f9',
  },
  foodImage: {
    width: '100%',
    height: '100%',
  },
  foodRibbonBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  foodRibbonText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  foodRatingBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  foodRatingText: {
    color: '#fde047',
    fontSize: 9,
    fontWeight: '800',
  },
  foodDetails: {
    padding: 10,
    gap: 4,
  },
  foodStanLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  foodStanText: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '700',
    flex: 1,
  },
  foodPrepText: {
    fontSize: 9,
    color: '#64748b',
    fontWeight: '600',
  },
  foodTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: 17,
    height: 34,
  },
  foodFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  foodPrice: {
    fontSize: 13,
    fontWeight: '900',
  },
  foodStockMini: {
    fontSize: 9,
    color: '#059669',
    fontWeight: '700',
  },
  miniAddBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  miniAddBtnDisabled: {
    backgroundColor: '#cbd5e1',
  },
  miniAddBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  miniStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 2,
    gap: 4,
  },
  miniStepperBtn: {
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  miniStepperBtnText: {
    fontSize: 12,
    fontWeight: '900',
  },
  miniStepperQty: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },

  // Floating Cart Bar (docked tab bar di bawah TabSlot sehingga bottom: 12 aman)
  floatingCartContainer: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 20,
  },
  floatingCartInner: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },
  floatingCartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cartIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  cartCountPill: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  cartCountPillText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  cartTotalText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  cartItemsCountText: {
    color: '#94a3b8',
    fontSize: 10,
  },
  checkoutMainBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  checkoutMainBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0f172a',
  },
  modalSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalCloseText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#64748b',
  },
  modalBody: {
    marginVertical: 12,
  },
  cartCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  cartRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cartItemTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  cartItemPrice: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 1,
  },
  qtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
  },
  qtyBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  qtyBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0f172a',
  },
  qtyText: {
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 4,
  },
  itemSubtotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 6,
    marginTop: 2,
  },
  itemSubtotalLabel: {
    fontSize: 10,
    color: '#64748b',
  },
  itemSubtotalVal: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  notesSection: {
    marginTop: 4,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  notesHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  notesLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '700',
  },
  editNoteBtnText: {
    fontSize: 10,
    fontWeight: '800',
  },
  noteInputBox: {
    marginTop: 6,
    gap: 6,
  },
  noteInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    color: '#0f172a',
  },
  quickChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  chipBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  chipText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#475569',
  },
  saveNoteBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 2,
  },
  saveNoteBtnText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  noteSavedText: {
    fontSize: 11,
    fontStyle: 'italic',
    color: '#334155',
    marginTop: 2,
  },
  noNotePlaceholder: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: 12,
  },
  voucherBox: {
    marginBottom: 12,
    gap: 6,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  voucherInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  voucherInput: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: '#0f172a',
  },
  voucherApplyBtn: {
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  voucherApplyBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  appliedVoucherBadge: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 4,
  },
  appliedVoucherText: {
    fontSize: 10,
    color: '#065f46',
    fontWeight: '800',
  },
  removeVoucherText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#dc2626',
  },
  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  optionText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  optionTextActive: {
    fontSize: 12,
    fontWeight: '800',
  },
  optionSubtext: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 1,
  },
  deliveryToggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  deliveryOptionCard: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 2,
  },
  deliveryOptionIcon: {
    fontSize: 22,
  },
  deliveryOptionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  deliveryOptionSub: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
    textAlign: 'center',
  },
  deliveryDetailsBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 6,
  },
  deliveryDetailsLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  deliveryInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: '#0f172a',
  },
  deliveryChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  deliveryChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  deliveryChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  totalCalcCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcLabel: {
    fontSize: 11,
    color: '#64748b',
  },
  calcValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
  },
  calcTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
    marginTop: 4,
  },
  calcTotalLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
  },
  calcTotalVal: {
    fontSize: 15,
    fontWeight: '900',
  },
  confirmOrderBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  confirmOrderBtnDisabled: {
    backgroundColor: '#cbd5e1',
  },
  confirmOrderBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
