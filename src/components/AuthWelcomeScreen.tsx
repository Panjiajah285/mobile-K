import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SmartKantinLogo } from './SmartKantinLogo';
import { useCanteen } from '@/context/CanteenContext';

interface AuthWelcomeScreenProps {
  onSuccess: () => void;
  onExploreGuest: () => void;
}

export const AuthWelcomeScreen: React.FC<AuthWelcomeScreenProps> = ({
  onSuccess,
  onExploreGuest,
}) => {
  const { login, activeTheme, showAppLoading, hideAppLoading } = useCanteen();
  const [selectedRole, setSelectedRole] = useState<'siswa' | 'pengelola'>('siswa');

  // Form State Siswa
  const [namaSiswa, setNamaSiswa] = useState('');
  const [nimSiswa, setNimSiswa] = useState('');

  // Form State Pengelola
  const [namaPengelola, setNamaPengelola] = useState('');
  const [passwordPengelola, setPasswordPengelola] = useState('');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const primaryColor = activeTheme?.primary || '#FF5E1E';
  const primaryDarkColor = activeTheme?.primaryDark || '#C2410C';

  const handleLoginSubmit = async (demoRole?: 'siswa' | 'pengelola') => {
    setErrorMessage(null);
    const roleToUse = demoRole || selectedRole;

    showAppLoading('Memverifikasi akun kantin...');

    try {
      if (roleToUse === 'siswa') {
        const finalNama = demoRole ? 'Natania Oktaviani' : (namaSiswa.trim() || 'Natania Oktaviani');
        const finalNim = demoRole ? '202610192' : (nimSiswa.trim() || '202610192');
        await login(finalNama, finalNim, 'siswa');
      } else {
        const finalNama = demoRole ? 'Bu Siti (Dapur Bu Siti)' : (namaPengelola.trim() || 'Bu Siti (Dapur Bu Siti)');
        const finalPass = demoRole ? '123456' : (passwordPengelola.trim() || '123456');
        await login(finalNama, finalPass, 'pengelola');
      }
      hideAppLoading();
      onSuccess();
    } catch (err: any) {
      hideAppLoading();
      setErrorMessage('Gagal masuk. Silakan periksa kembali data Anda.');
      console.log('Login error:', err);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Header Brand */}
          <View style={styles.brandHeader}>
            <SmartKantinLogo size={76} showText={false} />
            <View style={styles.brandTitleRow}>
              <Text style={styles.brandSmart}>Smart</Text>
              <Text style={[styles.brandKantin, { color: primaryColor }]}>Kantin</Text>
            </View>
            <Text style={styles.brandSubtitle}>
              Selamat Datang! Silakan masuk untuk mulai memesan makanan favoritmu.
            </Text>
          </View>

          {/* Role Switcher Tabs */}
          <View style={styles.tabContainer}>
            <TouchableOpacity
              onPress={() => setSelectedRole('siswa')}
              style={[
                styles.tabBtn,
                selectedRole === 'siswa' && [
                  styles.tabBtnActive,
                  { borderColor: primaryColor, backgroundColor: activeTheme?.primarySoft || '#fff7ed' },
                ],
              ]}
              activeOpacity={0.8}>
              <Text style={styles.tabBtnIcon}>🎓</Text>
              <Text
                style={[
                  styles.tabBtnText,
                  selectedRole === 'siswa' && { color: primaryDarkColor, fontWeight: '800' },
                ]}>
                Masuk Siswa
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setSelectedRole('pengelola')}
              style={[
                styles.tabBtn,
                selectedRole === 'pengelola' && [
                  styles.tabBtnActive,
                  { borderColor: primaryColor, backgroundColor: activeTheme?.primarySoft || '#fff7ed' },
                ],
              ]}
              activeOpacity={0.8}>
              <Text style={styles.tabBtnIcon}>👨‍🍳</Text>
              <Text
                style={[
                  styles.tabBtnText,
                  selectedRole === 'pengelola' && { color: primaryDarkColor, fontWeight: '800' },
                ]}>
                Masuk Pengelola
              </Text>
            </TouchableOpacity>
          </View>

          {/* Error Banner */}
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
            </View>
          ) : null}

          {/* Input Form Card */}
          <View style={styles.card}>
            {selectedRole === 'siswa' ? (
              <>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Nama Siswa / Mahasiswa</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Contoh: Natania Oktaviani"
                    placeholderTextColor="#94a3b8"
                    value={namaSiswa}
                    onChangeText={setNamaSiswa}
                    autoCapitalize="words"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>NIM / Nomor Induk Siswa</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Contoh: 202610192 (atau Kelas XII)"
                    placeholderTextColor="#94a3b8"
                    value={nimSiswa}
                    onChangeText={setNimSiswa}
                    keyboardType="default"
                  />
                </View>
              </>
            ) : (
              <>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Nama Pengelola / Stan Kantin 👨‍🍳</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Contoh: Bu Siti (Dapur Bu Siti)"
                    placeholderTextColor="#94a3b8"
                    value={namaPengelola}
                    onChangeText={setNamaPengelola}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Password Pengelola 🔑</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Masukkan password stan..."
                    placeholderTextColor="#94a3b8"
                    value={passwordPengelola}
                    onChangeText={setPasswordPengelola}
                    secureTextEntry
                  />
                </View>
              </>
            )}

            {/* Primary Submit Button */}
            <TouchableOpacity
              onPress={() => handleLoginSubmit()}
              style={[
                styles.submitBtn,
                { backgroundColor: primaryColor, shadowColor: primaryDarkColor },
              ]}
              activeOpacity={0.85}>
              <Text style={styles.submitBtnText}>
                Masuk sebagai {selectedRole === 'siswa' ? 'Siswa' : 'Pengelola'} ➔
              </Text>
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>ATAU MASUK CEPAT</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Quick Demo Login Buttons */}
            <View style={styles.demoButtonsRow}>
              <TouchableOpacity
                onPress={() => handleLoginSubmit('siswa')}
                style={styles.demoBtn}
                activeOpacity={0.8}>
                <Text style={styles.demoBtnText}>🎓 Demo Siswa</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleLoginSubmit('pengelola')}
                style={styles.demoBtn}
                activeOpacity={0.8}>
                <Text style={styles.demoBtnText}>👨‍🍳 Demo Pengelola</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Guest Mode Exploration */}
          <View style={styles.guestSection}>
            <TouchableOpacity
              onPress={onExploreGuest}
              style={styles.guestBtn}
              activeOpacity={0.7}>
              <Text style={styles.guestBtnText}>
                👀 Jelajahi Menu sebagai Tamu (Guest Mode)
              </Text>
            </TouchableOpacity>
            <Text style={styles.guestSubtext}>
              Anda dapat menjelajahi seluruh menu kantin dan melakukan pemesanan saat sudah siap.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: Platform.OS === 'web' ? 32 : 16,
    paddingBottom: 40,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  brandSmart: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.5,
  },
  brandKantin: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: 20,
    lineHeight: 18,
  },
  tabContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  tabBtnActive: {
    borderWidth: 2,
  },
  tabBtnIcon: {
    fontSize: 16,
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    padding: 10,
    borderRadius: 12,
    marginBottom: 14,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  formGroup: {
    marginBottom: 14,
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#0f172a',
  },
  submitBtn: {
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e2e8f0',
  },
  dividerText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.8,
  },
  demoButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  demoBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  demoBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  guestSection: {
    alignItems: 'center',
    marginTop: 24,
    paddingHorizontal: 12,
  },
  guestBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  guestBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  guestSubtext: {
    fontSize: 11,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 16,
  },
});

