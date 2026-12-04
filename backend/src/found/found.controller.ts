import { Controller, Post, Body, Get, UseGuards, Req, UseInterceptors, UploadedFile, UploadedFiles, Param, Patch, Delete, Query, ParseIntPipe } from '@nestjs/common';
import { FoundService } from './found.service';
import { CreateFoundDto } from './dto/create-found.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { imageUploadOptions } from '../common/utils/upload.config';

@Controller('found')
export class FoundController {
  constructor(private foundService: FoundService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'image', maxCount: 1 },
        { name: 'images', maxCount: 4 },
      ],
      imageUploadOptions,
    ),
  )
  create(
    @Body() dto: CreateFoundDto,
    @UploadedFiles()
    files: { image?: Express.Multer.File[]; images?: Express.Multer.File[] },
    @Req() req,
  ) {
    const allFiles = [...(files?.image || []), ...(files?.images || [])];
    return this.foundService.create(dto, req.user, allFiles);
  }

  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('keyword') keyword?: string,
    @Query('location') location?: string,
    @Query('category') category?: string,
    @Query('status') status?: string,
    @Query('sort') sort?: 'newest' | 'oldest',
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radiusMeters') radiusMeters?: string,
  ) {
    return this.foundService.findAll({
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      keyword,
      location,
      category,
      status,
      sort,
      lat: lat ? Number(lat) : undefined,
      lng: lng ? Number(lng) : undefined,
      radiusMeters: radiusMeters ? Number(radiusMeters) : undefined,
    });
  }

  @Get('check-duplicate')
  checkDuplicate(@Query('title') title: string) {
    return this.foundService.checkDuplicate(title || '');
  }

  @Get('leaderboard')
  getLeaderboard() {
    return this.foundService.getLeaderboard();
  }

  // ✅ YE ROUTE ADD KIYA HAI: Profile page ke liye
  @Get('user/:userId')
  async findByUser(@Param('userId', ParseIntPipe) userId: number) {
    return this.foundService.findByUserId(userId);
  }

  @Get(':id/matches')
  findMatches(@Param('id', ParseIntPipe) id: number) {
    return this.foundService.findMatches(id);
  }

  @Get(':id/prediction')
  predictRecovery(@Param('id', ParseIntPipe) id: number) {
    return this.foundService.predictRecovery(id);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.foundService.findOne(id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  @UseInterceptors(FileInterceptor('image', imageUploadOptions))
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: Partial<CreateFoundDto>,
    @UploadedFile() file: Express.Multer.File,
    @Req() req,
  ) {
    return this.foundService.update(id, dto, req.user, file);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/status')
  updateStatus(@Param('id', ParseIntPipe) id: number, @Body('status') status: string) {
    return this.foundService.updateStatus(id, status);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/thank-you')
  addThankYou(@Param('id', ParseIntPipe) id: number, @Body('note') note: string) {
    return this.foundService.addThankYouNote(id, note);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req) {
    return this.foundService.remove(id, req.user);
  }
}