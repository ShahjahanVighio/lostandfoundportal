import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Param,
  Query,
  Req,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/role.enum';
import { UserRole } from '../users/user.entity';

@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('analytics')
  getAnalytics() {
    return this.adminService.getAnalytics();
  }

  @Post('adbms/etl')
  runEtl() {
    return this.adminService.runKddEtl();
  }

  @Get('adbms/explain')
  explainQueries(@Query('keyword') keyword?: string) {
    return this.adminService.explainQueries(keyword || 'charger');
  }

  @Post('adbms/archive')
  archiveOld(@Body('days') days?: number) {
    return this.adminService.archiveOldResolved(days ?? 30);
  }

  @Get('adbms/views')
  getExternalViews() {
    return this.adminService.getExternalViews();
  }

  @Post('desk-intake')
  createDeskIntake(
    @Body() body: { title: string; description: string; location: string; category?: string },
    @Req() req,
  ) {
    return this.adminService.createDeskIntake(req.user.id, body);
  }

  @Get('audit-logs')
  getAuditLogs() {
    return this.adminService.getAuditLogs();
  }

  @Get('trash')
  getTrash() {
    return this.adminService.getTrash();
  }

  @Patch('trash/:type/:id/restore')
  restoreItem(
    @Param('type') type: 'lost' | 'found',
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.adminService.restoreItem(type, id);
  }

  @Delete('trash/:type/:id/purge')
  purgeItem(
    @Param('type') type: 'lost' | 'found',
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.adminService.purgeItem(type, id);
  }

  @Get('users')
  getAllUsers() {
    return this.adminService.getAllUsers();
  }

  @Patch('users/:id/role')
  updateUserRole(
    @Param('id', ParseIntPipe) id: number,
    @Body('role') role: UserRole,
    @Req() req,
  ) {
    return this.adminService.updateUserRole(id, role, req.user.id);
  }

  @Get('claims')
  getAllClaims() {
    return this.adminService.getAllClaims();
  }

  @Patch('claims/:id/approve')
  approveClaim(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.approveClaim(id);
  }

  @Patch('claims/:id/reject')
  rejectClaim(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.rejectClaim(id);
  }

  @Delete('lost/:id')
  deleteLostItem(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteLostItem(id);
  }

  @Delete('found/:id')
  deleteFoundItem(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteFoundItem(id);
  }
}
