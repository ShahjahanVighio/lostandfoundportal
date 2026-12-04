import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { promises as fs } from 'fs';

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_CHAT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'video/webm',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

function buildDiskStorage() {
  return diskStorage({
    destination: './uploads',
    filename: (_req, file, callback) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = extname(file.originalname) || '.bin';
      callback(null, `${uniqueSuffix}${ext}`);
    },
  });
}

export const imageUploadOptions = {
  storage: buildDiskStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (
    _req: any,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
      return callback(
        new BadRequestException('Only JPEG, PNG, and WebP images are allowed'),
        false,
      );
    }
    callback(null, true);
  },
};

export const chatAttachmentUploadOptions = {
  storage: buildDiskStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB for voice notes / files
  },
  fileFilter: (
    _req: any,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    const baseMime = file.mimetype.split(';')[0].trim().toLowerCase();
    if (!ALLOWED_CHAT_MIME_TYPES.includes(baseMime)) {
      return callback(
        new BadRequestException('Unsupported chat file type'),
        false,
      );
    }
    callback(null, true);
  },
};

/**
 * Safely deletes an uploaded file from ./uploads if it exists.
 */
export async function deleteUploadedFile(filename?: string | null) {
  if (!filename) return;
  const filePath = join(process.cwd(), 'uploads', filename);
  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore missing files
  }
}
