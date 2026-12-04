import { Body, Controller, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PickupSlotsService } from './pickup-slots.service';

@UseGuards(JwtAuthGuard)
@Controller('pickup-slots')
export class PickupSlotsController {
  constructor(private readonly pickupSlotsService: PickupSlotsService) {}

  @Post()
  book(
    @Body() body: { claimId: number; deskName: string; startTime: string; endTime: string },
    @Req() req,
  ) {
    return this.pickupSlotsService.bookSlot(req.user.id, body);
  }

  @Get('my')
  findMine(@Req() req) {
    return this.pickupSlotsService.findMySlots(req.user.id);
  }

  @Get('claim/:claimId')
  findByClaim(@Param('claimId', ParseIntPipe) claimId: number) {
    return this.pickupSlotsService.findByClaim(claimId);
  }
}
