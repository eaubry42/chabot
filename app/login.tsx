import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Link, router } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Veuillez renseigner votre email et votre mot de passe.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await signIn(email, password);
      router.replace('/(tabs)');
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Connexion impossible.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.card}>
          <View style={styles.brand}><View style={styles.brandIcon}><Ionicons name="cube-outline" size={28} color="#FFFFFF" /></View><Text style={styles.brandName}>StockFlow</Text></View>
          <Text style={styles.title}>Connexion</Text>
          <Text style={styles.subtitle}>Accédez à la gestion de votre établissement.</Text>

          {error && <View style={styles.error}><Ionicons name="alert-circle-outline" size={18} color="#C74646" /><Text style={styles.errorText}>{error}</Text></View>}

          <Text style={styles.label}>Adresse email</Text>
          <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="vous@exemple.fr" placeholderTextColor="#98A2B3" style={styles.input} />

          <Text style={styles.label}>Mot de passe</Text>
          <TextInput value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="Votre mot de passe" placeholderTextColor="#98A2B3" style={styles.input} />

          <Pressable disabled={submitting} onPress={submit} style={[styles.primary, submitting && styles.disabled]}>
            {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>Se connecter</Text>}
          </Pressable>

          <View style={styles.footer}><Text style={styles.footerText}>Pas encore de compte ? </Text><Link href="/signup" asChild><Pressable><Text style={styles.link}>Créer un compte</Text></Pressable></Link></View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' }, container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }, card: { width: '100%', maxWidth: 420, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#EDF0F4', padding: 24 }, brand: { flexDirection: 'row', alignItems: 'center', marginBottom: 28 }, brandIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#176B87', alignItems: 'center', justifyContent: 'center', marginRight: 10 }, brandName: { color: '#182230', fontSize: 20, fontWeight: '800' }, title: { color: '#182230', fontSize: 26, fontWeight: '800', marginBottom: 6 }, subtitle: { color: '#697386', fontSize: 14, marginBottom: 22 }, error: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, backgroundColor: '#FFF0F0', padding: 12, marginBottom: 14 }, errorText: { flex: 1, color: '#C74646', fontSize: 12 }, label: { color: '#697386', fontSize: 12, fontWeight: '700', marginBottom: 7 }, input: { height: 48, borderWidth: 1, borderColor: '#E3E7ED', borderRadius: 10, paddingHorizontal: 12, marginBottom: 16, color: '#182230' }, primary: { height: 48, borderRadius: 10, backgroundColor: '#176B87', alignItems: 'center', justifyContent: 'center', marginTop: 4 }, disabled: { opacity: 0.65 }, primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 }, footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 }, footerText: { color: '#697386', fontSize: 13 }, link: { color: '#176B87', fontSize: 13, fontWeight: '800' },
});
