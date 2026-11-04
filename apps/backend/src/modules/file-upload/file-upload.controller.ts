import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { FileUploadService } from './file-upload.service';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { detectMediaType } from '../campaign/deliverable-rules';

@ApiTags('file-upload')
@Controller('file-upload')
@UseGuards(JwtAuthGuard)
export class FileUploadController {
  constructor(private readonly fileUploadService: FileUploadService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload image file to Cloudinary' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }))
  async uploadFile(@UploadedFile() file: any) {
    if (!file) {
      throw new BadRequestException('No image file provided for upload');
    }
    const isPdf = file.buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    const type = isPdf ? 'application/pdf' : detectMediaType(file.buffer);
    if (!type || !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(type)) {
      throw new BadRequestException('Upload a JPEG, PNG, WebP image, or PDF document');
    }
    const maxBytes = (isPdf ? 20 : 10) * 1024 * 1024;
    if (file.buffer.length > maxBytes) throw new BadRequestException(`File exceeds the ${isPdf ? 20 : 10} MB limit`);
    file.mimetype = type;
    return this.fileUploadService.uploadImageBuffer(file, 'zerify_avatars');
  }

  @Post('signature')
  @ApiOperation({ summary: 'Get Cloudinary signed upload signature' })
  async getSignature() {
    return this.fileUploadService.generateUploadSignature('zerify_assets');
  }
}
