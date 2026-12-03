import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Link, router } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';

export default function SignupScreen() {
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!fullName.trim() || !organizationName.trim() || !email.trim() || password.length < 6) {
      setError('Renseignez tous les champs. Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const signedIn = await signUp(email, password, fullName, organizationName);
      if (signedIn) {
        router.replace('/(tabs)');
      } else {
        setError('Compte créé. Consultez votre email pour confirmer votre adresse avant de vous connecter.');
      }
    } catch (signUpError) {
      setError(signUpError instanceof Error ? signUpError.message : 'Création du compte impossible.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <View style={styles.brand}><View style={styles.brandIcon}><Ionicons name="cube-outline" size={28} color="#FFFFFF" /></View><Text style={styles.brandName}>StockFlow</Text></View>
            <Text style={styles.title}>Créer un compte</Text>
            <Text style={styles.subtitle}>Configurez votre établissement et votre accès administrateur.</Text>

            {error && <View style={styles.error}><Ionicons name="alert-circle-outline" size={18} color="#C74646" /><Text style={styles.errorText}>{error}</Text></View>}

            <Text style={styles.label}>Nom complet</Text><TextInput value={fullName} onChangeText={setFullName} autoComplete="name" placeholder="Amélie Martin" placeholderTextColor="#98A2B3" style={styles.input} />
            <Text style={styles.label}>Établissement</Text><TextInput value={organizationName} onChangeText={setOrganizationName} placeholder="Hôtel du Parc" placeholderTextColor="#98A2B3" style={styles.input} />
            <Text style={styles.label}>Adresse email</Text><TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="vous@exemple.fr" placeholderTextColor="#98A2B3" style={styles.input} />
            <Text style={styles.label}>Mot de passe</Text><TextInput value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="Au moins 6 caractères" placeholderTextColor="#98A2B3" style={styles.input} />

            <Pressable disabled={submitting} onPress={submit} style={[styles.primary, submitting && styles.disabled]}>{submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>Créer mon compte</Text>}</Pressable>
            <View style={styles.footer}><Text style={styles.footerText}>Déjà inscrit ? </Text><Link href="/login" asChild><Pressable><Text style={styles.link}>Se connecter</Text></Pressable></Link></View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' }, flex: { flex: 1 }, container: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }, card: { width: '100%', maxWidth: 420, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#EDF0F4', padding: 24 }, brand: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 }, brandIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#176B87', alignItems: 'center', justifyContent: 'center', marginRight: 10 }, brandName: { color: '#182230', fontSize: 20, fontWeight: '800' }, title: { color: '#182230', fontSize: 26, fontWeight: '800', marginBottom: 6 }, subtitle: { color: '#697386', fontSize: 14, marginBottom: 20 }, error: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, backgroundColor: '#FFF0F0', padding: 12, marginBottom: 14 }, errorText: { flex: 1, color: '#C74646', fontSize: 12 }, label: { color: '#697386', fontSize: 12, fontWeight: '700', marginBottom: 7 }, input: { height: 48, borderWidth: 1, borderColor: '#E3E7ED', borderRadius: 10, paddingHorizontal: 12, marginBottom: 14, color: '#182230' }, primary: { height: 48, borderRadius: 10, backgroundColor: '#176B87', alignItems: 'center', justifyContent: 'center', marginTop: 4 }, disabled: { opacity: 0.65 }, primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 }, footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 }, footerText: { color: '#697386', fontSize: 13 }, link: { color: '#176B87', fontSize: 13, fontWeight: '800' },
});
