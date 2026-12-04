import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity';
import { Claim, ClaimStatus } from '../claims/claim.entity'; // adjust path if needed
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';
import { deleteUploadedFile } from '../common/utils/upload.config';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,

    @InjectRepository(Claim)
    private claimRepo: Repository<Claim>,

    @InjectRepository(LostItem)
    private lostRepo: Repository<LostItem>,

    @InjectRepository(FoundItem)
    private foundRepo: Repository<FoundItem>,

    private notificationsService: NotificationsService,
  ) {}

  getAllUsers() {
    return this.userRepo.find({ order: { createdAt: 'DESC' } });
  }

  async updateUserRole(id: number, role: UserRole, currentAdminId: number) {
    if (!Object.values(UserRole).includes(role)) {
      throw new BadRequestException('Invalid role');
    }
    if (id === currentAdminId && role !== UserRole.ADMIN) {
      throw new BadRequestException('You cannot demote your own admin account');
    }
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    user.role = role;
    return this.userRepo.save(user);
  }

  async getAnalytics() {
    const [lostItems, foundItems] = await Promise.all([
      this.lostRepo.find(),
      this.foundRepo.find(),
    ]);

    const totalLost = lostItems.length;
    const totalFound = foundItems.length;
    const resolvedLost = lostItems.filter((i) => i.status === 'resolved').length;
    const resolvedFound = foundItems.filter((i) => i.status === 'resolved').length;
    const totalItems = totalLost + totalFound;
    const totalResolved = resolvedLost + resolvedFound;
    const recoveryRate = totalItems > 0 ? Math.round((totalResolved / totalItems) * 100) : 0;

    const locationCounts: Record<string, number> = {};
    const categoryCounts: Record<string, number> = {};
    for (const item of [...lostItems, ...foundItems]) {
      const loc = (item.location || 'Unknown').trim();
      locationCounts[loc] = (locationCounts[loc] || 0) + 1;
      const cat = (item.category || 'Other').trim();
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }

    const topLocations = Object.entries(locationCounts)
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const categoryBreakdown = Object.entries(categoryCounts)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    return {
      totalLost,
      totalFound,
      resolvedLost,
      resolvedFound,
      totalResolved,
      recoveryRate,
      topLocations,
      categoryBreakdown,
    };
  }

  getAllClaims() {
    return this.claimRepo.find({
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
  }

  async approveClaim(id: number) {
    const claim = await this.claimRepo.findOne({ where: { id }, relations: ['user'] });
    if (!claim) throw new NotFoundException('Claim not found');

    claim.status = ClaimStatus.APPROVED;
    const saved = await this.claimRepo.save(claim);

    // Mark the claimed item as resolved
    if (claim.itemType === 'lost') {
      await this.lostRepo.update(claim.itemId, { status: 'resolved' });
    } else {
      await this.foundRepo.update(claim.itemId, { status: 'resolved' });
    }

    if (claim.user?.id) {
      await this.notificationsService.createForUser({
        userId: claim.user.id,
        type: 'claim_status',
        message: `Your claim (#${claim.id}) was approved!`,
        itemType: claim.itemType,
        itemId: claim.itemId,
      });
    }

    return saved;
  }

  async rejectClaim(id: number) {
    const claim = await this.claimRepo.findOne({ where: { id }, relations: ['user'] });
    if (!claim) throw new NotFoundException('Claim not found');

    claim.status = ClaimStatus.REJECTED;
    const saved = await this.claimRepo.save(claim);

    if (claim.user?.id) {
      await this.notificationsService.createForUser({
        userId: claim.user.id,
        type: 'claim_status',
        message: `Your claim (#${claim.id}) was rejected.`,
        itemType: claim.itemType,
        itemId: claim.itemId,
      });
    }

    return saved;
  }

  async deleteLostItem(id: number) {
    const item = await this.lostRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Lost item not found');
    await deleteUploadedFile(item.imageUrl);
    await this.lostRepo.delete(id);
    return { message: 'Lost item deleted' };
  }

  async deleteFoundItem(id: number) {
    const item = await this.foundRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Found item not found');
    await deleteUploadedFile(item.imageUrl);
    await this.foundRepo.delete(id);
    return { message: 'Found item deleted' };
  }
}
