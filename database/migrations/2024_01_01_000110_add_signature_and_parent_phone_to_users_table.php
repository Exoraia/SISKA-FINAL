<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'signature')) {
                $table->string('signature')->nullable()->after('avatar');
            }
            if (!Schema::hasColumn('users', 'parent_phone')) {
                $table->string('parent_phone', 25)->nullable()->after('phone');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'signature')) {
                $table->dropColumn('signature');
            }
            if (Schema::hasColumn('users', 'parent_phone')) {
                $table->dropColumn('parent_phone');
            }
        });
    }
};
