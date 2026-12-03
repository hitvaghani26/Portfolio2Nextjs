'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { BsGithub, BsLinkedin } from 'react-icons/bs';
import { contactCooldownSeconds, contactLimits, validateContact, type ContactValues, type ContactErrors } from '../lib/contact';

const contactEmail = 'hit.vaghani.dev@gmail.com';
type Values = ContactValues;
type Errors = ContactErrors;
const cooldownKey = 'portfolio-contact-next-send';
type Feedback = { type: 'success' | 'error' | 'info'; message: string };
const initialValues: Values = { name: '', email: '', message: '' };

export default function ContactSection() {
  const [values, setValues] = useState<Values>(initialValues);
  const [errors, setErrors] = useState<Errors>({});
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [copied, setCopied] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const address = useRef<HTMLAnchorElement>(null);
  const website = useRef<HTMLInputElement>(null);
  const submissionId = useRef<string | null>(null);
  const sending = useRef(false);
  const cooldownUntil = useRef(0);
  const [cooldown, setCooldown] = useState(0);

  // Visitor feedback only: the server enforces limits independently.
  const remainingCooldown = useCallback(() => {
    let saved = 0;
    try { saved = Number(localStorage.getItem(cooldownKey)) || 0; } catch { /* In-memory cooldown still works. */ }
    const until = Math.max(cooldownUntil.current, saved < Date.now() + 3_600_000 ? saved : 0);
    return Math.max(0, Math.ceil((until - Date.now()) / 1000));
  }, []);

  function startCooldown(seconds: number) {
    const duration = Number.isFinite(seconds) ? Math.min(3600, Math.max(1, seconds)) : contactCooldownSeconds;
    cooldownUntil.current = Date.now() + duration * 1000;
    try { localStorage.setItem(cooldownKey, String(cooldownUntil.current)); } catch { /* Storage may be unavailable. */ }
    setCooldown(duration);
  }

  useEffect(() => {
    const tick = () => setCooldown(remainingCooldown());
    const initial = setTimeout(tick, 0);
    window.addEventListener('storage', tick);
    return () => { clearTimeout(initial); window.removeEventListener('storage', tick); };
  }, [remainingCooldown]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(remainingCooldown()), 1000);
    return () => clearTimeout(timer);
  }, [cooldown, remainingCooldown]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  function update(field: keyof Values, value: string) {
    submissionId.current = null;
    setValues(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: undefined }));
    setFeedback(null);
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(contactEmail);
      setCopied(true);
    } catch {
      if (address.current) {
        const range = document.createRange();
        range.selectNodeContents(address.current);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setFeedback({ type: 'info', message: 'Email address selected. Press Ctrl+C or Command+C to copy it.' });
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const remaining = remainingCooldown();
    if (remaining > 0) { setCooldown(remaining); return; }
    const { values: cleanValues, errors: nextErrors } = validateContact(values);
    setErrors(nextErrors);
    setFeedback(null);
    const firstError = (['name', 'email', 'message'] as const).find(field => nextErrors[field]);
    if (firstError) {
      form.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${firstError}"]`)?.focus();
      return;
    }

    sending.current = true;
    setIsSending(true);
    startCooldown(contactCooldownSeconds);
    try {
      submissionId.current ??= crypto.randomUUID();
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': submissionId.current },
        body: JSON.stringify({ ...cleanValues, website: website.current?.value || '' }),
        signal: AbortSignal.timeout(20_000),
      });
      const result = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; errors?: Errors };
      if (response.status === 429) startCooldown(Number(response.headers.get('Retry-After')) || contactCooldownSeconds);
      if (!response.ok || !result.ok) {
        if (response.status === 400 && result.errors) {
          setErrors(result.errors);
          const field = (['name', 'email', 'message'] as const).find(key => result.errors?.[key]);
          if (field) form.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${field}"]`)?.focus();
        }
        setFeedback({ type: 'error', message: typeof result.error === 'string' ? result.error : `Your message couldn’t be sent. Please email me at ${contactEmail}.` });
        return;
      }
      setValues(initialValues);
      submissionId.current = null;
      if (website.current) website.current.value = '';
      setFeedback({ type: 'success', message: 'Thanks for reaching out. Your message has been sent, and I’ll get back to you as soon as I can.' });
    } catch {
      setFeedback({ type: 'error', message: `Your message couldn’t be sent. Please try again, or email me directly at ${contactEmail}.` });
    } finally {
      sending.current = false;
      setIsSending(false);
    }
  }

  return (
    <>
      <section id="contact" aria-labelledby="contact-heading" className="border-t border-black/10">
        <div className="content-surface mx-auto max-w-7xl px-6 py-20 md:px-12 md:py-28 lg:px-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col py-3 lg:col-span-5 lg:py-5">
              <p className="mb-7 font-retail text-sm text-gray-500">Have something in mind?</p>
              <h2 id="contact-heading" className="font-swear-display text-5xl leading-tight md:text-6xl lg:text-7xl">Let’s talk.</h2>
              <p className="mt-6 max-w-xs font-retail text-base leading-relaxed text-gray-600">For a project, a role, or a question about my work—send me a note.</p>
              <div className="my-8 h-px bg-gray-200" />
              <p className="mb-3 font-retail text-sm text-gray-500">Email me directly</p>
              <div className="flex items-center gap-3"><a ref={address} href={`mailto:${contactEmail}`} className="break-all font-retail text-base underline decoration-gray-300 underline-offset-4 hover:decoration-black">{contactEmail}</a><button type="button" onClick={copyEmail} aria-label={copied ? 'Email address copied' : 'Copy email address'} className="shrink-0 p-2 text-gray-500 transition-colors hover:text-black"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">{copied ? <path d="m5 12 4 4L19 6" /> : <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>}</svg></button></div>
              <p role="status" className="mt-2 min-h-5 font-retail text-sm text-gray-500">{copied ? 'Copied to clipboard.' : ''}</p>
              <div className="mt-auto pt-10"><p className="mb-5 font-retail text-sm text-gray-500">Fulda, Germany</p><nav aria-label="Social profiles" className="flex flex-wrap gap-x-5 gap-y-3">{[
                { label: 'GitHub', href: 'https://github.com/hitvaghani26', Icon: BsGithub },
                { label: 'LinkedIn', href: 'https://www.linkedin.com/in/vaghani-hit-48487b235/', Icon: BsLinkedin },
              ].map(({ label, href, Icon }) => <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} profile (opens in a new tab)`} className="inline-flex items-center gap-2 font-retail text-sm text-gray-600 underline-offset-4 hover:text-black hover:underline"><Icon aria-hidden="true" className="h-3 w-3" /><span>{label}</span></a>)}</nav></div>
            </div>
            <div className="py-3 lg:col-span-7 lg:py-5">
              <h3 className="font-swear-display text-2xl md:text-3xl">Send a message</h3>
              <p className="mb-8 mt-3 max-w-lg font-retail text-base leading-relaxed text-gray-500">Leave a note below, or use the email link.</p>
              <form ref={form} onSubmit={submit} noValidate aria-label="Contact Hit Vaghani" aria-busy={isSending} className="font-retail">
                <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
                  <label htmlFor="contact-website">Website</label>
                  <input ref={website} id="contact-website" name="website" type="text" autoComplete="off" tabIndex={-1} maxLength={200} />
                </div>
                <fieldset disabled={isSending} className="min-w-0 space-y-6">
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div><label htmlFor="contact-name" className="mb-2 block text-sm text-gray-700">Your name <span aria-hidden="true">*</span></label><input id="contact-name" name="name" type="text" autoComplete="name" required maxLength={contactLimits.name} value={values.name} onChange={event => update('name', event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'contact-name-error' : undefined} className="contact-input" placeholder="Your full name" />{errors.name && <p id="contact-name-error" className="mt-2 text-sm text-red-700">{errors.name}</p>}</div>
                    <div><label htmlFor="contact-email" className="mb-2 block text-sm text-gray-700">Email address <span aria-hidden="true">*</span></label><input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={contactLimits.email} value={values.email} onChange={event => update('email', event.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'contact-email-error' : undefined} className="contact-input" placeholder="you@example.com" />{errors.email && <p id="contact-email-error" className="mt-2 text-sm text-red-700">{errors.email}</p>}</div>
                  </div>
                  <div><label htmlFor="contact-message" className="mb-2 block text-sm text-gray-700">Your message <span aria-hidden="true">*</span></label><textarea id="contact-message" name="message" rows={5} required maxLength={contactLimits.message} value={values.message} onChange={event => update('message', event.target.value)} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'contact-message-error' : undefined} className="contact-input resize-y" placeholder="A little about your project or the role." />{errors.message && <p id="contact-message-error" className="mt-2 text-sm text-red-700">{errors.message}</p>}</div>
                  <div className="flex flex-wrap items-center justify-between gap-5"><p className="max-w-xs text-sm leading-relaxed text-gray-500">{cooldown > 0 ? `Please wait ${cooldown}s before sending another message.` : 'Your message will go directly to my inbox.'}</p><button type="submit" disabled={cooldown > 0} className="inline-flex items-center gap-5 rounded-full bg-black px-6 py-3.5 text-sm text-white transition-colors hover:bg-gray-800 disabled:cursor-wait disabled:opacity-60">{isSending ? 'Sending…' : cooldown > 0 ? `Try again in ${cooldown}s` : 'Send message'}<span aria-hidden="true">↗</span></button></div>
                </fieldset>
                {feedback && <div role={feedback.type === 'error' ? 'alert' : 'status'} className={`mt-6 rounded-xl border px-4 py-3 text-sm leading-relaxed ${feedback.type === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-gray-200 bg-white text-gray-700'}`}>{feedback.message}</div>}
              </form>
            </div>
          </div>
        </div>
      </section>
      <footer className="content-surface border-t border-gray-200 px-6 py-7"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 font-retail text-sm text-gray-500 md:px-6 lg:px-14"><p>© {new Date().getFullYear()} Hit Vaghani</p><a href="#home" className="inline-flex items-center gap-3 transition-colors hover:text-black">Back to top <span aria-hidden="true">↑</span></a></div></footer>
    </>
  );
}
