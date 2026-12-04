import { Controller, Post, Body, Get, UseGuards, Req, UseInterceptors, UploadedFile, UploadedFiles, Param, Patch, Delete, Query, ParseIntPipe } from '@nestjs/common';
import { LostService } from './lost.service';
import { CreateLostDto } from './dto/create-lost.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { imageUploadOptions } from '../common/utils/upload.config';

@Controller('lost')
export class LostController {
  constructor(private lostService: LostService) {}

  // 1. Create Lost Item with Single or Multi-Image Upload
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
    @Body() dto: CreateLostDto,
    @UploadedFiles()
    files: { image?: Express.Multer.File[]; images?: Express.Multer.File[] },
    @Req() req,
  ) {
    const allFiles = [...(files?.image || []), ...(files?.images || [])];
    return this.lostService.create(dto, req.user, allFiles);
  }

  // 2. Get All Items (Home Page)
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
    return this.lostService.findAll({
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

  // 2b. Check Potential Duplicate Reports (pg_trgm)
  @Get('check-duplicate')
  checkDuplicate(@Query('title') title: string) {
    return this.lostService.checkDuplicate(title || '');
  }

  // 3. Get User Specific Items (Profile Page ke liye zaroori)
  @Get('user/:userId')
  async findByUser(@Param('userId', ParseIntPipe) userId: number) {
    return this.lostService.findByUserId(userId);
  }

  // 4. Get Matching Found Items
  @Get(':id/matches')
  findMatches(@Param('id', ParseIntPipe) id: number) {
    return this.lostService.findMatches(id);
  }

  // 4b. In-DB Recovery Likelihood Classification
  @Get(':id/prediction')
  predictRecovery(@Param('id', ParseIntPipe) id: number) {
    return this.lostService.predictRecovery(id);
  }

  // 5. Get Single Item Details
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.lostService.findOne(id);
  }

  // 6. Edit Lost Item (Owner or Admin)
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  @UseInterceptors(FileInterceptor('image', imageUploadOptions))
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: Partial<CreateLostDto>,
    @UploadedFile() file: Express.Multer.File,
    @Req() req,
  ) {
    return this.lostService.update(id, dto, req.user, file);
  }

  // 7. Update Status (Recovered/Resolved)
  @UseGuards(JwtAuthGuard)
  @Patch(':id/status')
  updateStatus(@Param('id', ParseIntPipe) id: number, @Body('status') status: string) {
    return this.lostService.updateStatus(id, status);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/thank-you')
  addThankYou(@Param('id', ParseIntPipe) id: number, @Body('note') note: string) {
    return this.lostService.addThankYouNote(id, note);
  }

  // 8. Delete Lost Item (Owner or Admin)
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req) {
    return this.lostService.remove(id, req.user);
  }
}