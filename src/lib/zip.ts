/**
 * Puts files into one zip, uncompressed (video does not get smaller). One file, because browsers
 * silently drop separate downloads after about ten.
 * shortcut: plain zip, so 4 GB in all; use ZIP64 if episodes ever come near that.
 */
const MAX_BYTES = 0xffffffff;
const UTF8_NAMES = 0x0800;
const DOS_DATE = 0x21; // 1 January 1980, the earliest a zip can say: no real date is known

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let bit = 0; bit < 8; bit += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Little-endian numbers, each given as [value, bytes]. */
function record(...fields: [value: number, size: 2 | 4][]): Uint8Array<ArrayBuffer> {
  const view = new DataView(new ArrayBuffer(fields.reduce((sum, [, size]) => sum + size, 0)));
  let at = 0;
  for (const [value, size] of fields) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
}

/** Reads the files one after another, so only one is held in full at a time. */
export async function zipFiles(files: readonly { name: string; read: () => Promise<Blob> }[]): Promise<Blob> {
  const body: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;
  for (const file of files) {
    const content = await file.read();
    const name = new TextEncoder().encode(file.name);
    const crc = crc32(new Uint8Array(await content.arrayBuffer()));
    const shared: [number, 2 | 4][] = [
      [20, 2], [UTF8_NAMES, 2], [0, 2], [0, 2], [DOS_DATE, 2], [crc, 4], [content.size, 4], [content.size, 4], [name.length, 2], [0, 2],
    ];
    const local = record([0x04034b50, 4], ...shared);
    const entry = record([0x02014b50, 4], [20, 2], ...shared, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]);
    body.push(local, name, content);
    directory.push(entry, name);
    offset += local.length + name.length + content.size;
    directorySize += entry.length + name.length;
    if (offset + directorySize > MAX_BYTES) throw new Error('These videos are over 4 GB together. Download them one by one from their shots.');
  }
  const end = record([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [directorySize, 4], [offset, 4], [0, 2]);
  return new Blob([...body, ...directory, end], { type: 'application/zip' });
}
