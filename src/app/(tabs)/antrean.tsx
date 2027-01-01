import { QrisPaymentCard } from '@/components/QrisPaymentCard';
import { Order } from '@/constants/canteenData';
import { useCanteen } from '@/context/CanteenContext';
import { triggerOrderVibration } from '@/services/notifications';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const PICKUP_STEPS = [
  { key: 'menunggu', label: 'Menunggu', icon: '⏳', desc: 'Pesanan masuk ke dapur stan' },
  { key: 'diproses', label: 'Dimasak', icon: '🍳', desc: 'Koki sedang memasak hidangan' },
  { key: 'siap', label: 'Siap Ambil', icon: '🔔', desc: 'Silakan ambil di stan kantin' },
  { key: 'selesai', label: 'Selesai', icon: '✔️', desc: 'Sudah diambil oleh siswa' },
];

const DELIVERY_STEPS = [
  { key: 'menunggu', label: 'Menunggu', icon: '⏳', desc: 'Pesanan masuk ke dapur stan' },
  { key: 'diproses', label: 'Dimasak', icon: '🍳', desc: 'Koki sedang memasak hidangan' },
  { key: 'siap', label: 'Diantar', icon: '🛵', desc: 'Kurir mengantar ke lokasi Anda' },
  { key: 'selesai', label: 'Diterima', icon: '✔️', desc: 'Pesanan telah diterima' },
];

/**
 * Merapikan format identitas pemesan dari data lama maupun baru:
 * contoh "NIM: 202610192 (Kelas XII MIPA 2)" -> { nim: "202610192", kelas: "XII MIPA 2" }
 */
