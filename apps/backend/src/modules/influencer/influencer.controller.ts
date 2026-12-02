import { BadRequestException, Controller, Get, Put, Post, Body, Req } from '@nestjs/common';
import { InfluencerService } from './influencer.service';
import { profileSummary } from '../../common/cache/profile-summary';
import { NetworkService } from './network.service';
import { UpdateInfluencerProfileDto, UpdatePaymentDetailsDto } from './dto/update-profile.dto';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { UseGuards, SetMetadata } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@ApiTags('influencer')
@SetMetadata('roles', ['INFLUENCER'])
@Controller('influencer')
export class InfluencerController {
  constructor(
    private readonly influencerService: InfluencerService,
    private readonly networkService: NetworkService,
  ) {}

  private extractUserId(req: any): string {
    return req.user.id;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('profile')
  @ApiOperation({ summary: 'Get current influencer profile details' })
  @ApiResponse({ status: 200, description: 'Influencer profile retrieved successfully.' })
  async getProfile(@Req() req: any) {
    const userId = this.extractUserId(req);
    return this.influencerService.getProfile(userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('profile/summary')
  async getProfileSummary(@Req() req: any) {
    return profileSummary(await this.influencerService.getProfile(this.extractUserId(req)));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('profile')
  @ApiOperation({ summary: 'Update influencer basic info and profile details' })
  @ApiResponse({ status: 200, description: 'Influencer profile updated successfully.' })
  async updateProfile(@Req() req: any, @Body() dto: UpdateInfluencerProfileDto) {
    const userId = this.extractUserId(req);
    return this.influencerService.updateProfile(userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('creator-details')
  @ApiOperation({ summary: 'Update creator niche details, rates and languages' })
  async updateCreatorDetails(@Req() req: any, @Body() dto: UpdateInfluencerProfileDto) {
    const userId = this.extractUserId(req);
    return this.influencerService.updateProfile(userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('social-accounts')
  @ApiOperation({ summary: 'Update connected social accounts' })
  async updateSocialAccounts(@Req() req: any, @Body() body: Record<string, any> | any[]) {
    const userId = this.extractUserId(req);
    const accounts = Array.isArray(body) ? body : body?.accounts;
    if (!Array.isArray(accounts)) {
      throw new BadRequestException('accounts must be an array');
    }
    return this.influencerService.updateSocialAccounts(userId, accounts);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('portfolio')
  @ApiOperation({ summary: 'Update portfolio deliverables' })
  async updatePortfolio(@Req() req: any, @Body() body: Record<string, any> | any[]) {
    const userId = this.extractUserId(req);
    const items = Array.isArray(body) ? body : body?.items;
    if (!Array.isArray(items)) {
      throw new BadRequestException('items must be an array');
    }
    return this.influencerService.updatePortfolio(userId, items);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('payment-details')
  @ApiOperation({ summary: 'Update payout bank and tax details' })
  async updatePaymentDetails(@Req() req: any, @Body() dto: UpdatePaymentDetailsDto) {
    const userId = this.extractUserId(req);
    return this.influencerService.updatePaymentDetails(userId, dto);
  }

  @Get('discovery')
  @ApiOperation({ summary: 'Get all influencers for discovery directory' })
  @ApiResponse({ status: 200, description: 'Influencer directory retrieved successfully.' })
  async getDiscovery() {
    return this.influencerService.getDiscoveryInfluencers();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('my-network')
  @ApiOperation({ summary: 'Get all brand partners in influencer network' })
  @ApiResponse({ status: 200, description: 'Influencer brand partner network retrieved successfully.' })
  async getMyNetwork(@Req() req: any) {
    const userId = this.extractUserId(req);
    return this.networkService.getMyNetwork(userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Put('my-network/:id/tag')
  @ApiOperation({ summary: 'Update relationship tag for brand partner' })
  async updateNetworkTag(@Req() req: any, @Body('tag') tag: string) {
    const userId = this.extractUserId(req);
    const partnerId = req.params.id;
    return this.networkService.updateRelationshipTag(userId, partnerId, tag);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('analytics/overview')
  @ApiOperation({ summary: 'Get compiled live database analytics for influencer dashboard' })
  @ApiResponse({ status: 200, description: 'Influencer statistics and analytics retrieved successfully.' })
  async getAnalyticsOverview(@Req() req: any) {
    const userId = this.extractUserId(req);
    return this.influencerService.getInfluencerAnalytics(userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('analytics/recalculate')
  @ApiOperation({ summary: 'Recalculate and persist combined social metrics into influencer profile table' })
  @ApiResponse({ status: 200, description: 'Influencer metrics recalculated and persisted successfully.' })
  async recalculateAnalytics(@Req() req: any) {
    const userId = this.extractUserId(req);
    return this.influencerService.recalculateAggregatedMetrics(userId);
  }
}


