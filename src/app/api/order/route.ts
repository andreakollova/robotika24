import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limit';
import { sanitizeForSlack, sanitizeText, isValidEmail } from '@/lib/sanitize';

const SLACK_WEBHOOK = process.env.SLACK_WEBHOOK_URL || '';

const VALID_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  if (!rateLimit(`order:${ip}`, 5, 300_000)) {
    return NextResponse.json({ error: 'Privela pokusov. Skuste neskor.' }, { status: 429 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { name, email, phone, product, size, note } = body;

  if (!name || !email || !product) {
    return NextResponse.json({ error: 'Vyplnte vsetky povinne polia.' }, { status: 400 });
  }

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: 'Neplatny email.' }, { status: 400 });
  }

  if (size && !VALID_SIZES.includes(size)) {
    return NextResponse.json({ error: 'Neplatna velkost.' }, { status: 400 });
  }

  if (SLACK_WEBHOOK) {
    try {
      await fetch(SLACK_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `*robotika24 ESHOP - Nova objednavka*\n\nProdukt: ${sanitizeForSlack(sanitizeText(product, 200))}\nVelkost: ${sanitizeForSlack(size || '-', 10)}\nMeno: ${sanitizeForSlack(sanitizeText(name, 100))}\nEmail: ${sanitizeForSlack(email, 254)}\nTelefon: ${sanitizeForSlack(sanitizeText(phone || '-', 20))}\nPoznamka: ${sanitizeForSlack(sanitizeText(note || '-', 500))}`,
        }),
      });
    } catch {}
  }

  return NextResponse.json({ message: 'Objednavka bola odoslana! Budeme vas kontaktovat.' });
}
