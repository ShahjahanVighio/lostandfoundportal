# Primary-Replica Replication & Point-in-Time Recovery (PITR) Guide

## 1. Write-Ahead Logging (WAL) & PITR Configuration (`postgresql.conf`)
```ini
wal_level = replica
archive_mode = on
archive_command = 'copy "%p" "C:\\pg_wal_archive\\%f"'
max_wal_senders = 5
```

### Base Backup for PITR / Replica
```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_basebackup.exe" -U postgres -D C:\pg_replica_data -Fp -Xs -P -R
```

### Point-in-Time Recovery (`postgresql.auto.conf` on restore target)
```ini
restore_command = 'copy "C:\\pg_wal_archive\\%f" "%p"'
recovery_target_time = '2026-12-04 09:30:00+05'
```

## 2. Primary-Replica Read/Write Separation
- **Primary (`port 5432`):** Handles all `INSERT` / `UPDATE` / `DELETE` transactions (`POST /lost`, `PATCH /admin/claims/:id/approve`, `POST /pickup-slots`).
- **Replica (`port 5433`):** Streams WAL continuously via `primary_conninfo` and serves read-heavy OLAP queries (`GET /admin/analytics`, `GET /admin/adbms/etl`, `v_public_lost_items`).

## 3. Automated Logical Backups
Run [backup_pitr.ps1](../scripts/backup_pitr.ps1) via Windows Task Scheduler:
```powershell
powershell -ExecutionPolicy Bypass -File .\backend\scripts\backup_pitr.ps1
```
