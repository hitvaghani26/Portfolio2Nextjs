This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Contact email (Resend)

The contact form posts to `POST /api/contact`. Only the server route reads the
Resend credentials and sends email. The recipient is fixed by server configuration;
the visitor's validated address is used for Reply-To.

Set these variables in `.env.local` (or `.env`) and in your deployment's environment settings:

```dotenv
RESEND_API_KEY=re_your_private_key
RESEND_FROM_EMAIL="Portfolio <contact@mail.hitvaghani.dev>"
CONTACT_TO_EMAIL=your-inbox@example.com
```

Verify `mail.hitvaghani.dev` in Resend before sending. Keep the API key private and
use a key with sending access restricted to this domain. Environment files are
ignored by Git. The template includes HTML and plain text; message text is escaped
before it is inserted into HTML. Retrying an unchanged submission reuses a Resend
idempotency key, so an uncertain network response does not create duplicate emails.

### Contact-form abuse protection

- Browser: disables repeat clicks while sending and persists a 30-second cooldown
  across refreshes and tabs. The browser honors the server's `Retry-After` response.
- Server: one attempt every 30 seconds and five attempts per ten minutes per IP;
  up to twenty provider calls per hour per server instance. IPs are hashed in memory.
- Requests: same-origin checks, JSON only, a hidden spam field, validated field
  lengths, a 24 KB streaming body limit, a five-second body-read timeout and a
  fifteen-second email-provider timeout. Credentials and provider error bodies
  are never included in client responses.

The application limits use a bounded in-memory map; no database or extra
environment variables are required. They reset on restarts and are not shared
across server instances. Vercel sanitizes forwarded IP headers; a self-hosted
deployment must also overwrite those headers in its trusted reverse proxy.
Equivalent IPv6 spellings share a bucket, and missing/invalid addresses share a
fallback bucket. Another reverse proxy can cause multiple visitors to share an
observed IP. Browser cooldowns are usability features, and application checks do
not replace network-level DDoS protection.

For optional protection before requests reach the server, use your existing
Cloudflare account. Ensure the **website's** DNS records are proxied, then open
**Security → Security rules → Create rule → Rate limiting rules**. A rule compatible
with the Free plan is:

```text
Rule name: Portfolio contact rate limit
Expression: http.request.uri.path eq "/api/contact"
Counting characteristic: IP
Threshold: 5 requests in 10 seconds
Action: Block
Mitigation duration: 10 seconds
```

This rule must be enabled in the Cloudflare dashboard; committing this repository
does not apply it. Review origin access separately so requests sent directly to
your hosting provider receive its own firewall and DDoS protection.

References: [Resend Next.js](https://resend.com/docs/send-with-nextjs),
[idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys),
[Vercel IP headers](https://vercel.com/docs/headers/request-headers#x-forwarded-for),
[Cloudflare rate limiting](https://developers.cloudflare.com/waf/rate-limiting-rules/).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
