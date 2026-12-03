import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface Profile {
  id: string;
  organization_id: string | null;
  full_name: string | null;
  role: 'admin' | 'member';
}

interface Organization {
  id: string;
  name: string;
  owner_id: string;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  organization: Organization | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string, organizationName: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadUserContext = async (nextSession: Session | null) => {
      if (!nextSession) {
        if (mounted) {
          setProfile(null);
          setOrganization(null);
        }
        return;
      }

      let ensuredOrganizationId: string | null = null;

      try {
        const { data, error } = await supabase.rpc('ensure_current_profile');
        if (!error && typeof data === 'string') ensuredOrganizationId = data;
      } catch {
        // The migration can be applied after a previous app session.
      }

      if (!mounted) return;

      if (ensuredOrganizationId) {
        const fallbackFullName = typeof nextSession.user.user_metadata?.full_name === 'string'
          ? nextSession.user.user_metadata.full_name
          : null;
        const organizationName = typeof nextSession.user.user_metadata?.organization_name === 'string'
          ? nextSession.user.user_metadata.organization_name
          : 'Mon établissement';

        setProfile({
          id: nextSession.user.id,
          organization_id: ensuredOrganizationId,
          full_name: fallbackFullName,
          role: 'admin',
        });

        if (mounted) {
          setOrganization({
            id: ensuredOrganizationId,
            name: organizationName,
            owner_id: nextSession.user.id,
          });
        }
        return;
      }

      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('id, organization_id, full_name, role')
        .eq('id', nextSession.user.id)
        .maybeSingle();

      if (!mounted) return;

      const nextProfile = profileError
        ? {
            id: nextSession.user.id,
            organization_id: ensuredOrganizationId,
            full_name: typeof nextSession.user.user_metadata?.full_name === 'string'
              ? nextSession.user.user_metadata.full_name
              : null,
            role: 'admin' as const,
          }
        : profileData as Profile | null;

      setProfile(nextProfile);

      const organizationId = nextProfile?.organization_id ?? ensuredOrganizationId;

      if (organizationId) {
        const organizationName = typeof nextSession.user.user_metadata?.organization_name === 'string'
          ? nextSession.user.user_metadata.organization_name
          : 'Mon établissement';

        if (mounted) {
          setOrganization({
            id: organizationId,
            name: organizationName,
            owner_id: nextSession.user.id,
          });
        }
      } else {
        setOrganization(null);
      }
    };

    supabase.auth.getSession().then(async ({ data }) => {
      await loadUserContext(data.session);
      if (mounted) {
        setSession(data.session);
        setLoading(false);
      }
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      void loadUserContext(nextSession);
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    session,
    user: session?.user ?? null,
    profile,
    organization,
    loading,
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    },
    signUp: async (email, password, fullName, organizationName) => {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            organization_name: organizationName.trim(),
          },
        },
      });
      if (error) throw error;
      return Boolean(data.session);
    },
    signOut: async () => {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
  }), [session, profile, organization, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
