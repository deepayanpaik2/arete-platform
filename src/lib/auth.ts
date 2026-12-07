import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import type { ProfileRecord, UserRole } from '@/types/database';

export interface AuthSessionContext {
  userId: string;
  email: string | undefined;
  profile: ProfileRecord;
}

export async function getSessionContext(): Promise<AuthSessionContext | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email,
    profile: profile as ProfileRecord,
  };
}

export async function requireApiAuth(allowedRoles?: UserRole[]) {
  if (!isSupabaseConfigured()) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Supabase is not configured. Add credentials to .env.local to enable database and auth.' },
        { status: 503 }
      ),
      session: null,
    };
  }

  const session = await getSessionContext();
  if (!session) {
    return {
      errorResponse: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
      session: null,
    };
  }

  if (allowedRoles && !allowedRoles.includes(session.profile.primary_role)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Forbidden: insufficient privileges for this operation' },
        { status: 403 }
      ),
      session: null,
    };
  }

  return { errorResponse: null, session };
}
