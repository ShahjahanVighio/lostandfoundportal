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
 * Shared paginated and filtered query for LostItem and FoundItem repositories.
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

  if (query.keyword?.trim()) {
    qb.andWhere(
      `(${alias}.title ILIKE :keyword OR ${alias}.description ILIKE :keyword)`,
      { keyword: `%${query.keyword.trim()}%` },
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
