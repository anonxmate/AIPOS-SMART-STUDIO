import { crc32 } from 'node:zlib';
import { expect, it } from 'vitest';
import { zipFiles } from '../../src/lib/zip.ts';

it('writes a zip whose directory points at each file, with the right checksums', async () => {
  const files = [['001-Rain.mp4', 'first video'], ['002-Ọ̀sun.mp4', 'second']] as const;

  const zip = Buffer.from(await (await zipFiles(files.map(([name, text]) => ({ name, read: async () => new Blob([text]) })))).arrayBuffer());

  const end = zip.length - 22;
  expect(zip.readUInt32LE(end)).toBe(0x06054b50);
  expect(zip.readUInt16LE(end + 10)).toBe(files.length);
  let at = zip.readUInt32LE(end + 16);
  for (const [name, text] of files) {
    const nameLength = zip.readUInt16LE(at + 28);
    const local = zip.readUInt32LE(at + 42);
    const start = local + 30 + zip.readUInt16LE(local + 26);
    expect(zip.toString('utf8', at + 46, at + 46 + nameLength)).toBe(name);
    expect(zip.readUInt32LE(at + 16)).toBe(crc32(text));
    expect(zip.toString('utf8', start, start + zip.readUInt32LE(at + 24))).toBe(text);
    at += 46 + nameLength;
  }
  expect(at).toBe(end);
});
