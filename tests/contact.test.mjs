import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import ts from 'typescript';

const nativeRequire = createRequire(import.meta.url);
const root = new URL('../', import.meta.url);
const valid = { name: 'Alex Morgan', email: 'alex@example.com', message: 'Hello Hit,\nI would like to discuss a project.', website: '' };

// Exercise the actual endpoint with an isolated clock, fake credentials and a
// mocked SDK. These tests never load .env or send a real email.
function harness({ send, env = {}, shortTimeout = false } = {}) {
  let now = 1_700_000_000_000;
  const deliveries = [];
  const logs = [];
  const cache = new Map();
  const fakeEnv = { RESEND_API_KEY: 're_test_not_a_real_key', RESEND_FROM_EMAIL: 'Portfolio <contact@mail.hitvaghani.dev>', CONTACT_TO_EMAIL: 'owner@example.com', ...env };
  class FakeResend {
    constructor(key) {
      assert.equal(key, fakeEnv.RESEND_API_KEY);
      this.emails = { send: async (message, options) => {
        deliveries.push({ message, options });
        return send ? send(message, options) : { data: { id: 'test-email-id' }, error: null };
      } };
    }
  }
  function load(url) {
    if (cache.has(url.href)) return cache.get(url.href).exports;
    const { outputText } = ts.transpileModule(readFileSync(url, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
    const compiledModule = { exports: {} };
    cache.set(url.href, compiledModule);
    const require = name => {
      if (name === 'server-only') return {};
      if (name === 'resend') return { Resend: FakeResend };
      if (name.startsWith('.')) return load(new URL(name + '.ts', url));
      return nativeRequire(name);
    };
    new Function('require', 'module', 'exports', 'process', 'Date', 'console', 'setTimeout', outputText)(
      require, compiledModule, compiledModule.exports, { env: fakeEnv }, { now: () => now }, { error: (...args) => logs.push(args) },
      (callback, delay) => setTimeout(callback, shortTimeout ? Math.min(delay, 20) : delay),
    );
    return compiledModule.exports;
  }
  return {
    ...load(new URL('app/api/contact/route.ts', root)),
    template: load(new URL('app/emails/contact-message.ts', root)).contactMessageEmail,
    validate: load(new URL('app/lib/contact.ts', root)).validateContact,
    deliveries, logs, advance: ms => { now += ms; },
  };
}

function request(body = valid, headers = {}) {
  return new Request('https://hitvaghani.dev/api/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://hitvaghani.dev', 'idempotency-key': randomUUID(), 'x-forwarded-for': '203.0.113.1', ...headers },
    body: JSON.stringify(body),
  });
}

