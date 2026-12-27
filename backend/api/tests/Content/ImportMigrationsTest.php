<?php

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

const IMPORT_MIGRATION_TABLES = ['progress_imports', 'campaign_seals'];

const IMPORT_UNTOUCHED_TABLES = [
    'users', 'exercises', 'progress_heads', 'exercise_progress', 'sync_operations', 'drafts', 'campaign_checkpoints', 'workshop_progress',
    'workshop_observations', 'workshop_step_marks', 'route_marks', 'route_quiz_answers', 'route_notes', 'preferences',
];

/**
 * @param  list<string>  $tables
 * @return array<string, string> the CREATE TABLE of each table, without its AUTO_INCREMENT counter
 */
function importCreateStatements(array $tables): array
{
    $statements = [];
    foreach ($tables as $table) {
        $statement = DB::selectOne("show create table `{$table}`")->{'Create Table'};
        $statements[$table] = preg_replace('/ AUTO_INCREMENT=\d+/', '', $statement);
    }

    return $statements;
}

it('migrates, rolls back from the first migration of D1b and migrates again leaving the same tables and touching no other', function () {
    foreach (IMPORT_MIGRATION_TABLES as $table) {
        expect(Schema::hasTable($table))->toBeTrue();
    }
    $before = importCreateStatements([...IMPORT_MIGRATION_TABLES, ...IMPORT_UNTOUCHED_TABLES]);

    try {
        $fromFirstImportMigration = DB::table('migrations')->where('migration', '>=', '2026_10_06_100011_create_progress_imports_table')->count();
        Artisan::call('migrate:rollback', ['--step' => $fromFirstImportMigration, '--force' => true]);
        foreach (IMPORT_MIGRATION_TABLES as $table) {
            expect(Schema::hasTable($table))->toBeFalse();
        }
        // The rollback also undoes the later E1 migration, which only narrows exercises.level again.
        $untouched = array_intersect_key($before, array_flip(IMPORT_UNTOUCHED_TABLES));
        $untouched['exercises'] = str_replace(",'essentials'", '', $untouched['exercises']);
        expect(importCreateStatements(IMPORT_UNTOUCHED_TABLES))->toBe($untouched);
    } finally {
        Artisan::call('migrate', ['--force' => true]);
    }

    expect(importCreateStatements([...IMPORT_MIGRATION_TABLES, ...IMPORT_UNTOUCHED_TABLES]))->toBe($before);
});
