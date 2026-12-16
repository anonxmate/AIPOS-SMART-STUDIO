import crypto from 'node:crypto';
import fs from 'node:fs';
import { PassThrough, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const IV_BYTES = 12;
const TAG_BYTES = 16;
export const MIN_PASSPHRASE_LENGTH = 16;

export function deriveKey(passphrase: string, salt: Buffer): Buffer {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`The backup passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`);
  }
  return crypto.scryptSync(passphrase, salt, 32, { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 });
}

/**
 * Writes `source` to a new file with AES-256-GCM: IV, ciphertext, tag. `label` says what the file is
 * and is checked on reading, so one encrypted part cannot be passed off as another.
 */
export async function encryptToFile(source: Readable, target: string, key: Buffer, label: string): Promise<void> {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(label));
  const file = await fs.promises.open(target, 'wx', 0o600);
  try {
    await file.write(iv);
    await pipeline(source, cipher, async (encrypted: AsyncIterable<Buffer>) => {
      for await (const chunk of encrypted) await file.writeFile(chunk);
    });
    await file.writeFile(cipher.getAuthTag());
    await file.sync();
  } finally {
    await file.close();
  }
}

/** The decrypted content. The stream fails at its end if anything was changed, so use nothing before that. */
export async function decryptFile(source: string, key: Buffer, label: string): Promise<Readable> {
  const file = await fs.promises.open(source, 'r');
  let iv: Buffer;
  let tag: Buffer;
  let end: number;
  try {
    end = (await file.stat()).size - TAG_BYTES;
    if (end <= IV_BYTES) throw new Error('A backup file is cut short.');
    iv = (await file.read(Buffer.alloc(IV_BYTES), 0, IV_BYTES, 0)).buffer;
    tag = (await file.read(Buffer.alloc(TAG_BYTES), 0, TAG_BYTES, end)).buffer;
  } finally {
    await file.close();
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(label));
  decipher.setAuthTag(tag);
  const output = new PassThrough();
  const encrypted = fs.createReadStream(source, { start: IV_BYTES, end: end - 1 });
  pipeline(encrypted, decipher, output).catch((err: Error) => output.destroy(err));
  return output;
}
