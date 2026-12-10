<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds optional difficulty level and "What you can do" bullet pointers to
 * Contributor Day tables (matching the WordCamp Delhi 2026 Table Leads layout).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('contributor_tables')) {
            return;
        }

        Schema::table('contributor_tables', function (Blueprint $table) {
            if (! Schema::hasColumn('contributor_tables', 'level')) {
                $table->string('level', 24)->nullable()->after('note');
            }
            if (! Schema::hasColumn('contributor_tables', 'pointers')) {
                $table->json('pointers')->nullable()->after('level');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('contributor_tables')) {
            return;
        }

        Schema::table('contributor_tables', function (Blueprint $table) {
            foreach (['pointers', 'level'] as $column) {
                if (Schema::hasColumn('contributor_tables', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
