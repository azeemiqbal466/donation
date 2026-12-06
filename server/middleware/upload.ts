import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';

export const UPLOAD_BASE_DIR = path.resolve(process.cwd(), 'uploads');

if (!fs.existsSync(UPLOAD_BASE_DIR)) {
  fs.mkdirSync(UPLOAD_BASE_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['application/pdf', '.pdf'],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_BASE_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_TYPES.get(file.mimetype);
    if (!ext) {
      cb(new Error('Unsupported file type. Only JPG, PNG, and PDF files are allowed.'), '');
      return;
    }
    const randomName = `${Date.now()}-${crypto.randomBytes(16).toString('hex')}${ext}`;
    cb(null, randomName);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max per file
    files: 6,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Invalid file format. Only JPG, PNG, and PDF files up to 5 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

export function resolveSafeUploadPath(storedFilename: string): string | null {
  const safeBase = path.basename(storedFilename);
  if (!safeBase || safeBase !== storedFilename) return null;
  const resolved = path.resolve(UPLOAD_BASE_DIR, safeBase);
  if (!resolved.startsWith(UPLOAD_BASE_DIR + path.sep)) {
    return null;
  }
  return resolved;
}
