<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Tambah kolom tambahan ke tabel users bawaan Laravel
        Schema::table('users', function (Blueprint $table) {
            $table->string('nip', 30)->nullable()->after('name');
            $table->string('code', 10)->nullable()->after('nip'); // Kode Guru (misal: YF, RD, AK, VC)
            $table->string('phone', 20)->nullable()->after('email');
            $table->string('avatar')->nullable()->after('phone');
            $table->boolean('is_active')->default(true)->after('avatar');
        });

        // Tabel roles (hierarkis: main → sub)
        Schema::create('roles', function (Blueprint $table) {
            $table->id();
            $table->string('name', 50)->unique();
            $table->string('display_name', 100);
            $table->text('description')->nullable();
            $table->enum('type', ['main', 'sub'])->default('main');
            $table->foreignId('parent_role_id')->nullable()->constrained('roles')->nullOnDelete();
            $table->timestamps();
        });

        // Tabel pivot role_user
        Schema::create('role_user', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('role_id')->constrained()->cascadeOnDelete();
            $table->primary(['user_id', 'role_id']);
        });

        // Tabel settings (konfigurasi sistem)
        Schema::create('settings', function (Blueprint $table) {
            $table->id();
            $table->string('group', 50)->index();
            $table->string('key', 100)->unique();
            $table->text('value');
            $table->enum('type', ['string', 'integer', 'float', 'boolean', 'json'])->default('string');
            $table->string('description')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
        Schema::dropIfExists('role_user');
        Schema::dropIfExists('roles');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['nip', 'code', 'phone', 'avatar', 'is_active']);
        });
    }
};