function parseStudentIdentity(rawClass?: string): { nim: string | null; kelas: string | null } {
  const value = (rawClass || '').trim();
  if (!value) return { nim: null, kelas: null };

  const nimMatch = value.match(/(?:NIM\s*:\s*)?(\d{5,})/i);
  const nim = nimMatch ? nimMatch[1] : null;

  let cleaned = value
    .replace(/NIM\s*:\s*\d+/gi, '')
    .replace(/[()•|]/g, ' ')
    .replace(/^\s*kelas\s+/i, '')
    .replace(/\bkelas\s+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (nim && cleaned === nim) cleaned = '';

  return {
    nim,
    kelas: cleaned || null,
  };
}

/**
 * Menghasilkan pola lebar garis barcode deterministik dari ID pesanan
 * agar tampilan tiket rapi dan profesional di Android, iOS, & Web.
 */
function generateBarcodeBars(seed: string): number[] {
  const bars: number[] = [];
  for (let i = 0; i < 34; i++) {
    const code = seed.charCodeAt(i % seed.length);
    const width = ((code + i * 7) % 3) + 1;
    bars.push(width);
  }
  return bars;
}

export default function AntreanScreen() {
  const { orders, cancelOrder, updateOrderStatus, user, role, activeTheme } = useCanteen();
  const isPengelola = role === 'pengelola';
  const [activeTab, setActiveTab] = useState<'saya' | 'semua' | 'riwayat'>('saya');
  const [searchQuery, setSearchQuery] = useState('');
  const [chimeNotice, setChimeNotice] = useState<string | null>(null);
  const [qrisOrder, setQrisOrder] = useState<Order | null>(null);
  const chimeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mahasiswa tidak boleh mengakses tab "semua" (privasi pesanan orang lain)
  const effectiveTab = !isPengelola && activeTab === 'semua' ? 'saya' : activeTab;

  useEffect(() => {
    return () => {
      if (chimeTimerRef.current) {
        clearTimeout(chimeTimerRef.current);
        chimeTimerRef.current = null;
      }
    };
  }, []);

  const myOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (!user) return false;
        const nameMatch = o.studentName.toLowerCase().includes(user.name.toLowerCase());
        const nimMatch = user.username ? o.studentClass.includes(user.username) : false;
        return nameMatch || nimMatch;
      }),
    [orders, user]
  );

  // Ringkasan antrean kantin secara anonim (tanpa membuka nama/NIM/item orang lain)
  const activeQueueCount = useMemo(
    () => orders.filter((o) => o.status === 'menunggu' || o.status === 'diproses').length,
    [orders]
  );
  const estimatedWaitMinutes = activeQueueCount > 0 ? activeQueueCount * 4 : 0;

  const currentList = useMemo(() => {
    const sourceOrders = isPengelola ? orders : myOrders;
    let list = sourceOrders;

    if (effectiveTab === 'saya') {
      list = myOrders.filter((o) => o.status !== 'selesai' && o.status !== 'dibatalkan');
    } else if (effectiveTab === 'semua') {
      list = orders.filter((o) => o.status !== 'selesai' && o.status !== 'dibatalkan');
    } else {
      list = sourceOrders.filter((o) => o.status === 'selesai' || o.status === 'dibatalkan');
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          o.queueNumber.toLowerCase().includes(q) ||
          (isPengelola && o.studentName.toLowerCase().includes(q)) ||
          o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    }

    return list;
  }, [orders, myOrders, isPengelola, effectiveTab, searchQuery]);

  const handleCancel = useCallback((orderId: string, queueNum: string) => {
    const confirmAction = () => {
      const ok = cancelOrder(orderId);
      if (ok) {
        const msg = `Pesanan ${queueNum} berhasil dibatalkan. Jika menggunakan SmartPay, saldo telah dikembalikan ke kartu Anda.`;
        if (Platform.OS === 'web') alert(msg);
        else Alert.alert('Pesanan Dibatalkan', msg);
      }
    };

    if (Platform.OS === 'web') {
      if (confirm(`Yakin ingin membatalkan pesanan nomor ${queueNum}?`)) {
        confirmAction();
      }
    } else {
      Alert.alert(
        'Batalkan Pesanan',
        `Apakah Anda yakin ingin membatalkan pesanan nomor ${queueNum}?`,
        [
          { text: 'Tidak', style: 'cancel' },
          { text: 'Ya, Batalkan', style: 'destructive', onPress: confirmAction },
        ]
      );
    }
  }, [cancelOrder]);

  const handlePlayChime = useCallback((queueNum: string) => {
    triggerOrderVibration('ready');
    if (chimeTimerRef.current) {
      clearTimeout(chimeTimerRef.current);
    }
    const notice = `🔔 [TING TUNG!] Panggilan untuk Nomor Antrean ${queueNum}! Pesanan sudah siap.`;
    setChimeNotice(notice);
    chimeTimerRef.current = setTimeout(() => {
      setChimeNotice(null);
      chimeTimerRef.current = null;
    }, 4000);
  }, []);

  const handleMarkCompleted = useCallback(
    (order: Order) => {
      updateOrderStatus(order.id, 'selesai');
      if (chimeTimerRef.current) {
        clearTimeout(chimeTimerRef.current);
      }
      setChimeNotice(
        `🎉 Pesanan ${order.queueNumber} selesai! Getar & notifikasi telah dikirim.`
      );
      chimeTimerRef.current = setTimeout(() => {
        setChimeNotice(null);
        chimeTimerRef.current = null;
      }, 4500);
    },
    [updateOrderStatus]
  );

  const getStepIndex = (status: string) => {
    switch (status) {
      case 'menunggu':
        return 0;
      case 'diproses':
        return 1;
      case 'siap':
        return 2;
      case 'selesai':
        return 3;
      default:
        return -1;
    }
  };

  const getStatusBadge = (status: string, isDelivery: boolean) => {
    switch (status) {
      case 'siap':
        return {
          bg: '#dcfce7',
          text: '#15803d',
          border: '#86efac',
          label: isDelivery ? '🛵 SEDANG DIANTAR' : '🔔 SIAP DIAMBIL DI STAN',
        };
      case 'diproses':
        return { bg: '#fef3c7', text: '#b45309', border: '#fde68a', label: '🍳 SEDANG DIMASAK' };
      case 'menunggu':
        return { bg: '#e0f2fe', text: '#0369a1', border: '#bae6fd', label: '⏳ DALAM ANTREAN' };
      case 'selesai':
        return {
          bg: '#f1f5f9',
          text: '#475569',
          border: '#cbd5e1',
          label: isDelivery ? '✔️ SUDAH DITERIMA' : '✔️ SUDAH DIAMBIL',
        };
      case 'dibatalkan':
        return { bg: '#fee2e2', text: '#b91c1c', border: '#fca5a5', label: '❌ DIBATALKAN' };
      default:
        return { bg: '#f1f5f9', text: '#64748b', border: '#e2e8f0', label: status };
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{isPengelola ? 'Antrean Kantin' : 'Pesanan Saya'}</Text>
          <Text style={styles.subtitle}>
            {isPengelola
              ? 'Kelola dan panggil semua nomor antrean aktif.'
              : 'Pantau status tiket dan riwayat pesanan pribadimu.'}
          </Text>
        </View>

        {/* Ringkasan Antrean Kantin Anonim (untuk mahasiswa tanpa membuka privasi orang lain) */}
        {!isPengelola && (
          <View style={[styles.queueSummaryStrip, { borderColor: activeTheme.primarySoft }]}>
            <Text style={styles.queueSummaryIcon}>📊</Text>
            <Text style={styles.queueSummaryText}>
              {activeQueueCount > 0
                ? `${activeQueueCount} antrean sedang diproses di kantin • Estimasi ±${estimatedWaitMinutes} mnt`
                : 'Kantin sedang tidak ramai • Pesanan bisa langsung diproses'}
            </Text>
          </View>
        )}

        {/* Chime Announcement Toast */}
        {chimeNotice && (
          <View style={[styles.chimeBanner, { backgroundColor: activeTheme.primary }]}>
            <Text style={styles.chimeIcon}>🔔</Text>
            <Text style={styles.chimeText}>{chimeNotice}</Text>
          </View>
        )}

        {/* Tab Switcher (RBAC: Mahasiswa hanya melihat Aktif & Riwayat milik pribadi) */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            onPress={() => setActiveTab('saya')}
            style={[
              styles.tabBtn,
              effectiveTab === 'saya' && styles.tabBtnActive,
            ]}>
            <Text
              style={[
                styles.tabBtnText,
                effectiveTab === 'saya' && [styles.tabBtnTextActive, { color: activeTheme.primaryDark }],
              ]}>
              Aktif ({myOrders.filter((o) => o.status !== 'selesai' && o.status !== 'dibatalkan').length})
            </Text>
          </TouchableOpacity>

          {isPengelola && (
            <TouchableOpacity
              onPress={() => setActiveTab('semua')}
              style={[
                styles.tabBtn,
                effectiveTab === 'semua' && styles.tabBtnActive,
              ]}>
              <Text
                style={[
                  styles.tabBtnText,
                  effectiveTab === 'semua' && [styles.tabBtnTextActive, { color: activeTheme.primaryDark }],
                ]}>
                Semua ({orders.filter((o) => o.status !== 'selesai' && o.status !== 'dibatalkan').length})
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => setActiveTab('riwayat')}
            style={[
              styles.tabBtn,
              effectiveTab === 'riwayat' && styles.tabBtnActive,
            ]}>
            <Text
              style={[
                styles.tabBtnText,
                effectiveTab === 'riwayat' && [styles.tabBtnTextActive, { color: activeTheme.primaryDark }],
              ]}>
              Riwayat ({(isPengelola ? orders : myOrders).filter((o) => o.status === 'selesai' || o.status === 'dibatalkan').length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder={
              isPengelola
                ? 'Cari nomor antrean, nama pemesan, atau menu...'
                : 'Cari nomor antrean atau nama menu...'
            }
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery !== '' && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={{ color: '#64748b', fontWeight: 'bold' }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Order Cards List */}
        {currentList.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📦</Text>
            <Text style={styles.emptyTitle}>
              {effectiveTab === 'saya'
                ? 'Belum Ada Pesanan Berjalan'
                : effectiveTab === 'semua'
                ? 'Semua Antrean Selesai'
                : 'Belum Ada Riwayat Pesanan'}
            </Text>
            <Text style={styles.emptyText}>
              {effectiveTab === 'saya'
                ? 'Pesan makanan lezat dari tab Menu untuk mendapatkan nomor antrean digital pribadimu!'
                : effectiveTab === 'riwayat'
                ? 'Riwayat pesanan yang sudah selesai atau dibatalkan akan tampil di sini.'
                : 'Kantin saat ini sedang santai atau pesanan sebelumnya sudah diserahkan.'}
            </Text>
          </View>
        ) : (
          currentList.map((order) => {
            const isDelivery = order.deliveryMethod === 'antar';
            const steps = isDelivery ? DELIVERY_STEPS : PICKUP_STEPS;
            const badge = getStatusBadge(order.status, isDelivery);
            const currentStepIdx = getStepIndex(order.status);
            const isReady = order.status === 'siap';
            const canCancel = order.status === 'menunggu';
            const showQrisBtn = order.paymentMethod.includes('QRIS') && order.status === 'menunggu';
            const identity = parseStudentIdentity(order.studentClass);
            const barcodeBars = generateBarcodeBars(order.id);

            return (
              <View
                key={order.id}
                style={[
                  styles.ticketCard,
                  isReady && { borderColor: '#86efac', shadowColor: '#10b981' },
                ]}>

                {/* Ready Callout Alert Banner */}
                {isReady && (
                  <View style={styles.readyBanner}>
                    <Text style={styles.readyBannerIcon}>{isDelivery ? '🛵' : '🎉'}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.readyBannerTitle}>
                        {isDelivery ? 'PESANAN SEDANG DIANTAR!' : 'PESANAN SUDAH SIAP DIAMBIL!'}
                      </Text>
                      <Text style={styles.readyBannerDesc}>
                        {isDelivery
                          ? `Menuju ${order.deliveryLocation || 'lokasi Anda'}. Tekan Diterima saat sudah sampai.`
                          : 'Silakan menuju stan dan tunjukkan tiket digital ini ke petugas kasir.'}
                      </Text>
                    </View>
                    {isPengelola && (
                      <TouchableOpacity
                        onPress={() => handlePlayChime(order.queueNumber)}
                        style={styles.chimeBtn}>
                        <Text style={styles.chimeBtnText}>🔔 Bel</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                {/* Ticket Top: Queue Number & Live Badge */}
                <View style={styles.cardHeader}>
                  <View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.queueLabel}>TIKET ANTREAN DIGITAL</Text>
                      <View
                        style={[
                          styles.deliveryTagPill,
                          { backgroundColor: isDelivery ? '#ede9fe' : '#e0f2fe' },
                        ]}>
                        <Text
                          style={[
                            styles.deliveryTagText,
                            { color: isDelivery ? '#6d28d9' : '#0369a1' },
                          ]}>
                          {isDelivery ? '🛵 DIANTAR' : '🏃 DIAMBIL'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.queueNumberRow}>
                      <Text style={[styles.queueNumber, { color: activeTheme.primary }]}>
                        {order.queueNumber}
                      </Text>
                      {isReady && (
                        <View style={styles.livePulsePill}>
                          <Text style={styles.livePulseText}>
                            {isDelivery ? '● DIANTAR' : '● SIAP AMBIL'}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: badge.bg, borderColor: badge.border },
                    ]}>
                    <Text style={[styles.statusText, { color: badge.text }]}>
                      {badge.label}
                    </Text>
                  </View>
                </View>

                {/* Visual Step Tracker */}
                {order.status !== 'dibatalkan' && (
                  <View style={styles.stepTracker}>
                    {steps.map((step, idx) => {
                      const isCompleted = currentStepIdx >= idx;
                      const isCurrent = currentStepIdx === idx;
                      return (
                        <View key={step.key} style={styles.stepItem}>
                          <View style={styles.stepIndicatorRow}>
                            {idx > 0 && (
                              <View
                                style={[
                                  styles.stepLine,
                                  isCompleted && [styles.stepLineActive, { backgroundColor: activeTheme.primary }],
                                ]}
                              />
                            )}
                            <View
                              style={[
                                styles.stepCircle,
                                isCompleted && [styles.stepCircleCompleted, { backgroundColor: activeTheme.primary, borderColor: activeTheme.primary }],
                                isCurrent && [styles.stepCircleCurrent, { borderColor: activeTheme.primary }],
                              ]}>
                              <Text style={styles.stepIcon}>{step.icon}</Text>
                            </View>
                            {idx < steps.length - 1 && (
                              <View
                                style={[
                                  styles.stepLine,
                                  currentStepIdx > idx && [styles.stepLineActive, { backgroundColor: activeTheme.primary }],
                                ]}
                              />
                            )}
                          </View>
                          <Text
                            style={[
                              styles.stepLabel,
                              isCurrent && [styles.stepLabelCurrent, { color: activeTheme.primaryDark }],
                              isCompleted && styles.stepLabelCompleted,
                            ]}>
                            {step.label}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}

                {/* Perforated Ticket Dashed Divider */}
                <View style={styles.ticketPerforatedRow}>
                  <View style={styles.notchLeft} />
                  <View style={styles.dashedLine} />
                  <View style={styles.notchRight} />
                </View>

                {/* Student & Slot Details — rapi terpisah & anti overflow */}
                <View style={styles.metaGrid}>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Pemesan</Text>
                    <Text style={styles.metaVal} numberOfLines={2}>
                      {order.studentName}
                    </Text>
                  </View>
                  {identity.nim && (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>NIM / NISN</Text>
                      <Text style={styles.metaVal}>{identity.nim}</Text>
                    </View>
                  )}
                  {identity.kelas && (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Kelas</Text>
                      <Text style={styles.metaVal} numberOfLines={2}>
                        {identity.kelas}
                      </Text>
                    </View>
                  )}
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Penerimaan</Text>
                    <Text style={[styles.metaVal, { color: isDelivery ? '#6d28d9' : '#0369a1', fontWeight: '800' }]}>
                      {isDelivery ? '🛵 Diantar ke Lokasi' : '🏃 Ambil Sendiri'}
                    </Text>
                  </View>
                  {isDelivery && (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Lokasi Antar</Text>
                      <Text style={[styles.metaVal, { color: '#6d28d9' }]} numberOfLines={2}>
                        📍 {order.deliveryLocation || 'Lokasi belum diisi'}
                      </Text>
                    </View>
                  )}
                  {isDelivery && order.deliveryNote ? (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Catatan Antar</Text>
                      <Text style={[styles.metaVal, { fontStyle: 'italic' }]} numberOfLines={2}>
                        &quot;{order.deliveryNote}&quot;
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>{isDelivery ? 'Jam Antar' : 'Jam Ambil'}</Text>
                    <Text style={[styles.metaVal, { color: activeTheme.primaryDark, fontWeight: '800' }]}>
                      {order.pickupSlot}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Pembayaran</Text>
                    <Text style={styles.metaVal}>{order.paymentMethod}</Text>
                  </View>
                  {isDelivery && (order.deliveryFee ?? 0) > 0 && (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Biaya Antar</Text>
                      <Text style={styles.metaVal}>
                        Rp {(order.deliveryFee ?? 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                  )}
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Waktu Pesan</Text>
                    <Text style={styles.metaVal}>{order.createdAt}</Text>
                  </View>
                </View>

                {/* Crisp Digital Barcode Strip */}
                <View style={styles.barcodeStrip}>
                  <View style={styles.barcodeBarsRow}>
                    {barcodeBars.map((barWidth, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.barcodeBar,
                          { width: barWidth },
                        ]}
                      />
                    ))}
                  </View>
                  <Text style={styles.barcodeSub}>
                    VALIDASI {isDelivery ? 'ANTAR' : 'AMBIL'}: {order.id} • SCAN STAN
                  </Text>
                </View>

                {/* Item List */}
                <View style={styles.itemsBox}>
                  <Text style={styles.itemsTitle}>Rincian Makanan & Minuman:</Text>
                  {order.items.map((item, idx) => (
                    <View key={idx} style={styles.itemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTextName}>
                          • {item.name} <Text style={{ fontWeight: 'bold' }}>x{item.qty}</Text>
                        </Text>
                        {item.note ? (
                          <Text style={styles.itemNoteText}>
                            ↳ Catatan: &quot;{item.note}&quot;
                          </Text>
                        ) : null}
                      </View>
                      <Text style={[styles.itemTextPrice, { color: activeTheme.primary }]}>
                        Rp {(item.price * item.qty).toLocaleString('id-ID')}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Footer Total & Actions */}
                <View style={styles.cardFooter}>
                  <View>
                    <Text style={styles.totalLabel}>Total Pembayaran</Text>
                    <Text style={[styles.totalValue, { color: activeTheme.primary }]}>
                      Rp {order.totalAmount.toLocaleString('id-ID')}
                    </Text>
                  </View>

                  <View style={styles.footerActionGroup}>
                    {showQrisBtn && (
                      <TouchableOpacity
                        onPress={() => setQrisOrder(order)}
                        style={styles.qrisBtn}>
                        <Text style={styles.qrisBtnText}>📱 QRIS</Text>
                      </TouchableOpacity>
                    )}

                    {canCancel && (
                      <TouchableOpacity
                        onPress={() => handleCancel(order.id, order.queueNumber)}
                        style={styles.cancelBtn}>
                        <Text style={styles.cancelBtnText}>✕ Batal</Text>
                      </TouchableOpacity>
                    )}

                    {order.status === 'diproses' && !isPengelola && (
                      <View style={styles.cookingHintPill}>
                        <Text style={styles.cookingHintText}>🍳 Disiapkan dapur</Text>
                      </View>
                    )}

                    {isReady && (
                      <TouchableOpacity
                        onPress={() => handleMarkCompleted(order)}
                        style={styles.finishOrderBtn}>
                        <Text style={styles.finishOrderBtnText}>✓ Diterima</Text>
                      </TouchableOpacity>
                    )}

                    {/* Tombol Panggil khusus Pengelola Kantin (RBAC) */}
                    {isPengelola && order.status !== 'selesai' && order.status !== 'dibatalkan' && (
                      <TouchableOpacity
                        onPress={() => handlePlayChime(order.queueNumber)}
                        style={[styles.testSoundBtn, { backgroundColor: activeTheme.primarySoft, borderColor: activeTheme.primary }]}>
                        <Text style={[styles.testSoundBtnText, { color: activeTheme.primaryDark }]}>
                          🔔 Panggil
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 28 }} />
      </ScrollView>

      {/* Modal Lihat / Perbarui QRIS Pesanan */}
      <Modal
        visible={qrisOrder !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setQrisOrder(null)}>
        <View style={styles.qrisModalOverlay}>
          <View style={styles.qrisModalCard}>
            <View style={styles.qrisModalHeader}>
              <Text style={styles.qrisModalTitle}>
                QRIS Pesanan {qrisOrder?.queueNumber}
              </Text>
              <TouchableOpacity
                onPress={() => setQrisOrder(null)}
                style={styles.qrisModalCloseBtn}>
                <Text style={styles.qrisModalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            {qrisOrder && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <QrisPaymentCard
                  amount={qrisOrder.totalAmount}
                  purposeLabel={`Pesanan ${qrisOrder.queueNumber} • ${qrisOrder.studentName}`}
                  referencePrefix={qrisOrder.queueNumber}
                  primaryColor={activeTheme.primary}
                  size={196}
                />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingTop: Platform.OS === 'web' ? 60 : 0,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 18,
  },
  queueSummaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1.5,
    gap: 8,
  },
  queueSummaryIcon: {
    fontSize: 14,
  },
  queueSummaryText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  chimeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  chimeIcon: {
    fontSize: 20,
  },
  chimeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    flex: 1,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  tabBtnActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  tabBtnTextActive: {
    fontWeight: '800',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  searchIcon: {
    fontSize: 15,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginTop: 20,
    gap: 8,
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  emptyText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
  },
  ticketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    gap: 12,
  },
  readyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderWidth: 1.5,
    borderColor: '#86efac',
    borderRadius: 14,
    padding: 10,
    gap: 8,
  },
  readyBannerIcon: {
    fontSize: 22,
  },
  readyBannerTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#15803d',
  },
  readyBannerDesc: {
    fontSize: 11,
    color: '#166534',
    marginTop: 1,
  },
  chimeBtn: {
    backgroundColor: '#10b981',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  chimeBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  queueLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  queueNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  queueNumber: {
    fontSize: 28,
    fontWeight: '900',
  },
  livePulsePill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  livePulseText: {
    color: '#15803d',
    fontSize: 10,
    fontWeight: '800',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  stepTracker: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  stepItem: {
    alignItems: 'center',
    flex: 1,
  },
  stepIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'center',
  },
  stepLine: {
    flex: 1,
    height: 3,
    backgroundColor: '#e2e8f0',
  },
  stepLineActive: {
    backgroundColor: '#059669',
  },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    borderWidth: 2,
    borderColor: '#cbd5e1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepCircleCompleted: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  stepCircleCurrent: {
    borderWidth: 2.5,
  },
  stepIcon: {
    fontSize: 14,
    textAlign: 'center',
    includeFontPadding: false,
  },
  stepLabel: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
  },
  stepLabelCurrent: {
    fontWeight: '800',
  },
  stepLabelCompleted: {
    color: '#1e293b',
    fontWeight: '700',
  },
  ticketPerforatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: -16,
  },
  notchLeft: {
    width: 12,
    height: 24,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderLeftWidth: 0,
    borderColor: '#e2e8f0',
  },
  dashedLine: {
    flex: 1,
    height: 1,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
    marginHorizontal: 4,
  },
  notchRight: {
    width: 12,
    height: 24,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderRightWidth: 0,
    borderColor: '#e2e8f0',
  },
  metaGrid: {
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  metaLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    minWidth: 92,
  },
  metaVal: {
    flex: 1,
    flexShrink: 1,
    fontSize: 12,
    color: '#1e293b',
    fontWeight: '700',
    textAlign: 'right',
  },
  barcodeStrip: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  barcodeBarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    height: 30,
  },
  barcodeBar: {
    height: 30,
    backgroundColor: '#0f172a',
    borderRadius: 0.5,
  },
  barcodeSub: {
    fontSize: 9,
    color: '#64748b',
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  itemsBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  itemsTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTextName: {
    fontSize: 12,
    color: '#1e293b',
  },
  itemNoteText: {
    fontSize: 11,
    color: '#b45309',
    fontStyle: 'italic',
    marginTop: 1,
  },
  itemTextPrice: {
    fontSize: 12,
    fontWeight: '800',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  totalLabel: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 17,
    fontWeight: '900',
  },
  footerActionGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cookingHintPill: {
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  cookingHintText: {
    color: '#b45309',
    fontSize: 11,
    fontWeight: '800',
  },
  cancelBtn: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  cancelBtnText: {
    color: '#dc2626',
    fontSize: 11,
    fontWeight: '800',
  },
  testSoundBtn: {
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  testSoundBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  deliveryTagPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  deliveryTagText: {
    fontSize: 9,
    fontWeight: '800',
  },
  qrisBtn: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  qrisBtnText: {
    color: '#b91c1c',
    fontSize: 11,
    fontWeight: '800',
  },
  finishOrderBtn: {
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  finishOrderBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  qrisModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  qrisModalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
    padding: 16,
  },
  qrisModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  qrisModalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  qrisModalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrisModalCloseText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#64748b',
  },
});
