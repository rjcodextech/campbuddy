<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sponsor_logos', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('normalized_name')->unique();
            $table->string('website_host')->nullable()->index();
            $table->string('source_url', 500)->nullable();
            $table->string('disk', 32)->default('public');
            $table->string('path')->nullable();
            $table->string('mime_type', 100)->nullable();
            $table->boolean('is_manual')->default(false);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('event_image_overrides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->string('entity_type', 20);
            $table->string('entity_key', 191);
            $table->string('display_name');
            $table->string('source_url', 500)->nullable();
            $table->string('disk', 32)->default('public');
            $table->string('path');
            $table->string('updated_by_type', 20)->nullable();
            $table->unsignedBigInteger('updated_by_id')->nullable();
            $table->timestamps();

            $table->unique(['event_id', 'entity_type', 'entity_key'], 'event_image_overrides_unique');
            $table->index(['event_id', 'entity_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_image_overrides');
        Schema::dropIfExists('sponsor_logos');
    }
};
