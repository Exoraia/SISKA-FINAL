<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Hapus catatan pelanggaran duplikat yang dibuat otomatis dari sesi absensi (Alpa),
     * karena pengurangan poin Alpa dihitung langsung dari tabel `attendances` oleh DisciplineService.
     */
    public function up(): void
    {
        DB::table('violations')
            ->whereNotNull('attendance_session_id')
            ->delete();
    }

    public function down(): void
    {
        // Data duplikat yang dibersihkan tidak perlu dikembalikan.
    }
};

