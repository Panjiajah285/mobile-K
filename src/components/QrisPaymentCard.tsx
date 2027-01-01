import { generateQrMatrix } from '@/utils/qrMatrix';
import {
  buildQrisPayload,
  generateQrisReference,
  SMARTCANTEEN_MERCHANT,
} from '@/utils/qris';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';

interface QrisPaymentCardProps {
  amount: number;
  purposeLabel?: string;
  referencePrefix?: string;
  primaryColor?: string;
  expiresInSeconds?: number;
  onRefresh?: (newReferenceId: string, payload: string) => void;
  size?: number;
}

const SUPPORTED_WALLETS = ['GoPay', 'OVO', 'DANA', 'ShopeePay', 'BCA', 'BRI', 'Mandiri'];

export const QrisPaymentCard: React.FC<QrisPaymentCardProps> = ({
  amount,
  purposeLabel = 'Pembayaran Pesanan Kantin',
  referencePrefix = 'SC',
  primaryColor = '#FF5E1E',
  expiresInSeconds = 900,
  onRefresh,
  size = 188,
}) => {
  const [referenceId, setReferenceId] = useState<string>(() =>
    generateQrisReference(referencePrefix)
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(expiresInSeconds);
  const [updatedAt, setUpdatedAt] = useState<string>(() =>
    new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  const [copiedNotice, setCopiedNotice] = useState<boolean>(false);

  // Reset countdown when card mounts or expiresInSeconds changes
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [referenceId]);

  const payload = useMemo(
    () =>
      buildQrisPayload({
        amount,
        referenceId,
      }),
    [amount, referenceId]
  );

  const qrMatrix = useMemo(() => generateQrMatrix(payload), [payload]);

  // Run-length encode dark modules per row for fast & crisp rendering
  const encodedRows = useMemo(() => {
    return qrMatrix.modules.map((row) => {
      const runs: { start: number; length: number }[] = [];
      let start = -1;
      for (let c = 0; c < row.length; c++) {
        if (row[c] && start === -1) {
          start = c;
        } else if (!row[c] && start !== -1) {
          runs.push({ start, length: c - start });
          start = -1;
        }
      }
      if (start !== -1) {
        runs.push({ start, length: row.length - start });
      }
      return runs;
    });
  }, [qrMatrix]);

  const moduleSize = size / qrMatrix.size;
  const isExpired = secondsLeft === 0;

  const formattedTimer = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [secondsLeft]);

  const handleRefresh = useCallback(() => {
    const nextRef = generateQrisReference(referencePrefix);
    const nextPayload = buildQrisPayload({ amount, referenceId: nextRef });
    setReferenceId(nextRef);
    setSecondsLeft(expiresInSeconds);
    setUpdatedAt(
      new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
    setCopiedNotice(false);

    try {
      if (Platform.OS === 'web') {
        const nav = globalThis.navigator as { vibrate?: (p: number | number[]) => boolean } | undefined;
        nav?.vibrate?.(40);
      } else {
        Vibration.vibrate(40);
      }
    } catch {
      // ignore vibration failure
    }

    onRefresh?.(nextRef, nextPayload);
  }, [amount, expiresInSeconds, onRefresh, referencePrefix]);

  const handleCopyPayload = useCallback(async () => {
    if (Platform.OS === 'web') {
      try {
        const nav = globalThis.navigator as { clipboard?: { writeText: (t: string) => Promise<void> } } | undefined;
        await nav?.clipboard?.writeText(payload);
        setCopiedNotice(true);
        setTimeout(() => setCopiedNotice(false), 2000);
        return;
      } catch {
        // fallback alert below
      }
    }
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
    if (Platform.OS !== 'web') {
      Alert.alert(
        'Kode QRIS Dinamis',
        `Referensi: ${referenceId}\nNominal: Rp ${Math.max(0, amount).toLocaleString('id-ID')}\n\n${payload}`
      );
    }
  }, [amount, payload, referenceId]);

  return (
    <View style={styles.card}>
      {/* Top Official-Style QRIS Header */}
      <View style={styles.topStrip}>
        <View style={styles.qrisLogoGroup}>
          <View style={styles.qrisWordmarkBox}>
            <Text style={styles.qrisWordmark}>QRIS</Text>
          </View>
          <View>
            <Text style={styles.qrisSubTitle}>QR Code Indonesian Standard</Text>
            <Text style={styles.qrisSubCaption}>Standar Pembayaran Nasional</Text>
          </View>
        </View>
        <View style={styles.gpnBadge}>
          <Text style={styles.gpnText}>GPN</Text>
        </View>
      </View>

      {/* Merchant Meta */}
      <View style={styles.merchantInfo}>
        <Text style={styles.merchantName}>{SMARTCANTEEN_MERCHANT.name}</Text>
        <Text style={styles.merchantMeta}>
          NMID: {SMARTCANTEEN_MERCHANT.nmid} • TID: {SMARTCANTEEN_MERCHANT.terminalId}
        </Text>
        <Text style={styles.purposeText}>{purposeLabel}</Text>
      </View>

      {/* Dynamic Nominal & Reference Row */}
      <View style={styles.amountBanner}>
        <View>
          <Text style={styles.amountLabel}>Nominal Dinamis</Text>
          <Text style={[styles.amountValue, { color: primaryColor }]}>
            Rp {Math.max(0, Math.round(amount)).toLocaleString('id-ID')}
          </Text>
        </View>
        <View style={styles.timerBox}>
          <Text style={[styles.timerLabel, isExpired && { color: '#dc2626' }]}>
            {isExpired ? 'Kedaluwarsa' : 'Berlaku'}
          </Text>
          <Text style={[styles.timerValue, isExpired && { color: '#dc2626' }]}>
            {isExpired ? '00:00' : formattedTimer}
          </Text>
        </View>
      </View>

      {/* QR Code Display Frame */}
      <View style={styles.qrFrameOuter}>
        <View style={[styles.qrFrame, isExpired && styles.qrFrameExpired]}>
          <View style={{ width: size, height: size, position: 'relative', backgroundColor: '#ffffff' }}>
            {encodedRows.map((runs, rowIdx) =>
              runs.map((run) => (
                <View
                  key={`${rowIdx}-${run.start}`}
                  style={{
                    position: 'absolute',
                    top: rowIdx * moduleSize,
                    left: run.start * moduleSize,
                    width: run.length * moduleSize + 0.3,
                    height: moduleSize + 0.3,
                    backgroundColor: '#0f172a',
                  }}
                />
              ))
            )}
          </View>

          {isExpired && (
            <View style={styles.expiredOverlay}>
              <Text style={styles.expiredOverlayTitle}>QRIS Kedaluwarsa</Text>
              <TouchableOpacity
                onPress={handleRefresh}
                style={[styles.expiredRefreshBtn, { backgroundColor: primaryColor }]}>
                <Text style={styles.expiredRefreshText}>🔄 Perbarui QRIS</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <Text style={styles.refCodeText}>Ref: {referenceId}</Text>
        <Text style={styles.updatedAtText}>Diperbarui pukul {updatedAt} • QRIS Dinamis v2</Text>
      </View>

      {/* Action Buttons: Refresh & Copy */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          onPress={handleRefresh}
          style={[styles.refreshBtn, { borderColor: primaryColor, backgroundColor: '#fff7ed' }]}
          activeOpacity={0.8}>
          <Text style={[styles.refreshBtnText, { color: primaryColor }]}>🔄 Perbarui QRIS</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleCopyPayload}
          style={styles.copyBtn}
          activeOpacity={0.8}>
          <Text style={styles.copyBtnText}>
            {copiedNotice ? '✓ Tersalin' : '📋 Kode QRIS'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Supported Wallets Strip */}
      <View style={styles.walletsSection}>
        <Text style={styles.walletsTitle}>Didukung seluruh e-wallet & mobile banking:</Text>
        <View style={styles.walletsRow}>
          {SUPPORTED_WALLETS.map((wallet) => (
            <View key={wallet} style={styles.walletChip}>
              <Text style={styles.walletChipText}>{wallet}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#fecaca',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 14,
  },
  topStrip: {
    backgroundColor: '#b91c1c',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  qrisLogoGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qrisWordmarkBox: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  qrisWordmark: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  qrisSubTitle: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  qrisSubCaption: {
    color: '#fecaca',
    fontSize: 9,
    fontWeight: '600',
  },
  gpnBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  gpnText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  merchantInfo: {
    alignItems: 'center',
    paddingTop: 12,
    paddingHorizontal: 12,
    gap: 2,
  },
  merchantName: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.4,
  },
  merchantMeta: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  purposeText: {
    fontSize: 10,
    color: '#059669',
    fontWeight: '700',
    marginTop: 2,
  },
  amountBanner: {
    marginTop: 10,
    marginHorizontal: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  amountLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  amountValue: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 1,
  },
  timerBox: {
    alignItems: 'flex-end',
  },
  timerLabel: {
    fontSize: 9,
    color: '#64748b',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  timerValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0f172a',
    fontVariant: ['tabular-nums'],
  },
  qrFrameOuter: {
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 4,
  },
  qrFrame: {
    padding: 12,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrFrameExpired: {
    borderColor: '#fca5a5',
  },
  expiredOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  expiredOverlayTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#b91c1c',
  },
  expiredRefreshBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  expiredRefreshText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  refCodeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
    marginTop: 4,
  },
  updatedAtText: {
    fontSize: 9,
    color: '#94a3b8',
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  refreshBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  refreshBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  copyBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  copyBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  walletsSection: {
    backgroundColor: '#f8fafc',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 6,
  },
  walletsTitle: {
    fontSize: 9,
    color: '#64748b',
    fontWeight: '700',
    textAlign: 'center',
  },
  walletsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 4,
  },
  walletChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  walletChipText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#334155',
  },
});
