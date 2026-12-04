import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Not, Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity';
import { Claim, ClaimStatus } from '../claims/claim.entity';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';
import { AuditLog } from '../database/audit-log.entity';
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

    @InjectRepository(AuditLog)
    private auditRepo: Repository<AuditLog>,

    private dataSource: DataSource,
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
    await this.dataSource.query('REFRESH MATERIALIZED VIEW CONCURRENTLY mv_campus_analytics');
    const [mvRow] = await this.dataSource.query('SELECT * FROM mv_campus_analytics LIMIT 1');

    const totalLost = Number(mvRow?.total_lost || 0);
    const totalFound = Number(mvRow?.total_found || 0);
    const resolvedLost = Number(mvRow?.resolved_lost || 0);
    const resolvedFound = Number(mvRow?.resolved_found || 0);
    const totalItems = totalLost + totalFound;
    const totalResolved = resolvedLost + resolvedFound;
    const recoveryRate = totalItems > 0 ? Math.round((totalResolved / totalItems) * 100) : 0;

    // SQL Window Function: Top Campus Helpers Leaderboard
    const leaderboard = await this.dataSource.query(`
      WITH helper_counts AS (
        SELECT
          u.id,
          u.name,
          u.email,
          COUNT(f.id)::int AS found_count,
          COUNT(CASE WHEN f.status = 'resolved' THEN 1 END)::int AS resolved_count
        FROM users u
        INNER JOIN found_item f ON f."createdById" = u.id AND f."deletedAt" IS NULL
        GROUP BY u.id, u.name, u.email
      )
      SELECT
        id,
        name,
        email,
        found_count AS "foundCount",
        resolved_count AS "resolvedCount",
        DENSE_RANK() OVER (ORDER BY resolved_count DESC, found_count DESC)::int AS rank
      FROM helper_counts
      ORDER BY rank ASC, found_count DESC
      LIMIT 5
    `);

    // SQL Window Function: Monthly report trends with LAG() month-over-month delta
    const monthlyTrends = await this.dataSource.query(`
      WITH combined AS (
        SELECT date_trunc('month', "createdAt") AS month, status FROM lost_item WHERE "deletedAt" IS NULL
        UNION ALL
        SELECT date_trunc('month', "createdAt") AS month, status FROM found_item WHERE "deletedAt" IS NULL
      ),
      monthly AS (
        SELECT
          to_char(month, 'Mon YYYY') AS label,
          month,
          COUNT(*)::int AS total,
          COUNT(CASE WHEN status = 'resolved' THEN 1 END)::int AS resolved
        FROM combined
        GROUP BY month
      )
      SELECT
        label,
        total,
        resolved,
        (total - COALESCE(LAG(total) OVER (ORDER BY month), total))::int AS delta
      FROM monthly
      ORDER BY month DESC
      LIMIT 6
    `);

    const [lostItems, foundItems] = await Promise.all([
      this.lostRepo.find(),
      this.foundRepo.find(),
    ]);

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
      leaderboard,
      monthlyTrends,
    };
  }

  getAuditLogs() {
    return this.auditRepo.find({
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  async runKddEtl() {
    await this.dataSource.query('CALL run_kdd_etl()');
    const [olapByCategory, olapByLocation, totals] = await Promise.all([
      this.dataSource.query(`
        SELECT dc.category_name AS category,
               COUNT(*)::int AS total,
               COUNT(*) FILTER (WHERE f.is_resolved)::int AS resolved
        FROM dw_fact_reports f
        JOIN dw_dim_category dc ON dc.category_key = f.category_key
        GROUP BY dc.category_name
        ORDER BY total DESC
      `),
      this.dataSource.query(`
        SELECT dl.location_name AS location,
               COUNT(*)::int AS total,
               COUNT(*) FILTER (WHERE f.is_resolved)::int AS resolved
        FROM dw_fact_reports f
        JOIN dw_dim_location dl ON dl.location_key = f.location_key
        GROUP BY dl.location_name
        ORDER BY total DESC
        LIMIT 6
      `),
      this.dataSource.query(`SELECT COUNT(*)::int AS total_facts FROM dw_fact_reports`),
    ]);

    return {
      totalFacts: totals[0]?.total_facts ?? 0,
      olapByCategory,
      olapByLocation,
    };
  }

  async explainQueries(keyword: string) {
    const ftsPlan = await this.dataSource.query(
      `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
       SELECT id, title FROM lost_item
       WHERE "deletedAt" IS NULL
         AND search_vector @@ websearch_to_tsquery('english', $1)`,
      [keyword],
    );

    const partitionPlan = await this.dataSource.query(
      `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
       SELECT id, "tableName", action FROM activity_logs
       WHERE "createdAt" >= '2026-12-01 00:00:00+00'
         AND "createdAt" < '2027-01-01 00:00:00+00'`,
    );

    return {
      ftsPlan: ftsPlan[0]['QUERY PLAN'][0],
      partitionPlan: partitionPlan[0]['QUERY PLAN'][0],
    };
  }

  async archiveOldResolved(days: number) {
    await this.dataSource.query('CALL archive_resolved_items($1)', [Math.max(0, Number(days))]);
    const [archivedCount] = await this.dataSource.query(
      'SELECT COUNT(*)::int AS count FROM archived_items',
    );
    return { archivedCount: archivedCount?.count ?? 0 };
  }

  async getExternalViews() {
    const [publicLost, publicFound, adminClaims] = await Promise.all([
      this.dataSource.query('SELECT * FROM v_public_lost_items LIMIT 5'),
      this.dataSource.query('SELECT * FROM v_public_found_items LIMIT 5'),
      this.dataSource.query('SELECT * FROM v_admin_claim_overview LIMIT 5'),
    ]);
    return { publicLost, publicFound, adminClaims };
  }

  async createDeskIntake(
    adminId: number,
    body: { title: string; description: string; location: string; category?: string },
  ) {
    if (!body.title?.trim() || !body.description?.trim() || !body.location?.trim()) {
      throw new BadRequestException('Title, description, and location are required');
    }
    const item = this.foundRepo.create({
      title: body.title.trim(),
      description: body.description.trim(),
      location: body.location.trim(),
      category: body.category || 'Other',
      createdBy: { id: adminId } as any,
    });
    const saved = await this.foundRepo.save(item);
    const year = new Date().getFullYear();
    const deskTagCode = `SM-${year}-${String(saved.id).padStart(4, '0')}`;
    await this.foundRepo.update(saved.id, { deskTagCode });
    return { ...saved, deskTagCode };
  }

  async getTrash() {
    const [lost, found] = await Promise.all([
      this.lostRepo.find({
        withDeleted: true,
        where: { deletedAt: Not(IsNull()) },
        relations: ['createdBy'],
        order: { deletedAt: 'DESC' },
      }),
      this.foundRepo.find({
        withDeleted: true,
        where: { deletedAt: Not(IsNull()) },
        relations: ['createdBy'],
        order: { deletedAt: 'DESC' },
      }),
    ]);

    return [
      ...lost.map((i) => ({ ...i, type: 'lost' as const })),
      ...found.map((i) => ({ ...i, type: 'found' as const })),
    ].sort(
      (a, b) =>
        new Date(b.deletedAt!).getTime() - new Date(a.deletedAt!).getTime(),
    );
  }

  async restoreItem(type: 'lost' | 'found', id: number) {
    const repo = type === 'lost' ? this.lostRepo : this.foundRepo;
    const result = await repo.restore(id);
    if (!result.affected) throw new NotFoundException('Deleted item not found');
    return { message: `${type} item restored` };
  }

  async purgeItem(type: 'lost' | 'found', id: number) {
    const repo = type === 'lost' ? this.lostRepo : this.foundRepo;
    const item = await repo.findOne({ where: { id }, withDeleted: true });
    if (!item) throw new NotFoundException('Item not found');
    await deleteUploadedFile(item.imageUrl);
    await repo.delete(id);
    return { message: `${type} item permanently deleted` };
  }

  getAllClaims() {
    return this.claimRepo.find({
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * ACID Transaction with Pessimistic Write Lock (SELECT ... FOR UPDATE)
   * to prevent concurrent double-approval and auto-reject competing claims.
   */
  async approveClaim(id: number) {
    const result = await this.dataSource.transaction(async (manager) => {
      const claim = await manager
        .createQueryBuilder(Claim, 'claim')
        .setLock('pessimistic_write')
        .where('claim.id = :id', { id })
        .getOne();

      if (!claim) throw new NotFoundException('Claim not found');
      if (claim.status !== ClaimStatus.PENDING) {
        throw new BadRequestException(`Claim is already ${claim.status}`);
      }

      // Load user relation separately (FOR UPDATE cannot outer-join in Postgres)
      const fullClaim = await manager.findOne(Claim, {
        where: { id },
        relations: ['user'],
      });

      claim.status = ClaimStatus.APPROVED;
      const saved = await manager.save(Claim, claim);

      if (claim.itemType === 'lost') {
        await manager.update(LostItem, claim.itemId, { status: 'resolved' });
      } else {
        await manager.update(FoundItem, claim.itemId, { status: 'resolved' });
      }

      // Auto-reject competing pending claims on the same item
      const competing = await manager.find(Claim, {
        where: {
          itemType: claim.itemType,
          itemId: claim.itemId,
          status: ClaimStatus.PENDING,
        },
        relations: ['user'],
      });

      for (const other of competing) {
        if (other.id !== claim.id) {
          other.status = ClaimStatus.REJECTED;
          await manager.save(Claim, other);
          if (other.user?.id) {
            await this.notificationsService.createForUser({
              userId: other.user.id,
              type: 'claim_status',
              message: `Another claim on ${claim.itemType} item #${claim.itemId} was approved.`,
              itemType: claim.itemType,
              itemId: claim.itemId,
            });
          }
        }
      }

      return { saved, claimantId: fullClaim?.user?.id };
    });

    if (result.claimantId) {
      await this.notificationsService.createForUser({
        userId: result.claimantId,
        type: 'claim_status',
        message: `Your claim (#${result.saved.id}) was approved!`,
        itemType: result.saved.itemType,
        itemId: result.saved.itemId,
      });
    }

    return result.saved;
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
    await this.lostRepo.softDelete(id);
    return { message: 'Lost item moved to trash' };
  }

  async deleteFoundItem(id: number) {
    const item = await this.foundRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Found item not found');
    await this.foundRepo.softDelete(id);
    return { message: 'Found item moved to trash' };
  }
}
