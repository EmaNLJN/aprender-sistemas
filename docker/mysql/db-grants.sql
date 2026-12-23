-- The only file with MySQL users and privileges. Only docker/mysql/apply-grants.sh applies it, as root: the init of a
-- new volume (users), and the grants and db-grants services (all). It must stay idempotent.

-- @phase users
CREATE USER IF NOT EXISTS 'taller_mail'@'%' IDENTIFIED BY '@@MAIL_DB_PASSWORD@@';
ALTER USER 'taller_mail'@'%' IDENTIFIED BY '@@MAIL_DB_PASSWORD@@';
GRANT SELECT ON performance_schema.events_transactions_current TO 'taller'@'%';

-- @phase tables
-- A column in the WHERE of an UPDATE needs SELECT on that column (MySQL 9.7, "Privileges Provided"): hence token_hash.
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`mail_jobs` TO 'taller_mail'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`failed_jobs` TO 'taller_mail'@'%';
GRANT SELECT (`id`, `token_hash`), UPDATE (`sent_at`, `send_failed_at`) ON `taller`.`invitations` TO 'taller_mail'@'%';
