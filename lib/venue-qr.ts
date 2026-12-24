function multiply(a: number, b: number): number {
  let result = 0;
  for (let bit = 7; bit >= 0; bit--) {
    result = (result << 1) ^ ((result >>> 7) * 0x11d);
    result ^= ((b >>> bit) & 1) * a;
  }
  return result;
}

function reedSolomon(data: number[], eccCodewords: number): number[] {
  let generator = [1];
  let root = 1;
  for (let i = 0; i < eccCodewords; i++) {
    const next = new Array<number>(generator.length + 1).fill(0);
    for (let j = 0; j < generator.length; j++) {
      next[j] ^= generator[j];
      next[j + 1] ^= multiply(generator[j], root);
    }
    generator = next;
    root = multiply(root, 2);
  }

  const remainder = [...data, ...new Array<number>(eccCodewords).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = remainder[i];
    if (!factor) continue;
    for (let j = 0; j < generator.length; j++) remainder[i + j] ^= multiply(generator[j], factor);
  }
  return remainder.slice(data.length);
}

function bitsToCodewords(value: string, dataCodewords: number, eccCodewords: number): number[] {
  const bytes = Array.from(new TextEncoder().encode(value));
  if (bytes.length > dataCodewords - 2) throw new Error('QR payload exceeds supported capacity.');
  const bits: number[] = [];
  const append = (number: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((number >>> i) & 1);
  };

  append(0b0100, 4); // Byte mode
  append(bytes.length, 8);
  for (const byte of bytes) append(byte, 8);
  const capacity = dataCodewords * 8;
  for (let i = 0; i < 4 && bits.length < capacity; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);

  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((value, bit) => (value << 1) | bit, 0));
  }
  for (let pad = 0; data.length < dataCodewords; pad++) data.push(pad % 2 ? 0x11 : 0xec);
  return [...data, ...reedSolomon(data, eccCodewords)];
}

function formatBits(): number {
  const data = 0b01000; // Error correction L, mask pattern 0
  let remainder = data << 10;
  for (let bit = 14; bit >= 10; bit--) {
    if ((remainder >>> bit) & 1) remainder ^= 0x537 << (bit - 10);
  }
  return ((data << 10) | remainder) ^ 0x5412;
}

function makeMatrix(value: string): boolean[][] {
  const byteLength = new TextEncoder().encode(value).length;
  const version = byteLength <= 53 ? 3 : 4;
  const size = version * 4 + 17;
  const dataCodewords = version === 3 ? 55 : 80;
  const eccCodewords = version === 3 ? 15 : 20;
  const matrix: (boolean | null)[][] = Array.from({ length: size }, () => new Array<boolean | null>(size).fill(null));
  const functionModule = (row: number, col: number, dark: boolean) => { matrix[row][col] = dark; };

  const finder = (top: number, left: number) => {
    for (let dy = -1; dy <= 7; dy++) for (let dx = -1; dx <= 7; dx++) {
      const row = top + dy, col = left + dx;
      if (row < 0 || row >= size || col < 0 || col >= size) continue;
      const distance = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      functionModule(row, col, dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 && (distance === 3 || distance <= 1));
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    functionModule(6, i, i % 2 === 0);
    functionModule(i, 6, i % 2 === 0);
  }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const distance = Math.max(Math.abs(dx), Math.abs(dy));
    functionModule(size - 7 + dy, size - 7 + dx, distance === 2 || distance === 0);
  }

  // Reserve both copies of the format information before placing data bits.
  for (let i = 0; i <= 5; i++) functionModule(i, 8, false);
  functionModule(7, 8, false);
  functionModule(8, 8, false);
  functionModule(8, 7, false);
  for (let i = 9; i < 15; i++) functionModule(8, 14 - i, false);
  for (let i = 0; i < 8; i++) functionModule(8, size - 1 - i, false);
  for (let i = 8; i < 15; i++) functionModule(size - 15 + i, 8, false);
  functionModule(size - 8, 8, true);

  const codewords = bitsToCodewords(value, dataCodewords, eccCodewords);
  let bitIndex = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right--;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let offset = 0; offset < 2; offset++) {
        const col = right - offset;
        if (matrix[row][col] !== null) continue;
        const byte = codewords[bitIndex >>> 3] || 0;
        let dark = bitIndex < codewords.length * 8 && ((byte >>> (7 - (bitIndex & 7))) & 1) !== 0;
        if ((row + col) % 2 === 0) dark = !dark;
        matrix[row][col] = dark;
        bitIndex++;
      }
    }
    upward = !upward;
  }

  const format = formatBits();
  const formatBit = (i: number) => ((format >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) functionModule(i, 8, formatBit(i));
  functionModule(7, 8, formatBit(6));
  functionModule(8, 8, formatBit(7));
  functionModule(8, 7, formatBit(8));
  for (let i = 9; i < 15; i++) functionModule(8, 14 - i, formatBit(i));
  for (let i = 0; i < 8; i++) functionModule(8, size - 1 - i, formatBit(i));
  for (let i = 8; i < 15; i++) functionModule(size - 15 + i, 8, formatBit(i));
  functionModule(size - 8, 8, true);

  return matrix.map(row => row.map(Boolean));
}

export function venueCheckInQrDataUrl(code: string): string {
  if (!/^[A-Z0-9]{12}$/.test(code)) throw new Error('Invalid venue code.');
  const payload = `https://sboba.com/ambient?code=${code}`;
  return qrDataUrl(payload);
}

const trustedQrOrigins = new Set(['https://sboba.com', 'https://fomodeal.com', 'https://mosta.me']);

export function qrDataUrl(payload: string): string {
  let url: URL;
  try { url = new URL(payload); } catch { throw new Error('Invalid QR link.'); }
  if (!trustedQrOrigins.has(url.origin) || url.username || url.password || url.hash) throw new Error('Invalid QR link.');
  const matrix = makeMatrix(payload);
  const quietZone = 4;
  const size = matrix.length + quietZone * 2;
  const path = matrix.flatMap((row, y) => row.flatMap((dark, x) => dark ? [`M${x + quietZone} ${y + quietZone}h1v1h-1z`] : [])).join('');
  const title = payload.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="296" height="296" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><title>${title}</title><rect width="100%" height="100%" fill="#fff"/><path fill="#0a0a0a" d="${path}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
