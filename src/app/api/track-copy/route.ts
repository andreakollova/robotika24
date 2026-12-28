import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limit';
import { sanitizeForSlack } from '@/lib/sanitize';

const SLACK_WEBHOOK = process.env.SLACK_WEBHOOK_URL || '';

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  if (!rateLimit(`copy:${ip}`, 5, 60_000)) {
    return NextResponse.json({ ok: true });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { url, textLength, firstWords } = body;

  if (typeof textLength !== 'number' || textLength < 100) {
    return NextResponse.json({ ok: true });
  }

  if (SLACK_WEBHOOK) {
    try {
      const safeUrl = sanitizeForSlack(String(url || ''), 200);
      const safeWords = sanitizeForSlack(String(firstWords || ''), 100);
      await fetch(SLACK_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `*robotika24 - Kopírovanie obsahu*\n\nNiekto skopíroval ${textLength} znakov z:\n${safeUrl}\n\nPrvych 100 znakov:\n_${safeWords}_`,
        }),
      });
    } catch {}
  }

  return NextResponse.json({ ok: true });
}
