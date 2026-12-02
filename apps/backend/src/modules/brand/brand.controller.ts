import { Controller, Get, Put, Post, Delete, Body, Param, Req } from '@nestjs/common';
import { BrandService } from './brand.service';
import { profileSummary } from '../../common/cache/profile-summary';
import {
  UpdateBrandCompanyInfoDto,
  UpdateBrandCampaignGoalsDto,
  CreateBrandProductDto,
  UpdateBrandTargetInfluencersDto,
  UpdateBrandEscrowDto,
} from './dto/brand-profile.dto';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { UseGuards, SetMetadata } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@ApiTags('brand')
@SetMetadata('roles', ['BRAND'])
@Controller('brand')
export class BrandController {
  constructor(private readonly brandService: BrandService) {}

  private extractUserId(req: any): string {
    return req.user.id;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('profile')
  @ApiOperation({ summary: 'Get complete brand profile and products' })
  @ApiResponse({ status: 200, description: 'Brand profile details retrieved successfully.' })
  async getProfile(@Req() req: any) {
    const userId = this.extractUserId(req);
    return this.brandService.getProfile(userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('profile/summary')
  async getProfileSummary(@Req() req: any) {
    return profileSummary(await this.brandService.getProfile(this.extractUserId(req)));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('company-info')
  @ApiOperation({ summary: 'Update company info section' })
  async updateCompanyInfo(@Req() req: any, @Body() dto: UpdateBrandCompanyInfoDto) {
    const userId = this.extractUserId(req);
    return this.brandService.updateCompanyInfo(userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('campaign-goals')
  @ApiOperation({ summary: 'Update campaign goals section' })
  async updateCampaignGoals(@Req() req: any, @Body() dto: UpdateBrandCampaignGoalsDto) {
    const userId = this.extractUserId(req);
    return this.brandService.updateCampaignGoals(userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('products')
  @ApiOperation({ summary: 'Add a new product or service' })
  async addProduct(@Req() req: any, @Body() dto: CreateBrandProductDto) {
    const userId = this.extractUserId(req);
    return this.brandService.addProduct(userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Delete('products/:id')
  @ApiOperation({ summary: 'Delete a product or service by ID' })
  async deleteProduct(@Req() req: any, @Param('id') id: string) {
    const userId = this.extractUserId(req);
    return this.brandService.deleteProduct(userId, id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('target-influencers')
  @ApiOperation({ summary: 'Update target influencers requirements section' })
  async updateTargetInfluencers(@Req() req: any, @Body() dto: UpdateBrandTargetInfluencersDto) {
    const userId = this.extractUserId(req);
    return this.brandService.updateTargetInfluencers(userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('escrow-setup')
  @ApiOperation({ summary: 'Update payments and escrow setup section' })
  async updateEscrowSetup(@Req() req: any, @Body() dto: UpdateBrandEscrowDto) {
    const userId = this.extractUserId(req);
    return this.brandService.updateEscrowSetup(userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('onboarding/complete')
  @ApiOperation({ summary: 'Mark brand onboarding as completed' })
  async completeOnboarding(@Req() req: any) {
    const userId = this.extractUserId(req);
    return this.brandService.completeOnboarding(userId);
  }

  @Get('discovery')
  @ApiOperation({ summary: 'Get all companies/brands for discovery directory' })
  async getDiscovery() {
    return this.brandService.getDiscoveryBrands();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('saved-creators/:influencerId')
  @ApiOperation({ summary: 'Toggle save/bookmark influencer for brand' })
  async toggleSavedCreator(@Req() req: any, @Param('influencerId') influencerId: string) {
    const userId = this.extractUserId(req);
    return this.brandService.toggleSavedCreator(userId, influencerId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('saved-creators')
  @ApiOperation({ summary: 'Get all saved creator influencer IDs for brand' })
  async getSavedCreators(@Req() req: any) {
    const userId = this.extractUserId(req);
    return this.brandService.getSavedCreatorIds(userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('saved-creators/detailed')
  @ApiOperation({ summary: 'Get full profiles of all saved creators for brand' })
  async getSavedCreatorsDetailed(@Req() req: any) {
    const userId = this.extractUserId(req);
    return this.brandService.getSavedCreatorsDetailed(userId);
  }
}
