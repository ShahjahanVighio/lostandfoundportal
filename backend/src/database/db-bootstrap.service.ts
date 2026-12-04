import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';

@Injectable()
export class DbBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(DbBootstrapService.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    await this.setupExtensionsAndIndexes();
    await this.setupGeneratedColumnsAndExclude();
    await this.setupConstraints();
    await this.setupPartitionedActivityLogs();
    await this.setupAuditTriggers();
    await this.setupViewsAndRoles();
    await this.setupMaterializedViews();
    await this.setupDataWarehouseAndProcedures();
    await this.seedDefaultAdmin();
    this.logger.log(
      'All ADBMS PostgreSQL extensions, generated columns, EXCLUDE constraints, partitions, views, triggers, Star Schema ETL, and procedures initialized.',
    );
  }

  private async setupExtensionsAndIndexes() {
    const statements = [
      `CREATE EXTENSION IF NOT EXISTS pg_trgm;`,
      `CREATE EXTENSION IF NOT EXISTS btree_gist;`,
      `CREATE EXTENSION IF NOT EXISTS cube;`,
      `CREATE EXTENSION IF NOT EXISTS earthdistance;`,
      // Full-Text Search GIN indexes
      `CREATE INDEX IF NOT EXISTS idx_lost_fts ON lost_item USING GIN (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(location,'')));`,
      `CREATE INDEX IF NOT EXISTS idx_found_fts ON found_item USING GIN (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(location,'')));`,
      // Trigram fuzzy search GIN indexes
      `CREATE INDEX IF NOT EXISTS idx_lost_trgm_title ON lost_item USING GIN (title gin_trgm_ops);`,
      `CREATE INDEX IF NOT EXISTS idx_found_trgm_title ON found_item USING GIN (title gin_trgm_ops);`,
      // Spatial GiST indexes via earthdistance
      `CREATE INDEX IF NOT EXISTS idx_lost_geo ON lost_item USING GIST (ll_to_earth(lat, lng)) WHERE lat IS NOT NULL AND lng IS NOT NULL;`,
      `CREATE INDEX IF NOT EXISTS idx_found_geo ON found_item USING GIST (ll_to_earth(lat, lng)) WHERE lat IS NOT NULL AND lng IS NOT NULL;`,
      // Partial indexes for active (non-deleted) items
      `CREATE INDEX IF NOT EXISTS idx_lost_active ON lost_item ("createdAt" DESC) WHERE "deletedAt" IS NULL;`,
      `CREATE INDEX IF NOT EXISTS idx_found_active ON found_item ("createdAt" DESC) WHERE "deletedAt" IS NULL;`,
      // Composite & partial unique indexes
      `CREATE INDEX IF NOT EXISTS idx_comments_item ON comments ("itemType", "itemId", "createdAt");`,
      `CREATE INDEX IF NOT EXISTS idx_direct_messages_conv ON direct_messages ("conversationId", "createdAt");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_conversations_unique_pair ON conversations (LEAST("user1Id", "user2Id"), GREATEST("user1Id", "user2Id"));`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmarks_unique ON bookmarks ("userId", "itemType", "itemId");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_flags_unique ON flags ("userId", "itemType", "itemId");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_claims_unique_pending ON claims ("userId", "itemType", "itemId") WHERE status = 'pending';`,
      // JSONB GIN index on audit_logs
      `CREATE INDEX IF NOT EXISTS idx_audit_logs_newdata ON audit_logs USING GIN ("newData");`,
    ];

    for (const sql of statements) {
      await this.dataSource.query(sql);
    }
  }

  private async setupGeneratedColumnsAndExclude() {
    // GIN indexes on TypeORM-managed GENERATED ALWAYS AS ... STORED tsvector columns
    for (const table of ['lost_item', 'found_item']) {
      await this.dataSource.query(
        `CREATE INDEX IF NOT EXISTS idx_${table}_search_vector ON ${table} USING GIN (search_vector);`,
      );
    }

    // EXCLUDE USING gist on TypeORM-managed GENERATED slot_range column
    await this.dataSource.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'excl_pickup_slot_overlap') THEN
          ALTER TABLE pickup_slots
          ADD CONSTRAINT excl_pickup_slot_overlap
          EXCLUDE USING gist ("deskName" WITH =, slot_range WITH &&);
        END IF;
      END $$;
    `);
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
        name: 'chk_comments_item_type_v2',
        sql: `ALTER TABLE comments DROP CONSTRAINT IF EXISTS chk_comments_item_type; ALTER TABLE comments ADD CONSTRAINT chk_comments_item_type_v2 CHECK ("itemType" IN ('lost', 'found', 'marketplace'));`,
      },
      {
        name: 'chk_bookmarks_item_type',
        sql: `ALTER TABLE bookmarks ADD CONSTRAINT chk_bookmarks_item_type CHECK ("itemType" IN ('lost', 'found'));`,
      },
      {
        name: 'chk_flags_item_type',
        sql: `ALTER TABLE flags ADD CONSTRAINT chk_flags_item_type CHECK ("itemType" IN ('lost', 'found'));`,
      },
      {
        name: 'chk_conversations_distinct_users',
        sql: `ALTER TABLE conversations ADD CONSTRAINT chk_conversations_distinct_users CHECK ("user1Id" <> "user2Id");`,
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

  private async setupPartitionedActivityLogs() {
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id SERIAL,
        "tableName" TEXT NOT NULL,
        "recordId" INT NOT NULL,
        action TEXT NOT NULL,
        payload JSONB,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (id, "createdAt")
      ) PARTITION BY RANGE ("createdAt");
    `);

    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS activity_logs_2026_12 PARTITION OF activity_logs
      FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');
    `);
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS activity_logs_2027_01 PARTITION OF activity_logs
      FOR VALUES FROM ('2027-01-01 00:00:00+00') TO ('2027-02-01 00:00:00+00');
    `);
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS activity_logs_default PARTITION OF activity_logs DEFAULT;
    `);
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
          INSERT INTO activity_logs ("tableName", "recordId", action, payload)
          VALUES (TG_TABLE_NAME, rec_id, TG_OP, old_json);
          RETURN OLD;
        ELSIF (TG_OP = 'UPDATE') THEN
          old_json := to_jsonb(OLD) - 'password';
          new_json := to_jsonb(NEW) - 'password';
          rec_id := NEW.id;
          INSERT INTO audit_logs ("tableName", "recordId", "action", "oldData", "newData")
          VALUES (TG_TABLE_NAME, rec_id, TG_OP, old_json, new_json);
          INSERT INTO activity_logs ("tableName", "recordId", action, payload)
          VALUES (TG_TABLE_NAME, rec_id, TG_OP, new_json);
          RETURN NEW;
        ELSIF (TG_OP = 'INSERT') THEN
          new_json := to_jsonb(NEW) - 'password';
          rec_id := NEW.id;
          INSERT INTO audit_logs ("tableName", "recordId", "action", "oldData", "newData")
          VALUES (TG_TABLE_NAME, rec_id, TG_OP, NULL, new_json);
          INSERT INTO activity_logs ("tableName", "recordId", action, payload)
          VALUES (TG_TABLE_NAME, rec_id, TG_OP, new_json);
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

  private async setupViewsAndRoles() {
    // External Schema Views (Three-Schema Architecture)
    await this.dataSource.query(`
      CREATE OR REPLACE VIEW v_public_lost_items AS
      SELECT l.id, l.title, l.location, l.category, l.status, l."isUrgent", l."eventDate", l."createdAt", u.name AS reporter_name
      FROM lost_item l
      LEFT JOIN users u ON u.id = l."createdById"
      WHERE l."deletedAt" IS NULL;
    `);
    await this.dataSource.query(`
      CREATE OR REPLACE VIEW v_public_found_items AS
      SELECT f.id, f.title, f.location, f.category, f.status, f."isUrgent", f."eventDate", f."createdAt", u.name AS reporter_name
      FROM found_item f
      LEFT JOIN users u ON u.id = f."createdById"
      WHERE f."deletedAt" IS NULL;
    `);
    await this.dataSource.query(`
      CREATE OR REPLACE VIEW v_admin_claim_overview AS
      SELECT c.id AS claim_id, c."itemType", c."itemId", c.status, c.otp, c."createdAt",
             u.name AS claimant_name, u.email AS claimant_email
      FROM claims c
      LEFT JOIN users u ON u.id = c."userId";
    `);

    // Role-Based Access Control (PostgreSQL DB Roles)
    await this.dataSource.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'spotmystuff_student') THEN
          CREATE ROLE spotmystuff_student NOLOGIN;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'spotmystuff_admin') THEN
          CREATE ROLE spotmystuff_admin NOLOGIN;
        END IF;
      END $$;
    `);
    await this.dataSource.query(`
      GRANT SELECT ON v_public_lost_items, v_public_found_items TO spotmystuff_student;
      GRANT SELECT ON v_public_lost_items, v_public_found_items, v_admin_claim_overview TO spotmystuff_admin;
    `);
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

  private async setupDataWarehouseAndProcedures() {
    // Archive Table + Stored Procedure
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS archived_items (
        id SERIAL PRIMARY KEY,
        "itemType" TEXT NOT NULL,
        "originalId" INT NOT NULL,
        title TEXT NOT NULL,
        location TEXT NOT NULL,
        category TEXT NOT NULL,
        "archivedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);

    await this.dataSource.query(`
      CREATE OR REPLACE PROCEDURE archive_resolved_items(older_than_days INT DEFAULT 30)
      LANGUAGE plpgsql
      AS $$
      BEGIN
        INSERT INTO archived_items ("itemType", "originalId", title, location, category)
        SELECT 'lost', id, title, location, category
        FROM lost_item
        WHERE status = 'resolved'
          AND "deletedAt" IS NULL
          AND "createdAt" <= now() - make_interval(days => older_than_days);

        UPDATE lost_item
        SET "deletedAt" = now()
        WHERE status = 'resolved'
          AND "deletedAt" IS NULL
          AND "createdAt" <= now() - make_interval(days => older_than_days);

        INSERT INTO archived_items ("itemType", "originalId", title, location, category)
        SELECT 'found', id, title, location, category
        FROM found_item
        WHERE status = 'resolved'
          AND "deletedAt" IS NULL
          AND "createdAt" <= now() - make_interval(days => older_than_days);

        UPDATE found_item
        SET "deletedAt" = now()
        WHERE status = 'resolved'
          AND "deletedAt" IS NULL
          AND "createdAt" <= now() - make_interval(days => older_than_days);

        REFRESH MATERIALIZED VIEW CONCURRENTLY mv_campus_analytics;
      END;
      $$;
    `);

    // Star Schema Data Warehouse Tables
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS dw_dim_category (
        category_key SERIAL PRIMARY KEY,
        category_name TEXT UNIQUE NOT NULL
      );
      CREATE TABLE IF NOT EXISTS dw_dim_location (
        location_key SERIAL PRIMARY KEY,
        location_name TEXT UNIQUE NOT NULL
      );
      CREATE TABLE IF NOT EXISTS dw_dim_date (
        date_key DATE PRIMARY KEY,
        year INT NOT NULL,
        month INT NOT NULL,
        month_label TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS dw_fact_reports (
        fact_id SERIAL PRIMARY KEY,
        item_type TEXT NOT NULL,
        source_id INT NOT NULL,
        category_key INT REFERENCES dw_dim_category(category_key),
        location_key INT REFERENCES dw_dim_location(location_key),
        date_key DATE REFERENCES dw_dim_date(date_key),
        is_resolved BOOLEAN NOT NULL,
        is_urgent BOOLEAN NOT NULL,
        has_image BOOLEAN NOT NULL,
        UNIQUE (item_type, source_id)
      );
    `);

    // KDD / ETL Stored Procedure (Selection, Cleaning, Integration, Transformation, Load)
    await this.dataSource.query(`
      CREATE OR REPLACE PROCEDURE run_kdd_etl()
      LANGUAGE plpgsql
      AS $$
      BEGIN
        -- 1. Extract & Clean Dimensions
        INSERT INTO dw_dim_category (category_name)
        SELECT DISTINCT COALESCE(NULLIF(TRIM(category), ''), 'Other')
        FROM (
          SELECT category FROM lost_item WHERE "deletedAt" IS NULL
          UNION
          SELECT category FROM found_item WHERE "deletedAt" IS NULL
        ) c
        ON CONFLICT (category_name) DO NOTHING;

        INSERT INTO dw_dim_location (location_name)
        SELECT DISTINCT INITCAP(COALESCE(NULLIF(TRIM(location), ''), 'Unknown'))
        FROM (
          SELECT location FROM lost_item WHERE "deletedAt" IS NULL
          UNION
          SELECT location FROM found_item WHERE "deletedAt" IS NULL
        ) l
        ON CONFLICT (location_name) DO NOTHING;

        INSERT INTO dw_dim_date (date_key, year, month, month_label)
        SELECT DISTINCT
          d::date,
          EXTRACT(YEAR FROM d)::int,
          EXTRACT(MONTH FROM d)::int,
          to_char(d, 'Mon YYYY')
        FROM (
          SELECT "createdAt" AS d FROM lost_item WHERE "deletedAt" IS NULL
          UNION
          SELECT "createdAt" AS d FROM found_item WHERE "deletedAt" IS NULL
        ) dates
        ON CONFLICT (date_key) DO NOTHING;

        -- 2. Transform & Load Fact Table
        INSERT INTO dw_fact_reports (item_type, source_id, category_key, location_key, date_key, is_resolved, is_urgent, has_image)
        SELECT
          'lost',
          l.id,
          dc.category_key,
          dl.location_key,
          l."createdAt"::date,
          (l.status = 'resolved'),
          l."isUrgent",
          (l."imageUrl" IS NOT NULL)
        FROM lost_item l
        JOIN dw_dim_category dc ON dc.category_name = COALESCE(NULLIF(TRIM(l.category), ''), 'Other')
        JOIN dw_dim_location dl ON dl.location_name = INITCAP(COALESCE(NULLIF(TRIM(l.location), ''), 'Unknown'))
        WHERE l."deletedAt" IS NULL
        ON CONFLICT (item_type, source_id) DO UPDATE SET
          is_resolved = EXCLUDED.is_resolved,
          is_urgent = EXCLUDED.is_urgent,
          has_image = EXCLUDED.has_image;

        INSERT INTO dw_fact_reports (item_type, source_id, category_key, location_key, date_key, is_resolved, is_urgent, has_image)
        SELECT
          'found',
          f.id,
          dc.category_key,
          dl.location_key,
          f."createdAt"::date,
          (f.status = 'resolved'),
          f."isUrgent",
          (f."imageUrl" IS NOT NULL)
        FROM found_item f
        JOIN dw_dim_category dc ON dc.category_name = COALESCE(NULLIF(TRIM(f.category), ''), 'Other')
        JOIN dw_dim_location dl ON dl.location_name = INITCAP(COALESCE(NULLIF(TRIM(f.location), ''), 'Unknown'))
        WHERE f."deletedAt" IS NULL
        ON CONFLICT (item_type, source_id) DO UPDATE SET
          is_resolved = EXCLUDED.is_resolved,
          is_urgent = EXCLUDED.is_urgent,
          has_image = EXCLUDED.has_image;
      END;
      $$;
    `);

    // In-Database Classification Function (Decision Tree + Historical Probability)
    await this.dataSource.query(`
      CREATE OR REPLACE FUNCTION predict_recovery_likelihood(
        p_category TEXT,
        p_location TEXT,
        p_has_image BOOLEAN,
        p_is_urgent BOOLEAN
      )
      RETURNS TABLE (likelihood TEXT, score INT, rationale TEXT)
      LANGUAGE plpgsql
      AS $$
      DECLARE
        hist_rate NUMERIC;
        computed_score INT := 45;
      BEGIN
        SELECT
          COALESCE(AVG(CASE WHEN status = 'resolved' THEN 100.0 ELSE 0.0 END), 50.0)
        INTO hist_rate
        FROM (
          SELECT status, category, location FROM lost_item WHERE "deletedAt" IS NULL
          UNION ALL
          SELECT status, category, location FROM found_item WHERE "deletedAt" IS NULL
        ) all_items
        WHERE category = COALESCE(p_category, 'Other')
           OR location ILIKE '%' || COALESCE(p_location, '') || '%';

        computed_score := ROUND((hist_rate * 0.5) + (CASE WHEN p_has_image THEN 25 ELSE 0 END) + (CASE WHEN p_is_urgent THEN 15 ELSE 5 END))::int;
        computed_score := LEAST(98, GREATEST(15, computed_score));

        IF computed_score >= 70 THEN
          likelihood := 'High';
          rationale := 'Strong historical recovery rate and clear item details';
        ELSIF computed_score >= 45 THEN
          likelihood := 'Medium';
          rationale := 'Moderate recovery likelihood; adding a photo improves odds';
        ELSE
          likelihood := 'Low';
          rationale := 'Low historical match rate; consider adding more details or photo';
        END IF;

        score := computed_score;
        RETURN NEXT;
      END;
      $$;
    `);
  }

  private async seedDefaultAdmin() {
    const [existing] = await this.dataSource.query(
      `SELECT id FROM users WHERE role = 'admin' LIMIT 1`,
    );
    if (existing) return;

    const hash = await bcrypt.hash('Admin@123', 10);
    await this.dataSource.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO NOTHING`,
      ['System Admin', 'superadmin@portal.com', hash],
    );
    this.logger.log('Seeded default admin account: superadmin@portal.com');
  }
}
