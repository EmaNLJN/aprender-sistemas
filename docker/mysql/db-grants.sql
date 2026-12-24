-- The only file with MySQL users and privileges. Only docker/mysql/apply-grants.sh applies it, as root: the init of a
-- new volume and the grants-users service (users), grants (tables) and db-grants (all). It must stay idempotent and it
-- only adds privileges: what the matrix drops needs an explicit REVOKE in the same change (specs/008-c4-exposicion).

-- @phase users
CREATE USER IF NOT EXISTS 'taller_app'@'%' IDENTIFIED BY '@@APP_DB_PASSWORD@@';
ALTER USER 'taller_app'@'%' IDENTIFIED BY '@@APP_DB_PASSWORD@@';
CREATE USER IF NOT EXISTS 'taller_runs'@'%' IDENTIFIED BY '@@RUNS_DB_PASSWORD@@';
ALTER USER 'taller_runs'@'%' IDENTIFIED BY '@@RUNS_DB_PASSWORD@@';
CREATE USER IF NOT EXISTS 'taller_mail'@'%' IDENTIFIED BY '@@MAIL_DB_PASSWORD@@';
ALTER USER 'taller_mail'@'%' IDENTIFIED BY '@@MAIL_DB_PASSWORD@@';
CREATE USER IF NOT EXISTS 'taller_migrate'@'%' IDENTIFIED BY '@@MIGRATE_DB_PASSWORD@@';
ALTER USER 'taller_migrate'@'%' IDENTIFIED BY '@@MIGRATE_DB_PASSWORD@@';
CREATE USER IF NOT EXISTS 'taller_backup'@'%' IDENTIFIED BY '@@BACKUP_DB_PASSWORD@@';
ALTER USER 'taller_backup'@'%' IDENTIFIED BY '@@BACKUP_DB_PASSWORD@@';
CREATE USER IF NOT EXISTS 'taller_audit'@'%' IDENTIFIED BY '@@AUDIT_DB_PASSWORD@@';
ALTER USER 'taller_audit'@'%' IDENTIFIED BY '@@AUDIT_DB_PASSWORD@@';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES ON `taller`.* TO 'taller_migrate'@'%';
GRANT SELECT ON performance_schema.events_transactions_current TO 'taller_migrate'@'%';
-- FLUSH_TABLES, not RELOAD: RELOAD would also let the backup account purge the binary log.
GRANT FLUSH_TABLES, REPLICATION CLIENT ON *.* TO 'taller_backup'@'%';
GRANT SELECT ON `taller`.* TO 'taller_backup'@'%';

-- @phase tables
-- Table privileges need the tables: MySQL only grants them on a missing table together with CREATE.

-- Content: the application reads it, only the migration writes it.
GRANT SELECT ON `taller`.`languages` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`catalogs` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`content_imports` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`topics` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`workshops` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`exercises` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`exercise_grading_versions` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`exercise_tests` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`exercise_hints` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`workshop_objectives` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`workshop_steps` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`workshop_related_exercises` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`worlds` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`world_exercises` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`atlas_concepts` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`guide_resources` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`guide_sources` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`guide_tracks` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`guide_modules` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`guide_steps` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`guide_step_resources` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`harness_templates` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`exercises` TO 'taller_runs'@'%';
GRANT SELECT ON `taller`.`exercise_tests` TO 'taller_runs'@'%';
GRANT SELECT ON `taller`.`exercise_grading_versions` TO 'taller_runs'@'%';
GRANT SELECT ON `taller`.`harness_templates` TO 'taller_runs'@'%';
GRANT SELECT ON `taller`.`content_imports` TO 'taller_audit'@'%';
GRANT SELECT ON `taller`.`harness_templates` TO 'taller_audit'@'%';
GRANT SELECT ON `taller`.`exercises` TO 'taller_audit'@'%';
GRANT SELECT ON `taller`.`exercise_tests` TO 'taller_audit'@'%';

-- Identity.
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`users` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`users` TO 'taller_runs'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`invitations` TO 'taller_app'@'%';
-- A column in the WHERE of an UPDATE needs SELECT on that column (MySQL 9.7, "Privileges Provided"): hence token_hash.
GRANT SELECT (`id`, `token_hash`), UPDATE (`sent_at`, `send_failed_at`) ON `taller`.`invitations` TO 'taller_mail'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`password_reset_tokens` TO 'taller_app'@'%';
GRANT SELECT, INSERT, DELETE ON `taller`.`account_deletions` TO 'taller_app'@'%';

-- Progress and runs. The application closes runs too (cancel and sweep) and imports attempts, hence its INSERT; the
-- worker creates the progress head of an account if it is missing.
GRANT SELECT, INSERT, UPDATE ON `taller`.`progress_heads` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE ON `taller`.`progress_heads` TO 'taller_runs'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`exercise_progress` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE ON `taller`.`exercise_progress` TO 'taller_runs'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`runs` TO 'taller_app'@'%';
GRANT SELECT, UPDATE ON `taller`.`runs` TO 'taller_runs'@'%';
GRANT SELECT, INSERT, DELETE ON `taller`.`attempts` TO 'taller_app'@'%';
GRANT SELECT, INSERT ON `taller`.`attempts` TO 'taller_runs'@'%';
GRANT SELECT, INSERT, DELETE ON `taller`.`attempt_tests` TO 'taller_app'@'%';
GRANT SELECT, INSERT ON `taller`.`attempt_tests` TO 'taller_runs'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`attempt_payloads` TO 'taller_app'@'%';
GRANT SELECT, INSERT ON `taller`.`attempt_payloads` TO 'taller_runs'@'%';

-- Progress synchronization.
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`sync_operations` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`progress_imports` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`drafts` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`campaign_seals` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`campaign_checkpoints` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`workshop_progress` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`workshop_observations` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`workshop_step_marks` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`route_marks` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`route_quiz_answers` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`route_notes` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`preferences` TO 'taller_app'@'%';

-- Operation: sessions, cache and queues.
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`sessions` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`cache` TO 'taller_app'@'%';
GRANT SELECT ON `taller`.`cache` TO 'taller_runs'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`cache_locks` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`jobs` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`jobs` TO 'taller_runs'@'%';
GRANT SELECT, INSERT, DELETE ON `taller`.`failed_jobs` TO 'taller_app'@'%';
GRANT INSERT ON `taller`.`failed_jobs` TO 'taller_runs'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`failed_jobs` TO 'taller_mail'@'%';
GRANT INSERT ON `taller`.`mail_jobs` TO 'taller_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`mail_jobs` TO 'taller_mail'@'%';

-- The `taller` account of the volumes made before C4 is dropped once none of its sessions is still connected.
SET @taller_exists = (SELECT COUNT(*) FROM mysql.user WHERE user = 'taller' AND host = '%');
SET @taller_sessions = (SELECT COUNT(*) FROM performance_schema.threads WHERE PROCESSLIST_USER = 'taller');
SELECT 'El usuario taller sigue conectado y no se borra: corré docker compose --profile ops run --rm db-grants cuando los servicios usen sus cuentas nuevas.' AS aviso FROM DUAL WHERE @taller_exists = 1 AND @taller_sessions > 0;
SET @retire = IF(@taller_exists = 1 AND @taller_sessions = 0, 'DROP USER ''taller''@''%''', 'DO 0');
PREPARE retire FROM @retire;
EXECUTE retire;
DEALLOCATE PREPARE retire;
