import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class DbBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(DbBootstrapService.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    await this.setupExtensionsAndIndexes();
    await this.setupConstraints();
    await this.setupAuditTriggers();
    await this.setupMaterializedViews();
    this.logger.log('Advanced PostgreSQL indexes, triggers, constraints, and views initialized.');
  }

  private async setupExtensionsAndIndexes() {
    const statements = [
      `CREATE EXTENSION IF NOT EXISTS pg_trgm;`,
      // Full-Text Search GIN indexes
      `CREATE INDEX IF NOT EXISTS idx_lost_fts ON lost_item USING GIN (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(location,'')));`,
      `CREATE INDEX IF NOT EXISTS idx_found_fts ON found_item USING GIN (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(location,'')));`,
      // Trigram fuzzy search GIN indexes
      `CREATE INDEX IF NOT EXISTS idx_lost_trgm_title ON lost_item USING GIN (title gin_trgm_ops);`,
      `CREATE INDEX IF NOT EXISTS idx_found_trgm_title ON found_item USING GIN (title gin_trgm_ops);`,
      // Partial indexes for active (non-deleted) items
      `CREATE INDEX IF NOT EXISTS idx_lost_active ON lost_item ("createdAt" DESC) WHERE "deletedAt" IS NULL;`,
      `CREATE INDEX IF NOT EXISTS idx_found_active ON found_item ("createdAt" DESC) WHERE "deletedAt" IS NULL;`,
      // Composite & partial unique indexes
      `CREATE INDEX IF NOT EXISTS idx_comments_item ON comments ("itemType", "itemId", "createdAt");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmarks_unique ON bookmarks ("userId", "itemType", "itemId");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_claims_unique_pending ON claims ("userId", "itemType", "itemId") WHERE status = 'pending';`,
      // JSONB GIN index on audit_logs
      `CREATE INDEX IF NOT EXISTS idx_audit_logs_newdata ON audit_logs USING GIN ("newData");`,
    ];

    for (const sql of statements) {
      await this.dataSource.query(sql);
    }
  }

  private async setupConstraints() {
    const constraints = [
      {
        name: 'chk_lost_status',
        sql: `ALTER TABLE lost_item ADD CONSTRAINT chk_lost_status CHECK (status IN ('lost', 'resolved'));`,
      },
      {
        name: 'chk_found_status',
        sql: `ALTER TABLE found_item ADD CONSTRAINT chk_found_status CHECK (status IN ('found', 'resolved'));`,
      },
      {
        name: 'chk_claims_item_type',
        sql: `ALTER TABLE claims ADD CONSTRAINT chk_claims_item_type CHECK ("itemType" IN ('lost', 'found'));`,
      },
      {
        name: 'chk_comments_item_type',
        sql: `ALTER TABLE comments ADD CONSTRAINT chk_comments_item_type CHECK ("itemType" IN ('lost', 'found'));`,
      },
      {
        name: 'chk_bookmarks_item_type',
        sql: `ALTER TABLE bookmarks ADD CONSTRAINT chk_bookmarks_item_type CHECK ("itemType" IN ('lost', 'found'));`,
      },
    ];

    for (const c of constraints) {
      await this.dataSource.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${c.name}') THEN
            ${c.sql}
          END IF;
        END $$;
      `);
    }
  }

  private async setupAuditTriggers() {
    await this.dataSource.query(`
      CREATE OR REPLACE FUNCTION log_table_audit() RETURNS TRIGGER AS $$
      DECLARE
        old_json jsonb;
        new_json jsonb;
        rec_id integer;
      BEGIN
        IF (TG_OP = 'DELETE') THEN
          old_json := to_jsonb(OLD) - 'password';
          rec_id := OLD.id;
          INSERT INTO audit_logs ("tableName", "recordId", "action", "oldData", "newData")
          VALUES (TG_TABLE_NAME, rec_id, TG_OP, old_json, NULL);
          RETURN OLD;
        ELSIF (TG_OP = 'UPDATE') THEN
          old_json := to_jsonb(OLD) - 'password';
          new_json := to_jsonb(NEW) - 'password';
          rec_id := NEW.id;
          INSERT INTO audit_logs ("tableName", "recordId", "action", "oldData", "newData")
          VALUES (TG_TABLE_NAME, rec_id, TG_OP, old_json, new_json);
          RETURN NEW;
        ELSIF (TG_OP = 'INSERT') THEN
          new_json := to_jsonb(NEW) - 'password';
          rec_id := NEW.id;
          INSERT INTO audit_logs ("tableName", "recordId", "action", "oldData", "newData")
          VALUES (TG_TABLE_NAME, rec_id, TG_OP, NULL, new_json);
          RETURN NEW;
        END IF;
        RETURN NULL;
      END;
      $$ LANGUAGE plpgsql;
    `);

    const auditedTables = ['lost_item', 'found_item', 'claims', 'users'];
    for (const table of auditedTables) {
      await this.dataSource.query(`
        DROP TRIGGER IF EXISTS trg_audit_${table} ON ${table};
        CREATE TRIGGER trg_audit_${table}
        AFTER INSERT OR UPDATE OR DELETE ON ${table}
        FOR EACH ROW EXECUTE FUNCTION log_table_audit();
      `);
    }
  }

  private async setupMaterializedViews() {
    await this.dataSource.query(`
      CREATE MATERIALIZED VIEW IF NOT EXISTS mv_campus_analytics AS
      SELECT
        1 AS id,
        (SELECT COUNT(*)::int FROM lost_item WHERE "deletedAt" IS NULL) AS total_lost,
        (SELECT COUNT(*)::int FROM found_item WHERE "deletedAt" IS NULL) AS total_found,
        (SELECT COUNT(*)::int FROM lost_item WHERE "deletedAt" IS NULL AND status = 'resolved') AS resolved_lost,
        (SELECT COUNT(*)::int FROM found_item WHERE "deletedAt" IS NULL AND status = 'resolved') AS resolved_found;
    `);
    await this.dataSource.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_campus_analytics_id ON mv_campus_analytics (id);
    `);
  }
}
