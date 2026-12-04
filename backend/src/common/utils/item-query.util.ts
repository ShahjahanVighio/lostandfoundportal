import { ObjectLiteral, Repository } from 'typeorm';

export interface ItemFilterQuery {
  page?: number;
  limit?: number;
  keyword?: string;
  location?: string;
  category?: string;
  status?: string;
  sort?: 'newest' | 'oldest';
}

/**
 * Shared paginated and filtered query for LostItem and FoundItem repositories
 * using PostgreSQL Full-Text Search (tsvector + ts_rank) and Trigram similarity (pg_trgm).
 */
export async function queryPaginatedItems<T extends ObjectLiteral>(
  repo: Repository<T>,
  alias: string,
  query: ItemFilterQuery,
) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));

  const qb = repo.createQueryBuilder(alias);
  qb.leftJoinAndSelect(`${alias}.createdBy`, 'user');

  const kw = query.keyword?.trim();
  if (kw) {
    qb.andWhere(
      `(
        to_tsvector('english', coalesce(${alias}.title,'') || ' ' || coalesce(${alias}.description,'') || ' ' || coalesce(${alias}.location,''))
        @@ websearch_to_tsquery('english', :kw)
        OR similarity(${alias}.title, :kw) > 0.2
        OR ${alias}.title ILIKE :likeKw
        OR ${alias}.description ILIKE :likeKw
      )`,
      { kw, likeKw: `%${kw}%` },
    );
  }

  if (query.location?.trim()) {
    qb.andWhere(`${alias}.location ILIKE :location`, {
      location: `%${query.location.trim()}%`,
    });
  }

  if (query.category?.trim() && query.category !== 'All') {
    qb.andWhere(`${alias}.category = :category`, {
      category: query.category.trim(),
    });
  }

  if (query.status?.trim() && query.status !== 'all') {
    qb.andWhere(`${alias}.status = :status`, {
      status: query.status.trim(),
    });
  }

  qb.skip((page - 1) * limit).take(limit);

  if (query.sort === 'oldest') {
    qb.orderBy(`${alias}.createdAt`, 'ASC');
  } else if (kw) {
    qb.addSelect(
      `(ts_rank(to_tsvector('english', coalesce(${alias}.title,'') || ' ' || coalesce(${alias}.description,'')), websearch_to_tsquery('english', :kw)) + similarity(${alias}.title, :kw))`,
      'relevance_score',
    );
    qb.orderBy('relevance_score', 'DESC')
      .addOrderBy(`${alias}.isUrgent`, 'DESC')
      .addOrderBy(`${alias}.createdAt`, 'DESC');
  } else {
    qb.orderBy(`${alias}.isUrgent`, 'DESC').addOrderBy(`${alias}.createdAt`, 'DESC');
  }

  const [data, total] = await qb.getManyAndCount();
  return {
    data,
    total,
    page,
    lastPage: Math.ceil(total / limit),
  };
}

/**
 * Finds unresolved matching items in the opposite table using PostgreSQL
 * Full-Text Search + pg_trgm trigram similarity.
 */
export async function findFuzzyMatches<T extends ObjectLiteral>(
  targetRepo: Repository<T>,
  alias: string,
  sourceTitle: string,
  sourceDescription: string,
  activeStatus: 'lost' | 'found',
) {
  const searchQuery = `${sourceTitle} ${sourceDescription}`.trim();
  if (!searchQuery) return [];

  return targetRepo
    .createQueryBuilder(alias)
    .leftJoinAndSelect(`${alias}.createdBy`, 'user')
    .where(`${alias}.status = :activeStatus`, { activeStatus })
    .andWhere(
      `(
        to_tsvector('english', coalesce(${alias}.title,'') || ' ' || coalesce(${alias}.description,''))
        @@ plainto_tsquery('english', :searchQuery)
        OR similarity(${alias}.title, :sourceTitle) > 0.2
      )`,
      { searchQuery, sourceTitle },
    )
    .orderBy(
      `ts_rank(to_tsvector('english', coalesce(${alias}.title,'') || ' ' || coalesce(${alias}.description,'')), plainto_tsquery('english', :searchQuery)) + similarity(${alias}.title, :sourceTitle)`,
      'DESC',
    )
    .limit(5)
    .getMany();
}
