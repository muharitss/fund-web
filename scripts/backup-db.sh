#!/usr/bin/env bash
set -euo pipefail

# Skrip backup logis PostgreSQL (tanpa kredensial hard-coded).
# Penggunaan:
#   DATABASE_URL="postgresql://..." BACKUP_DIR="./backups" ./scripts/backup-db.sh
# Opsional enkripsi (disarankan untuk penyimpanan eksternal):
#   BACKUP_ENCRYPTION_PASSPHRASE="..." ./scripts/backup-db.sh

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: Environment variable DATABASE_URL wajib diisi." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "ERROR: pg_dump tidak ditemukan. Pasang postgresql-client terlebih dahulu." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "${BACKUP_DIR}"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
RAW_FILE="${BACKUP_DIR}/fund_zakat_${TIMESTAMP}.dump"

echo "Memulai backup database ke ${RAW_FILE}..."
pg_dump --format=custom --no-owner --no-privileges --file="${RAW_FILE}" "${DATABASE_URL}"

FINAL_FILE="${RAW_FILE}"
if [[ -n "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ]]; then
  if ! command -v openssl >/dev/null 2>&1; then
    echo "ERROR: openssl tidak ditemukan untuk enkripsi backup." >&2
    rm -f "${RAW_FILE}"
    exit 1
  fi
  ENC_FILE="${RAW_FILE}.enc"
  openssl enc -aes-256-cbc -pbkdf2 -salt \
    -in "${RAW_FILE}" \
    -out "${ENC_FILE}" \
    -pass env:BACKUP_ENCRYPTION_PASSPHRASE
  rm -f "${RAW_FILE}"
  FINAL_FILE="${ENC_FILE}"
  echo "Backup terenkripsi dibuat: ${FINAL_FILE}"
else
  echo "PERINGATAN: BACKUP_ENCRYPTION_PASSPHRASE kosong; file dump belum terenkripsi." >&2
fi

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "${FINAL_FILE}" > "${FINAL_FILE}.sha256"
  echo "Checksum SHA-256 disimpan di ${FINAL_FILE}.sha256"
fi

echo "Backup selesai: ${FINAL_FILE}"
