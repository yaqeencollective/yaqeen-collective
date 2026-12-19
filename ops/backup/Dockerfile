# Daily encrypted off-site backup job (run as a SECOND Railway service with a cron schedule, e.g. 0 3 * * *). Not built or run yet: unverified until the founder creates the service.
# Railway: New service from this repository, set RAILWAY_DOCKERFILE_PATH=ops/backup/Dockerfile, Cron Schedule "0 3 * * *", and the variables named in scripts/backup-db.sh (SUPABASE_DB_URL, BACKUP_PASSPHRASE, BACKUP_S3_*). The job exits when the upload finishes, so it only bills for minutes.
FROM postgres:17-alpine
RUN apk add --no-cache bash openssl curl coreutils
COPY scripts/backup-db.sh /usr/local/bin/backup-db.sh
CMD ["bash", "/usr/local/bin/backup-db.sh", "/tmp/backup"]
