<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Hapus modul jadwal pelajaran (schedules)
        Schema::dropIfExists('schedules');

        // Hapus seluruh role kustom/dinamis (sisakan hanya role bawaan sistem)
        if (Schema::hasTable('roles') && Schema::hasColumn('roles', 'is_system')) {
            $customRoleIds = DB::table('roles')->where('is_system', false)->pluck('id');

            if ($customRoleIds->isNotEmpty()) {
                if (Schema::hasTable('role_user')) {
                    DB::table('role_user')->whereIn('role_id', $customRoleIds)->delete();
                }
                if (Schema::hasTable('role_permissions')) {
                    DB::table('role_permissions')->whereIn('role_id', $customRoleIds)->delete();
                }
                DB::table('roles')->whereIn('id', $customRoleIds)->delete();
            }
        }
    }

    public function down(): void
    {
        // Tidak ada rollback otomatis untuk penghapusan modul schedules dan custom_roles.
    }
};

