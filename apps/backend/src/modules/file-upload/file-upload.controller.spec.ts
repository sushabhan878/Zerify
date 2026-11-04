import { FileUploadController } from './file-upload.controller';

describe('bounded profile upload', () => {
  let upload: jest.Mock, controller: FileUploadController;
  beforeEach(() => { upload = jest.fn().mockResolvedValue({ url: 'https://example.com/file' }); controller = new FileUploadController({ uploadImageBuffer: upload } as any); });
  it('rejects SVG/HTML masquerading as an image', async () => {
    await expect(controller.uploadFile({ buffer: Buffer.from('<svg onload="alert(1)"></svg>'), mimetype: 'image/png' })).rejects.toThrow('JPEG');
    expect(upload).not.toHaveBeenCalled();
  });
  it('preserves the portfolio PDF upload flow and derives the MIME type from bytes', async () => {
    const file = { buffer: Buffer.from('%PDF-1.7\nDemo PDF'), mimetype: 'application/octet-stream' };
    await controller.uploadFile(file);
    expect(file.mimetype).toBe('application/pdf');
    expect(upload).toHaveBeenCalled();
  });
  it('rejects an oversized image before uploading', async () => {
    const buffer = Buffer.alloc(10 * 1024 * 1024 + 1); Buffer.from([255, 216, 255]).copy(buffer);
    await expect(controller.uploadFile({ buffer })).rejects.toThrow('10 MB');
    expect(upload).not.toHaveBeenCalled();
  });
});
