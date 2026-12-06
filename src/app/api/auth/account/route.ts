import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function DELETE() {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: 'Service role key not configured on server; account deletion unavailable.' },
      { status: 503 }
    );
  }

  const { error } = await admin.auth.admin.deleteUser(session.userId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const supabase = await createSupabaseServerClient();
  await supabase?.auth.signOut({ scope: 'local' });

  return NextResponse.json({ ok: true, deleted: true });
}
