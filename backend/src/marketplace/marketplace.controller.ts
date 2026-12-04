import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { imageUploadOptions } from '../common/utils/upload.config';
import type { MarketplaceListingType, MarketplaceStatus } from './marketplace.entity';
import { MarketplaceService } from './marketplace.service';

@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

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
    @Body()
    body: {
      listingType?: MarketplaceListingType;
      title: string;
      description: string;
      price?: number | string;
      isNegotiable?: boolean | string;
      category: string;
      condition?: string;
      location?: string;
    },
    @UploadedFiles()
    files: { image?: Express.Multer.File[]; images?: Express.Multer.File[] },
    @Req() req,
  ) {
    const allFiles = [...(files?.image || []), ...(files?.images || [])];
    return this.marketplaceService.create(body, allFiles, req.user);
  }

  @Get()
  findAll(
    @Query('listingType') listingType?: string,
    @Query('category') category?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
  ) {
    return this.marketplaceService.findAll({
      listingType,
      category,
      status,
      search,
      minPrice,
      maxPrice,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get('my-listings')
  findMine(@Req() req) {
    return this.marketplaceService.findByUser(req.user.id);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.marketplaceService.findOne(id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body('status') status: MarketplaceStatus,
    @Req() req,
  ) {
    return this.marketplaceService.updateStatus(id, status, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req) {
    return this.marketplaceService.remove(id, req.user);
  }
}
