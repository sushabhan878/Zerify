import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RolesGuard } from './roles.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { BrandController } from '../../brand/brand.controller';
import { InfluencerController } from '../../influencer/influencer.controller';
import { CurrencyController } from '../../currency/currency.controller';
import { FileUploadController } from '../../file-upload/file-upload.controller';

describe('private profile authentication', () => {
  it.each([BrandController, InfluencerController])('guards every private method on %s while keeping discovery public', controller => {
    const prototype = controller.prototype;
    for (const name of Object.getOwnPropertyNames(prototype)) {
      if (['constructor', 'extractUserId', 'getDiscovery'].includes(name)) continue;
      const guards = Reflect.getMetadata(GUARDS_METADATA, prototype[name]) || [];
      expect(guards).toContain(JwtAuthGuard);
      expect(guards).toContain(RolesGuard);
    }
    expect(Reflect.getMetadata(GUARDS_METADATA, prototype.getDiscovery)).toBeUndefined();
  });
  it('rejects cross-role writes and permits the matching profile role', () => {
    const guard = new RolesGuard(new Reflector());
    const request: any = { user: { id: 'creator', role: 'INFLUENCER' } };
    const context: any = { getHandler: () => BrandController.prototype.updateCompanyInfo, getClass: () => BrandController,
      switchToHttp: () => ({ getRequest: () => request }) };
    expect(() => guard.canActivate(context)).toThrow('cannot access');
    request.user.role = 'BRAND';
    expect(guard.canActivate(context)).toBe(true);
  });
  it('guards currency preferences and upload signatures', () => {
    for (const method of ['getUserCurrency', 'updateUserCurrency']) {
      expect(Reflect.getMetadata(GUARDS_METADATA, CurrencyController.prototype[method])).toContain(JwtAuthGuard);
    }
    expect(Reflect.getMetadata(GUARDS_METADATA, FileUploadController)).toContain(JwtAuthGuard);
  });
});
