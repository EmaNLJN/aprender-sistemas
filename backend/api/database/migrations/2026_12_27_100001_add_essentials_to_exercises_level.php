<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// ADR 0006 §10 (E1): the Essentials level, appended at the end of the exercises ENUM only. Source of truth: specs/026-e1-esenciales/data-model.md
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("ALTER TABLE `exercises` MODIFY `level` ENUM('beginner','medium','advanced','expert','essentials') CHARACTER SET ascii COLLATE ascii_bin NULL");
    }

    public function down(): void
    {
        DB::statement("ALTER TABLE `exercises` MODIFY `level` ENUM('beginner','medium','advanced','expert') CHARACTER SET ascii COLLATE ascii_bin NULL");
    }
};
