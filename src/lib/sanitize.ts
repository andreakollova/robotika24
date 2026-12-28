// Strip Slack mrkdwn injection characters and limit length
export function sanitizeForSlack(input: string, maxLength = 500): string {
  return input
    .replace(/[<>&]/g, '')  // Remove Slack special chars (links, mentions)
    .replace(/[@#!]/g, '')  // Remove mention triggers
    .slice(0, maxLength)
    .trim();
}

// Basic email validation
export function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

// Sanitize generic text input
export function sanitizeText(input: string, maxLength = 1000): string {
  if (typeof input !== 'string') return '';
  return input.slice(0, maxLength).trim();
}
