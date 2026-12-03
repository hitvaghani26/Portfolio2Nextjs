import 'server-only';
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { Resend } from 'resend';
import { contactMessageEmail } from '../../emails/contact-message';
import { isEmailAddress, validateContact } from '../../lib/contact';

export const runtime = 'nodejs';
export const maxDuration = 30;

const maxBodyBytes = 24_000;
const windowMs = 10 * 60 * 1000;
// Bounded per-instance limits. Cloudflare must enforce the distributed edge limit.
const attempts = new Map<string, { count: number; resetAt: number; nextAllowedAt: number }>();
let hourlyBudget = { count: 0, resetAt: 0 };

function json(body: object, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function retryAfter(request: Request) {
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.resetAt <= now) attempts.delete(key);
  // These headers must be overwritten by the hosting proxy (as on Vercel).
  // Never trust body fields or cf-connecting-ip on a publicly reachable origin.
  const forwarded = request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-forwarded-for');
  const address = forwarded?.split(',')[0].trim() || '';
  const version = address.includes('%') ? 0 : isIP(address);
  // Equivalent IPv6 spellings share a bucket; invalid/missing IPs share a
  // conservative fallback rather than creating unlimited in-memory entries.
  const ip = version === 6 ? new URL(`http://[${address}]`).hostname : version === 4 ? address : 'unknown';
  const key = createHash('sha256').update(ip).digest('hex');
  const entry = attempts.get(key);
  if (!entry) {
    if (attempts.size >= 1000) return 60;
    attempts.set(key, { count: 1, resetAt: now + windowMs, nextAllowedAt: now + 30_000 });
  } else {
    if (now < entry.nextAllowedAt) return Math.max(1, Math.ceil((entry.nextAllowedAt - now) / 1000));
    if (entry.count >= 5) return Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    entry.count++;
    entry.nextAllowedAt = now + 30_000;
  }
  return 0;
}

function reserveEmailBudget() {
  const now = Date.now();
  if (hourlyBudget.resetAt <= now) hourlyBudget = { count: 0, resetAt: now + 60 * 60 * 1000 };
  if (hourlyBudget.count >= 20) return Math.max(1, Math.ceil((hourlyBudget.resetAt - now) / 1000));
  hourlyBudget.count++;
  return 0;
}

async function readBody(request: Request): Promise<{ input?: unknown; status?: number }> {
  if (Number(request.headers.get('content-length')) > maxBodyBytes) return { status: 413 };
  const reader = request.body?.getReader();
  if (!reader) return { status: 400 };
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = '';
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  try {
    const expired = new Promise<never>((_, reject) => { timeout = setTimeout(() => { timedOut = true; void reader.cancel().catch(() => {}); reject(new Error('Request body timeout')); }, 5000); });
    const read = async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBodyBytes) { await reader.cancel(); return { status: 413 }; }
        body += decoder.decode(value, { stream: true });
      }
      return { input: JSON.parse(body + decoder.decode()) as unknown };
    };
    return await Promise.race([read(), expired]);
  } catch {
    return { status: timedOut ? 408 : 400 };
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  let sameOrigin = true;
  if (origin) {
    try {
      const source = new URL(origin);
      // Next.js can use an internal hostname in request.url behind a proxy.
      // Host is the public target the browser addressed, including its port.
      const host = (request.headers.get('host') || new URL(request.url).host).toLowerCase();
      sameOrigin = (source.protocol === 'https:' || source.protocol === 'http:') && source.host === host;
    } catch { sameOrigin = false; }
  }
  if (!sameOrigin || request.headers.get('sec-fetch-site') === 'cross-site') {
    return json({ error: 'Please send your message from the contact form on this website.' }, 403);
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ error: 'Please submit the contact form as JSON.' }, 415);
  }

  const ipRetry = retryAfter(request);
  if (ipRetry) return json({ error: 'Please wait before sending another message.' }, 429, { 'Retry-After': String(ipRetry) });

  const { input, status } = await readBody(request);
  if (status) return json({ error: status === 413 ? 'Your message is too large.' : 'Please check your message and try again.' }, status);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'Please check your message and try again.' }, 400);
  // Silently discard submissions to this field, which is hidden from visitors.
  if (typeof (input as Record<string, unknown>).website === 'string' && (input as Record<string, unknown>).website) return json({ ok: true });
  const { values, errors } = validateContact(input);
  if (Object.keys(errors).length) return json({ error: 'Please check the highlighted fields.', errors }, 400);
  const submissionId = request.headers.get('idempotency-key');
  if (!submissionId || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId)) return json({ error: 'Please refresh the page and try sending your message again.' }, 400);

  // Private settings are read only here, never in client components.
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  const to = process.env.CONTACT_TO_EMAIL?.trim();
  const senderAddress = from?.match(/<([^<>]+)>$/)?.[1] || from;
  if (!apiKey || !from || !to || !senderAddress || !isEmailAddress(senderAddress) || !isEmailAddress(to) || /[\r\n]/.test(from)) return json({ error: 'The contact form is temporarily unavailable. Please use the email link instead.' }, 503);
  const retry = reserveEmailBudget();
  if (retry) return json({ error: 'You have sent several messages. Please wait before trying again.' }, 429, { 'Retry-After': String(retry) });

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({ from, to: [to], replyTo: values.email, ...contactMessageEmail(values) }, {
      idempotencyKey: `portfolio-contact/${submissionId}`,
      signal: AbortSignal.timeout(15_000),
    });
    if (error || !data?.id) {
      console.error('Contact email delivery failed.', { status: error?.statusCode ?? 'unknown' });
      return json({ error: 'Your message could not be sent. Please try again, or use the email link.' }, 502);
    }
    return json({ ok: true });
  } catch {
    // Never return or log provider response bodies, form contents or credentials.
    console.error('Contact email delivery could not be completed.');
    return json({ error: 'Your message could not be sent. Please try again, or use the email link.' }, 502);
  }
}
