import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limit';
import { createHash, timingSafeEqual } from 'crypto';

const ADMIN_USER = process.env.ADMIN_USER || '';
const ADMIN_PASS_HASH = process.env.ADMIN_PASS_HASH || '';

function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  if (!rateLimit(`auth:${ip}`, 5, 300_000)) {
    return NextResponse.json({ error: 'Privela pokusov.' }, { status: 429 });
  }

  if (!ADMIN_USER || !ADMIN_PASS_HASH) {
    return NextResponse.json({ error: 'Auth not configured' }, { status: 500 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { user, pass } = body;
  if (typeof user !== 'string' || typeof pass !== 'string') {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const userMatch = user === ADMIN_USER;
  const passHash = sha256(pass);

  // Timing-safe comparison
  let passMatch = false;
  try {
    passMatch = timingSafeEqual(Buffer.from(passHash), Buffer.from(ADMIN_PASS_HASH));
  } catch {
    passMatch = false;
  }

  if (userMatch && passMatch) {
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Nespravne udaje' }, { status: 401 });
}
