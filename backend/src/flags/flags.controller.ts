import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/role.enum';
import { FlagsService } from './flags.service';

@UseGuards(JwtAuthGuard)
@Controller('flags')
export class FlagsController {
  constructor(private readonly flagsService: FlagsService) {}

  @Post()
  create(
    @Body() body: { itemType: 'lost' | 'found'; itemId: number; reason: string },
    @Req() req,
  ) {
    return this.flagsService.create(req.user.id, body);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Get('admin')
  findAll() {
    return this.flagsService.findAllForAdmin();
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Patch('admin/:id/:status')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Param('status') status: 'reviewed' | 'dismissed',
  ) {
    return this.flagsService.updateStatus(id, status);
  }
}
