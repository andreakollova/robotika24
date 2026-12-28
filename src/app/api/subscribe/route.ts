import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { rateLimit } from '@/lib/rate-limit';
import { isValidEmail, sanitizeForSlack } from '@/lib/sanitize';

const supabase = createClient(
  'https://odpwfmrllqjdzgbgrxfc.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

const SLACK_WEBHOOK = process.env.SLACK_WEBHOOK_URL || '';
const SLACK_CHANNEL_ID = 'C0C7F44R3UN';

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  if (!rateLimit(`subscribe:${ip}`, 5, 300_000)) {
    return NextResponse.json({ error: 'Priveľa pokusov. Skúste neskôr.' }, { status: 429 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { email } = body;

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: 'Neplatný email' }, { status: 400 });
  }

  const emailHash = createHash('sha256').update(email.toLowerCase().trim()).digest('hex');

  const { data: existing } = await supabase
    .from('subscribers')
    .select('id')
    .eq('email_hash', emailHash)
    .limit(1);

  if (existing && existing.length > 0) {
    return NextResponse.json({ message: 'Uz ste prihlaseny na odber.' });
  }

  const { error } = await supabase
    .from('subscribers')
    .insert({ email_hash: emailHash });

  if (error) {
    return NextResponse.json({ error: 'Chyba pri ukladani' }, { status: 500 });
  }

  const { count } = await supabase
    .from('subscribers')
    .select('id', { count: 'exact', head: true });

  const [localPart, domain] = email.split('@');
  const masked = sanitizeForSlack(localPart.substring(0, 2) + '***@' + domain, 100);

  if (SLACK_WEBHOOK) {
    try {
      await fetch(SLACK_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: SLACK_CHANNEL_ID,
          text: `*robotika24 - Novy odberatel*\n${masked}\nCelkom odberatelov: ${count}`,
        }),
      });
    } catch {}
  }

  return NextResponse.json({ message: 'Uspesne prihlaseny na odber!' });
}
