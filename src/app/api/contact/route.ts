import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limit';
import { sanitizeForSlack, sanitizeText, isValidEmail } from '@/lib/sanitize';

const SLACK_WEBHOOK = process.env.SLACK_WEBHOOK_URL || '';

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  if (!rateLimit(`contact:${ip}`, 3, 300_000)) {
    return NextResponse.json({ error: 'Priveľa pokusov. Skúste neskôr.' }, { status: 429 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { name, email, message, captchaA, captchaB, captchaAnswer } = body;

  if (!name || !email || !message) {
    return NextResponse.json({ error: 'Vyplnte vsetky povinne polia.' }, { status: 400 });
  }

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: 'Neplatny email.' }, { status: 400 });
  }

  // Server-side captcha verification
  if (typeof captchaA !== 'number' || typeof captchaB !== 'number' || typeof captchaAnswer !== 'number') {
    return NextResponse.json({ error: 'Nespravna captcha.' }, { status: 400 });
  }
  if (captchaA + captchaB !== captchaAnswer) {
    return NextResponse.json({ error: 'Nespravna captcha.' }, { status: 400 });
  }

  const safeName = sanitizeText(name, 100);
  const safeMessage = sanitizeText(message, 2000);

  if (SLACK_WEBHOOK) {
    try {
      await fetch(SLACK_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `*robotika24 - Kontaktny formular*\n\nMeno: ${sanitizeForSlack(safeName)}\nEmail: ${sanitizeForSlack(email, 254)}\nSprava: ${sanitizeForSlack(safeMessage, 1000)}`,
        }),
      });
    } catch {}
  }

  return NextResponse.json({ message: 'Sprava bola odoslana. Dakujeme!' });
}
