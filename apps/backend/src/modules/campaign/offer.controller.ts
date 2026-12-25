import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { OfferService } from './offer.service';
import { AcceptOfferDto, CreateOfferDto } from './dto/create-offer.dto';
import { InviteCreatorDto } from './dto/invite-creator.dto';
import { CounterOfferDto } from './dto/counter-offer.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('campaign-offers')
@Controller()
export class OfferController {
  constructor(private readonly offerService: OfferService) {}

  @Post('applications/:applicationId/offers')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Brand sends an offer to a shortlisted applicant' })
  async sendOffer(
    @Req() req: any,
    @Param('applicationId') applicationId: string,
    @Body() dto: CreateOfferDto,
  ) {
    return this.offerService.sendOffer(req.user.id, applicationId, dto);
  }

  @Get('offers/:offerId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get offer terms and status' })
  async getOfferDetails(@Req() req: any, @Param('offerId') offerId: string) {
    return this.offerService.getOfferDetails(offerId, req.user.id);
  }

  @Post('offers/:offerId/accept')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Influencer accepts offer and joins campaign' })
  async acceptOffer(@Req() req: any, @Param('offerId') offerId: string, @Body() dto: AcceptOfferDto) {
    return this.offerService.acceptOffer(req.user.id, offerId, dto?.expectedUpdatedAt);
  }

  @Post('offers/:offerId/decline')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Influencer declines offer' })
  async declineOffer(@Req() req: any, @Param('offerId') offerId: string) {
    return this.offerService.declineOffer(req.user.id, offerId);
  }

  @Post('offers/:offerId/counter')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit a counter offer' })
  async counterOffer(
    @Req() req: any,
    @Param('offerId') offerId: string,
    @Body() dto: CounterOfferDto,
  ) {
    return this.offerService.counterOffer(req.user.id, offerId, dto);
  }

  @Post('offers/:offerId/cancel-counter')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Influencer cancels their counter offer' })
  async cancelCounterOffer(@Req() req: any, @Param('offerId') offerId: string) {
    return this.offerService.cancelCounterOffer(req.user.id, offerId);
  }

  @Post('offers/:offerId/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Brand cancels sent offer before response' })
  async cancelOffer(@Req() req: any, @Param('offerId') offerId: string) {
    return this.offerService.cancelOffer(req.user.id, offerId);
  }

  @Get('campaigns/:campaignId/offers')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all offers sent for a campaign' })
  async listCampaignOffers(@Req() req: any, @Param('campaignId') campaignId: string) {
    return this.offerService.listOffersForCampaign(campaignId, req.user.id);
  }

  @Post('campaigns/:campaignId/invite')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Brand directly invites a creator to a campaign' })
  async inviteCreator(
    @Req() req: any,
    @Param('campaignId') campaignId: string,
    @Body() dto: InviteCreatorDto,
  ) {
    return this.offerService.inviteCreator(req.user.id, campaignId, dto);
  }

  @Get('creators/:creatorId/invited-campaign-ids')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get campaign IDs where creator is already invited' })
  async getInvitedCampaignIds(
    @Req() req: any,
    @Param('creatorId') creatorId: string,
  ) {
    return this.offerService.getInvitedCampaignIdsForBrand(req.user.id, creatorId);
  }
}