test('sends only to the configured inbox, with visitor Reply-To and retry protection', async () => {
  const h = harness();
  const id = randomUUID();
  const response = await h.POST(request({ ...valid, to: 'attacker@example.com', from: 'spoof@example.com' }, { 'idempotency-key': id }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const [{ message, options }] = h.deliveries;
  assert.deepEqual(message.to, ['owner@example.com']);
  assert.equal(message.from, 'Portfolio <contact@mail.hitvaghani.dev>');
  assert.equal(message.replyTo, valid.email);
  assert.match(message.text, /Hello Hit,\n/);
  assert.equal(options.idempotencyKey, 'portfolio-contact/' + id);
  assert.ok(options.signal instanceof AbortSignal);
});

test('escapes email HTML and keeps the original message in the plain-text version', () => {
  const h = harness();
  const message = '<script>alert(1)</script>\n<img src=x onerror=alert(1)>';
  const email = h.template({ ...valid, name: 'Alex <Morgan> & "Co"', message });
  assert.ok(!email.html.includes('<script>'));
  assert.ok(!email.html.includes('<img'));
  assert.match(email.html, /Alex &lt;Morgan&gt; &amp; &quot;Co&quot;/);
  assert.match(email.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;<br \/>/);
  assert.ok(email.text.includes(message));
  assert.match(email.html, /mailto:alex%40example.com/);
});

test('validates types, lengths and email-header injection before calling Resend', async () => {
  for (const body of [null, [], { ...valid, name: 42 }, { ...valid, email: 'alex@example.com\r\nBcc: someone@example.com' }, { ...valid, message: 'x'.repeat(5001) }, { ...valid, name: 'x'.repeat(151) }]) {
    const h = harness();
    assert.equal((await h.POST(request(body))).status, 400);
    assert.equal(h.deliveries.length, 0);
  }
});

test('rejects cross-site submissions, wrong content types and missing retry IDs', async () => {
  const h = harness();
  assert.equal((await h.POST(request(valid, { origin: 'https://unrelated.example' }))).status, 403);
  assert.equal((await h.POST(request(valid, { 'sec-fetch-site': 'cross-site' }))).status, 403);
  assert.equal((await h.POST(request(valid, { 'content-type': 'text/plain' }))).status, 415);
  assert.equal((await h.POST(request(valid, { 'idempotency-key': '' }))).status, 400);
  assert.equal(h.deliveries.length, 0);
});

test('honeypot submissions are discarded without sending email', async () => {
  const h = harness();
  assert.equal((await h.POST(request({ ...valid, website: 'https://spam.example' }))).status, 200);
  assert.equal(h.deliveries.length, 0);
});

test('origin checks use the public Host behind a reverse proxy', async () => {
  const h = harness();
  const sameHost = new Request('http://localhost:3112/api/contact', {
    method: 'POST', headers: { host: '127.0.0.1:3112', origin: 'http://127.0.0.1:3112', 'content-type': 'application/json' },
    body: JSON.stringify({ website: 'bot-trap-test' }),
  });
  assert.equal((await h.POST(sameHost)).status, 200);
  const wrongHost = new Request('http://internal:3000/api/contact', {
    method: 'POST', headers: { host: 'hitvaghani.dev', origin: 'http://internal:3000', 'content-type': 'application/json' },
    body: JSON.stringify(valid),
  });
  assert.equal((await h.POST(wrongHost)).status, 403);
  assert.equal((await h.POST(request(valid, { origin: 'null' }))).status, 403);
  assert.equal(h.deliveries.length, 0);
});

test('limits each IP to one attempt per 30 seconds and five attempts per ten minutes', async () => {
  const h = harness();
  assert.equal((await h.POST(request())).status, 200);
  const cooldown = await h.POST(request());
  assert.equal(cooldown.status, 429);
  assert.equal(cooldown.headers.get('retry-after'), '30');
  for (let i = 1; i < 5; i++) {
    h.advance(30_000);
    assert.equal((await h.POST(request())).status, 200);
  }
  h.advance(30_000);
  assert.equal((await h.POST(request())).status, 429);
  assert.equal(h.deliveries.length, 5);
  h.advance(600_000);
  assert.equal((await h.POST(request())).status, 200);
});

test('IP limits are independent and request-body IP spoofing does not bypass them', async () => {
  const h = harness();
  assert.equal((await h.POST(request())).status, 200);
  assert.equal((await h.POST(request({ ...valid, ip: '203.0.113.2' }))).status, 429);
  assert.equal((await h.POST(request(valid, { 'x-forwarded-for': '203.0.113.2' }))).status, 200);
});

test('simultaneous requests from one IP cannot race past the cooldown', async () => {
  const h = harness();
  const responses = await Promise.all(Array.from({ length: 20 }, () => h.POST(request())));
  assert.equal(responses.filter(response => response.status === 200).length, 1);
  assert.equal(responses.filter(response => response.status === 429).length, 19);
  assert.equal(h.deliveries.length, 1);
});

test('equivalent IPv6 addresses use the same rate-limit bucket', async () => {
  const h = harness();
  assert.equal((await h.POST(request(valid, { 'x-forwarded-for': '2001:db8::1' }))).status, 200);
  assert.equal((await h.POST(request(valid, { 'x-forwarded-for': '2001:0DB8:0000:0000:0000:0000:0000:0001' }))).status, 429);
  assert.equal(h.deliveries.length, 1);
});

test('the hosting proxy IP takes precedence over other forwarded addresses', async () => {
  const h = harness();
  assert.equal((await h.POST(request(valid, { 'x-vercel-forwarded-for': '203.0.113.10', 'x-forwarded-for': '203.0.113.1' }))).status, 200);
  assert.equal((await h.POST(request(valid, { 'x-vercel-forwarded-for': '203.0.113.10', 'x-forwarded-for': '203.0.113.2' }))).status, 429);
  assert.equal(h.deliveries.length, 1);
});

test('invalid or missing IP values cannot create unlimited independent buckets', async () => {
  const h = harness();
  assert.equal((await h.POST(request(valid, { 'x-forwarded-for': '' }))).status, 200);
  assert.equal((await h.POST(request(valid, { 'x-forwarded-for': 'invalid-ip-one' }))).status, 429);
  assert.equal((await h.POST(request(valid, { 'x-forwarded-for': 'invalid-ip-two' }))).status, 429);
  assert.equal((await h.POST(request(valid, { 'x-forwarded-for': 'fe80::1%eth0' }))).status, 429);
  assert.equal(h.deliveries.length, 1);
});

test('limits provider calls across different IPs to twenty per hour per instance', async () => {
  const h = harness();
  for (let i = 0; i < 20; i++) assert.equal((await h.POST(request(valid, { 'x-forwarded-for': `203.0.113.${i + 1}` }))).status, 200);
  assert.equal((await h.POST(request(valid, { 'x-forwarded-for': '203.0.113.50' }))).status, 429);
  assert.equal(h.deliveries.length, 20);
  h.advance(3_600_000);
  assert.equal((await h.POST(request(valid, { 'x-forwarded-for': '203.0.113.50' }))).status, 200);
});

test('rejects oversized chunked bodies even without a Content-Length header', async () => {
  const h = harness();
  let cancelled = false;
  const stream = new ReadableStream({ start(controller) { for (let i = 0; i < 3; i++) controller.enqueue(new Uint8Array(12_000)); }, cancel() { cancelled = true; } });
  const response = await h.POST(new Request('https://hitvaghani.dev/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: stream, duplex: 'half' }));
  assert.equal(response.status, 413);
  assert.ok(cancelled);
  assert.equal(h.deliveries.length, 0);
});

test('stops reading stalled request bodies', async () => {
  const h = harness({ shortTimeout: true });
  let cancelled = false;
  const stream = new ReadableStream({ cancel() { cancelled = true; } });
  const response = await h.POST(new Request('https://hitvaghani.dev/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: stream, duplex: 'half' }));
  assert.equal(response.status, 408);
  assert.ok(cancelled);
  assert.equal(h.deliveries.length, 0);
});

test('missing configuration fails safely; provider errors do not expose secrets', async () => {
  const missing = harness({ env: { RESEND_API_KEY: '' } });
  assert.equal((await missing.POST(request())).status, 503);
  assert.equal(missing.deliveries.length, 0);
  const sentinel = 'PRIVATE_VALUE_MUST_NEVER_APPEAR';
  const failure = harness({ send: async () => ({ data: null, error: { statusCode: 403, message: sentinel } }) });
  const response = await failure.POST(request());
  assert.equal(response.status, 502);
  assert.ok(!(await response.text()).includes(sentinel));
  assert.ok(!JSON.stringify(failure.logs).includes(sentinel));
  const thrown = harness({ send: async () => { throw new Error(sentinel); } });
  assert.equal((await thrown.POST(request())).status, 502);
  assert.ok(!JSON.stringify(thrown.logs).includes(sentinel));
});

test('retrying an unchanged message produces the same email payload and key', async () => {
  const h = harness();
  const id = randomUUID();
  await h.POST(request(valid, { 'idempotency-key': id }));
  h.advance(30_000);
  await h.POST(request(valid, { 'idempotency-key': id }));
  assert.deepEqual(h.deliveries[0].message, h.deliveries[1].message);
  assert.equal(h.deliveries[0].options.idempotencyKey, h.deliveries[1].options.idempotencyKey);
});
