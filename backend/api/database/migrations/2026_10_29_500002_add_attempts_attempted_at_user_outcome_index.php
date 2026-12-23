<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// C5, FR-039 (specs/025-c5-estadisticas/research.md, R8): the covering index that replaces 500001.
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('ALTER TABLE `attempts` DROP INDEX `attempts_attempted_at_outcome_index`, ADD INDEX `attempts_attempted_at_user_outcome_index` (`attempted_at`, `user_id`, `outcome`, `legacy`, `counted`), ALGORITHM=INPLACE, LOCK=NONE');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE `attempts` DROP INDEX `attempts_attempted_at_user_outcome_index`, ADD INDEX `attempts_attempted_at_outcome_index` (`attempted_at`, `outcome`), ALGORITHM=INPLACE, LOCK=NONE');
    }
};
