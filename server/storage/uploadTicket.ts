import crypto from 'node:crypto';

/** What a direct upload was started for. Signed, so the browser can carry it but not change it. */
export interface UploadTicket {
  key: string;
  projectId: string;
  userId: string;
  name: string;
  expiresAt: number;
}

const sign = (payload: string, secret: string) =>
  crypto.createHmac('sha256', secret).update(`aipos-upload-ticket:${payload}`).digest();

export function issueTicket(ticket: UploadTicket, secret: string): string {
  const payload = Buffer.from(JSON.stringify(ticket)).toString('base64url');
  return `${payload}.${sign(payload, secret).toString('base64url')}`;
}

/** The ticket, or null when it was altered or has expired. */
export function readTicket(value: string, secret: string): UploadTicket | null {
  const [payload = '', signature = ''] = value.split('.');
  const given = Buffer.from(signature, 'base64url');
  const expected = sign(payload, secret);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  const ticket = JSON.parse(Buffer.from(payload, 'base64url').toString()) as UploadTicket;
  return ticket.expiresAt > Date.now() ? ticket : null;
}
