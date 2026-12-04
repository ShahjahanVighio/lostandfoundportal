import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { promises as fs } from 'fs';

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const imageUploadOptions = {
  storage: diskStorage({
    destination: './uploads',
    filename: (_req, file, callback) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = extname(file.originalname);
      callback(null, `${uniqueSuffix}${ext}`);
    },
  }),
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
