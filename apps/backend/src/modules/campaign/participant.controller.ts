import {
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ParticipantService } from './participant.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('campaign-participants')
@Controller()
export class ParticipantController {
  constructor(private readonly participantService: ParticipantService) {}

  @Get('brand/deals')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all active and past deals across all campaigns for the brand' })
  async listBrandDeals(@Req() req: any) {
    return this.participantService.listBrandDeals(req.user.id);
  }

  @Get('campaigns/deals')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all active and past deals across all campaigns for the brand' })
  async listCampaignsDeals(@Req() req: any) {
    return this.participantService.listBrandDeals(req.user.id);
  }

  @Get('campaigns/:campaignId/participants')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all confirmed participants for a campaign' })
  async listCampaignParticipants(@Req() req: any, @Param('campaignId') campaignId: string) {
    return this.participantService.listCampaignParticipants(campaignId, req.user.id);
  }

  @Get('participants/:participantId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get participant details with deliverables and payment status' })
  async getParticipantDetails(@Req() req: any, @Param('participantId') participantId: string) {
    return this.participantService.getParticipantDetails(participantId, req.user.id);
  }

  @Post('participants/:participantId/start')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark participant collaboration as ACTIVE' })
  async startWork(@Req() req: any, @Param('participantId') participantId: string) {
    return this.participantService.startParticipantWork(req.user.id, participantId);
  }

  @Post('participants/:participantId/complete')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Brand marks participant collaboration as COMPLETED' })
  async completeParticipant(@Req() req: any, @Param('participantId') participantId: string) {
    return this.participantService.completeParticipant(req.user.id, participantId);
  }

  @Get('participants/:participantId/settlement-quote')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Quote funding needed for a completed creator collaboration' })
  getSettlementQuote(@Req() req: any, @Param('participantId') participantId: string) {
    return this.participantService.getSettlementQuote(req.user.id, participantId);
  }

  @Post('participants/:participantId/settle')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Credit a completed creator collaboration from campaign funds' })
  settleParticipant(@Req() req: any, @Param('participantId') participantId: string) {
    return this.participantService.settleParticipant(req.user.id, participantId);
  }

  @Post('participants/:participantId/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Brand cancels participant collaboration' })
  async cancelParticipant(@Req() req: any, @Param('participantId') participantId: string) {
    return this.participantService.cancelParticipant(req.user.id, participantId);
  }
}
