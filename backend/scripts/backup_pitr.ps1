# Automated PostgreSQL Backup & PITR Helper
# Usage: .\backup_pitr.ps1

$PgBin = "C:\Program Files\PostgreSQL\18\bin"
$BackupDir = Join-Path $PSScriptRoot "..\backups"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$DumpFile = Join-Path $BackupDir "lost_and_found_$Timestamp.dump"

Write-Host "Creating custom-format PostgreSQL backup at $DumpFile ..."
& "$PgBin\pg_dump.exe" -U postgres -h localhost -p 5432 -F c -b -v -f $DumpFile lost_and_found

if ($LASTEXITCODE -eq 0) {
  Write-Host "Backup completed successfully: $DumpFile"
} else {
  Write-Error "Backup failed with exit code $LASTEXITCODE"
}
