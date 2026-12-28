import {
  BadRequestException,
  Controller,
  HttpCode,
  Inject,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../auth/auth.guard';
import { RateLimit } from '../rate-limit/rate-limit';
import { RULES } from '../rate-limit/rules';
import {
  detectImageType,
  MAX_UPLOAD_BYTES,
  MEDIA_STORAGE,
  type MediaStorage,
} from './media.storage';

/** Multer (memory storage) ki file — humein sirf bytes chahiye */
type UploadedImage = { buffer: Buffer };

@Controller('media')
@UseGuards(AuthGuard)
export class MediaController {
  constructor(@Inject(MEDIA_STORAGE) private readonly storage: MediaStorage) {}

  /** Photo upload (multipart field "file") → `{ url: "/uploads/<uuid>.jpg" }` */
  @Post()
  @HttpCode(201)
  @RateLimit(RULES.upload)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  async upload(@UploadedFile() file: UploadedImage | undefined): Promise<{ url: string }> {
    if (!file) throw new BadRequestException('No photo received (the field name must be "file")');
    const ext = detectImageType(file.buffer);
    if (!ext) throw new BadRequestException('Only JPG, PNG or WEBP photos are allowed');
    return { url: await this.storage.save(file.buffer, ext) };
  }
}
