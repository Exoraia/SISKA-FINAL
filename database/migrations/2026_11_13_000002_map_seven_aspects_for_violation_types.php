<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Petakan jenis pelanggaran dan data sikap menjadi 7 aspek resmi:
     * disiplin, kebersihan, tanggung_jawab, kejujuran, kesehatan, sopan_santun, hubungan_sosial.
     */
    public function up(): void
    {
        $mappings = [
            'Kategori Kedisiplinan%'     => 'disiplin',
            'Kategori Kebersihan%'       => 'kebersihan',
            'Kategori Tanggung Jawab%'   => 'tanggung_jawab',
            'Kategori Kejujuran%'        => 'kejujuran',
            'Kategori Kesehatan%'        => 'kesehatan',
            'Kategori Sopan Santun%'     => 'sopan_santun',
            'Kategori Hubungan Sosial%'  => 'hubungan_sosial',
        ];

        foreach ($mappings as $pattern => $aspect) {
            DB::table('violation_types')
                ->where('description', 'like', $pattern)
                ->update([
                    'aspect'     => $aspect,
                    'updated_at' => now(),
                ]);
        }

        // Migrasikan sisa record lama yang masih memakai 'kerjasama' ke 'hubungan_sosial'
        DB::table('violation_types')
            ->where('aspect', 'kerjasama')
            ->update([
                'aspect'     => 'hubungan_sosial',
                'updated_at' => now(),
            ]);

        DB::table('attitude_assessments')
            ->where('aspect', 'kerjasama')
            ->update([
                'aspect'     => 'hubungan_sosial',
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        DB::table('violation_types')
            ->whereIn('aspect', ['kebersihan', 'kesehatan'])
            ->update(['aspect' => 'disiplin', 'updated_at' => now()]);

        DB::table('violation_types')
            ->where('aspect', 'hubungan_sosial')
            ->update(['aspect' => 'kerjasama', 'updated_at' => now()]);

        DB::table('attitude_assessments')
            ->where('aspect', 'hubungan_sosial')
            ->update(['aspect' => 'kerjasama', 'updated_at' => now()]);
    }
};

