import 'server-only';
import type { ContactValues } from '../lib/contact';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}

// Inline styles and presentation tables work in Gmail, Outlook and mobile clients.
export function contactMessageEmail({ name, email, message }: ContactValues) {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br />');
  const replyUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Re: Your portfolio enquiry')}`;
  return {
    subject: 'New portfolio enquiry | Hit Vaghani',
    text: `NEW PORTFOLIO ENQUIRY\n\nFrom: ${name}\nEmail: ${email}\n\n${message}\n\nReply to this email to respond directly to ${name}.\nSent from the contact form at https://hitvaghani.dev`,
    html: `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>New portfolio enquiry</title></head>
<body style="margin:0;padding:0;background-color:#f4f4f2;color:#202020;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">A new message from ${safeName} through your portfolio.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f2;">
    <tr><td align="center" style="padding:36px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
        <tr><td style="padding:0 8px 20px;font-size:14px;font-weight:700;letter-spacing:-0.3px;">Hit Vaghani<span style="color:#737373;font-weight:400;"> / Portfolio</span></td></tr>
        <tr><td style="padding:32px 24px;background-color:#ffffff;border:1px solid #e2e2df;border-radius:16px;">
          <p style="margin:0 0 14px;color:#707070;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">New enquiry</p>
          <h1 style="margin:0 0 12px;font-size:30px;line-height:1.2;font-weight:500;letter-spacing:-1px;">A new conversation.</h1>
          <p style="margin:0 0 28px;color:#606060;font-size:15px;line-height:1.6;">Someone reached out through your website.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #ededeb;border-bottom:1px solid #ededeb;">
            <tr><td style="padding:18px 0 4px;color:#737373;font-size:11px;letter-spacing:1px;text-transform:uppercase;">From</td></tr>
            <tr><td style="padding:0 0 5px;font-size:17px;font-weight:700;overflow-wrap:anywhere;">${safeName}</td></tr>
            <tr><td style="padding:0 0 18px;font-size:14px;overflow-wrap:anywhere;"><a href="mailto:${encodeURIComponent(email)}" style="color:#525252;text-decoration:underline;">${safeEmail}</a></td></tr>
          </table>
          <h2 style="margin:28px 0 12px;font-size:11px;font-weight:700;color:#737373;letter-spacing:1px;text-transform:uppercase;">Message</h2>
          <div style="font-size:16px;line-height:1.8;overflow-wrap:anywhere;word-break:break-word;">${safeMessage}</div>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:30px;"><tr><td bgcolor="#202020" style="border-radius:7px;mso-padding-alt:14px 22px;"><a href="${replyUrl}" style="display:inline-block;padding:14px 22px;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Reply to ${safeName} &rarr;</a></td></tr></table>
          <p style="margin:16px 0 0;color:#737373;font-size:12px;line-height:1.6;">You can also reply directly to this email.</p>
        </td></tr>
        <tr><td align="center" style="padding:22px 12px;color:#737373;font-size:12px;line-height:1.6;">Sent from <a href="https://hitvaghani.dev" style="color:#525252;text-decoration:underline;">hitvaghani.dev</a><br />Portfolio contact form</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  };
}
