<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('student_latenesses', function (Blueprint $table) {
            $table->string('arrival_time', 10)->nullable()->after('late_minutes');
        });
    }

    public function down(): void
    {
        Schema::table('student_latenesses', function (Blueprint $table) {
            $table->dropColumn('arrival_time');
        });
    }
};
