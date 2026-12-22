const {
  detectFileType,
  sanitizeFilename,
  validateUpload,
} = require('../src/utils/fileValidation');

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
const ZIP = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(20)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('body')]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const GIF = Buffer.from('GIF89a-body');
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP')]);
const TEXT = Buffer.from('this is just a plain text file');

const file = (name, buffer) => ({ originalname: name, buffer, size: buffer.length });

describe('detectFileType', () => {
  test('detects a PDF', () => expect(detectFileType(PDF).ext).toBe('pdf'));
  test('detects a ZIP', () => expect(detectFileType(ZIP).ext).toBe('zip'));
  test('detects a PNG', () => expect(detectFileType(PNG).ext).toBe('png'));
  test('detects a JPEG', () => expect(detectFileType(JPG).ext).toBe('jpg'));
  test('detects a GIF', () => expect(detectFileType(GIF).ext).toBe('gif'));
  test('detects a WEBP', () => expect(detectFileType(WEBP).ext).toBe('webp'));
  test('returns null for plain text', () => expect(detectFileType(TEXT)).toBeNull());
  test('returns null for an empty buffer', () => expect(detectFileType(Buffer.alloc(0))).toBeNull());
});

describe('sanitizeFilename', () => {
  test('removes folder parts', () => expect(sanitizeFilename('../../etc/passwd')).toBe('passwd'));
  test('replaces dangerous characters', () => expect(sanitizeFilename('evil<script>.pdf')).toBe('evil_script_.pdf'));
  test('removes leading dots', () => expect(sanitizeFilename('.htaccess')).toBe('htaccess'));
  test('limits the length to 100 characters', () => {
    expect(sanitizeFilename('a'.repeat(300) + '.pdf').length).toBeLessThanOrEqual(100);
  });
  test('falls back to "file" for an empty name', () => expect(sanitizeFilename('')).toBe('file'));
});

describe('validateUpload', () => {
  test('accepts a real PDF', () => {
    const r = validateUpload(file('report.pdf', PDF));
    expect(r.error).toBeUndefined();
    expect(r.type.ext).toBe('pdf');
  });
  test('accepts the .jpeg extension for JPEG content', () => {
    expect(validateUpload(file('photo.jpeg', JPG)).error).toBeUndefined();
  });
  test('rejects a disallowed extension', () => {
    expect(validateUpload(file('notes.txt', TEXT)).error).toMatch(/Only PDF/);
  });
  test('rejects a text file renamed to .pdf', () => {
    expect(validateUpload(file('fake.pdf', TEXT)).error).toMatch(/not a valid/);
  });
  test('rejects ZIP content named .pdf', () => {
    expect(validateUpload(file('sneaky.pdf', ZIP)).error).toMatch(/does not match/);
  });
  test('rejects a missing file', () => {
    expect(validateUpload(undefined).error).toBeTruthy();
  });
  test('rejects files above 5 MB', () => {
    const big = { originalname: 'big.pdf', buffer: PDF, size: 6 * 1024 * 1024 };
    expect(validateUpload(big).error).toMatch(/too large/);
  });
  test('returns a sanitized name', () => {
    expect(validateUpload(file('my<report>.pdf', PDF)).safeName).toBe('my_report_.pdf');
  });
});