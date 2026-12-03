export type ContactValues = { name: string; email: string; message: string };
export type ContactErrors = Partial<Record<keyof ContactValues, string>>;

export const contactLimits = { name: 150, email: 254, message: 5000 } as const;
export const contactCooldownSeconds = 30;

export function isEmailAddress(value: string) {
  return value.length <= contactLimits.email && /^[A-Z0-9.!#$%&'*+/=?^_{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(value);
}

// Used for immediate client feedback and independent validation on the server.
export function validateContact(input: unknown): { values: ContactValues; errors: ContactErrors } {
  const record = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const values: ContactValues = {
    name: typeof record.name === 'string' ? record.name.trim() : '',
    email: typeof record.email === 'string' ? record.email.trim() : '',
    message: typeof record.message === 'string' ? record.message.replace(/\r\n?/g, '\n').trim() : '',
  };
  const errors: ContactErrors = {};
  if (!values.name) errors.name = 'Please enter your name.';
  else if (values.name.length > contactLimits.name) errors.name = 'Please keep your name under 150 characters.';
  else if (/[\r\n\u0000-\u001f\u007f]/.test(values.name)) errors.name = 'Please enter your name on one line.';
  if (!values.email) errors.email = 'Please enter your email address.';
  else if (!isEmailAddress(values.email)) errors.email = 'Please enter a valid email address.';
  if (!values.message) errors.message = 'Tell me a little about what you have in mind.';
  else if (values.message.length > contactLimits.message) errors.message = 'Please keep your message under 5,000 characters.';
  else if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(values.message)) errors.message = 'Please remove unsupported characters from your message.';
  return { values, errors };
}
