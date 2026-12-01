<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('violation_types', 'validity_period')) {
            Schema::table('violation_types', function (Blueprint $table) {
                $table->string('validity_period', 20)->default('semester')->after('aspect');
            });
        }

        // Perbarui pengaturan default potongan Alpa, Terlambat Pagi, dan Terlambat Istirahat sesuai aturan baru
        $updatedSettings = [
            [
                'group'       => 'discipline',
                'key'         => 'discipline.points_alpha',
                'value'       => '8',
                'type'        => 'integer',
                'description' => 'Potongan poin per hari Alpa (tanpa keterangan)',
            ],
            [
                'group'       => 'discipline',
                'key'         => 'discipline.points_late_pagi',
                'value'       => '6',
                'type'        => 'integer',
                'description' => 'Potongan poin per keterlambatan datang ke sekolah (pagi)',
            ],
            [
                'group'       => 'discipline',
                'key'         => 'discipline.points_late_istirahat',
                'value'       => '3',
                'type'        => 'integer',
                'description' => 'Potongan poin per keterlambatan masuk kelas setelah istirahat',
            ],
        ];

        foreach ($updatedSettings as $s) {
            DB::table('settings')->updateOrInsert(
                ['key' => $s['key']],
                array_merge($s, [
                    'updated_at' => now(),
                ])
            );
        }

        // Daftar lengkap pelanggaran baru sesuai ketentuan resmi sekolah
        $catalog = self::violationCatalog();
        $activeNames = [];

        foreach ($catalog as $item) {
            $activeNames[] = $item['name'];

            DB::table('violation_types')->updateOrInsert(
                ['name' => $item['name']],
                [
                    'category'        => $item['category'],
                    'aspect'          => $item['aspect'],
                    'validity_period' => $item['validity_period'],
                    'score'           => $item['score'],
                    'description'     => $item['description'],
                    'is_active'       => true,
                    'updated_at'      => now(),
                    'created_at'      => now(),
                ]
            );
        }

        // Nonaktifkan jenis pelanggaran lama yang tidak ada dalam katalog baru agar histori lama tetap aman
        DB::table('violation_types')
            ->whereNotIn('name', $activeNames)
            ->update([
                'is_active'  => false,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        if (Schema::hasColumn('violation_types', 'validity_period')) {
            Schema::table('violation_types', function (Blueprint $table) {
                $table->dropColumn('validity_period');
            });
        }
    }

    /**
     * @return array<int, array{code: string, group_label: string, aspect: string, validity_period: string, category: string, name: string, score: int, description: string}>
     */
    public static function violationCatalog(): array
    {
        $semesterItems = [
            // Kedisiplinan (1 Semester)
            ['code' => 'DISP01', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 5, 'name' => 'Meninggalkan kelas tanpa izin saat KBM'],
            ['code' => 'DISP02', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 10, 'name' => 'Keluar sekolah tanpa izin'],
            ['code' => 'DISP03', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 5, 'name' => 'Membeli atau memesan makanan dari luar lingkungan sekolah'],
            ['code' => 'DISP04', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 5, 'name' => 'Menyalahgunakan izin keluar ketika KBM namun tidak kembali'],
            ['code' => 'DISP05', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 3, 'name' => 'Membuat keributan saat KBM/Upacara/Ibadah'],
            ['code' => 'DISP06', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 5, 'name' => 'Mengendarai kendaraan dengan suara bising atau tidak sesuai aturan'],
            ['code' => 'DISP07', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 3, 'name' => 'Membawa barang atau media yang tidak berhubungan dengan KBM dan menggunakannya saat pelajaran berlangsung'],
            ['code' => 'DISP08', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 3, 'name' => 'Makan pada saat kegiatan pembelajaran berlangsung'],
            ['code' => 'DISP09', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 3, 'name' => 'Tidak memakai atribut sekolah secara lengkap'],
            ['code' => 'DISP10', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 3, 'name' => 'Memakai sepatu yang tidak sesuai standar sekolah'],
            ['code' => 'DISP11', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 3, 'name' => 'Memakai kaus kaki yang tidak sesuai standar sekolah'],
            ['code' => 'DISP12', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 3, 'name' => 'Tidak memakai seragam olahraga saat KBM PJOK'],
            ['code' => 'DISP13', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 3, 'name' => 'Memakai seragam sekolah yang tidak sesuai standar sekolah'],
            ['code' => 'DISP14', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 6, 'name' => 'Terlambat datang ke sekolah'],
            ['code' => 'DISP15', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 3, 'name' => 'Terlambat masuk kelas setelah istirahat'],
            ['code' => 'DISP16', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 8, 'name' => 'Tidak masuk tanpa keterangan (alpa) baik pada hari efektif, atau kegiatan yang ditetapkan sekolah'],
            ['code' => 'DISP17', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 5, 'name' => 'Menggunakan alat elektronik tanpa seizin guru dan/atau menggunakannya tidak sesuai dengan kebutuhan pembelajaran'],

            // Kebersihan (1 Semester)
            ['code' => 'BRSH01', 'group' => 'Kebersihan', 'aspect' => 'kebersihan', 'score' => 5, 'name' => 'Berpenampilan tidak rapi atau tidak sesuai ketentuan sekolah (rambut, kuku, riasan, dll)'],
            ['code' => 'BRSH02', 'group' => 'Kebersihan', 'aspect' => 'kebersihan', 'score' => 5, 'name' => 'Membawa atau memakai perhiasan atau aksesoris (gelang, kalung, anting, tindik, tato dll) tidak sesuai ketentuan aturan sekolah'],
            ['code' => 'BRSH03', 'group' => 'Kebersihan', 'aspect' => 'kebersihan', 'score' => 5, 'name' => 'Rambut diwarnai selain hitam'],
            ['code' => 'BRSH04', 'group' => 'Kebersihan', 'aspect' => 'kebersihan', 'score' => 5, 'name' => 'Mencoret-coret baju seragam atau baju olahraga'],

            // Tanggung Jawab (1 Semester)
            ['code' => 'TJWB01', 'group' => 'Tanggung Jawab', 'aspect' => 'tanggung_jawab', 'score' => 15, 'name' => 'Merusak, mengotori, atau mencoret-coret fasilitas sekolah, guru, karyawan atau sesama teman'],
            ['code' => 'TJWB02', 'group' => 'Tanggung Jawab', 'aspect' => 'tanggung_jawab', 'score' => 5, 'name' => 'Tidak mengerjakan tugas atau PR dari guru'],
            ['code' => 'TJWB03', 'group' => 'Tanggung Jawab', 'aspect' => 'tanggung_jawab', 'score' => 5, 'name' => 'Mengerjakan PR saat pelajaran berlangsung'],
            ['code' => 'TJWB04', 'group' => 'Tanggung Jawab', 'aspect' => 'tanggung_jawab', 'score' => 3, 'name' => 'Tidak membawa perlengkapan belajar sesuai kebutuhan pembelajaran'],
            ['code' => 'TJWB05', 'group' => 'Tanggung Jawab', 'aspect' => 'tanggung_jawab', 'score' => 3, 'name' => 'Tidak melakukan tugas piket kelas'],

            // Kejujuran (1 Semester)
            ['code' => 'JJUR01', 'group' => 'Kejujuran', 'aspect' => 'kejujuran', 'score' => 10, 'name' => 'Berbohong'],
        ];

        $yearItems = [
            // Kedisiplinan (1 Tahun / 12 Bulan)
            ['code' => 'DISP18', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 30, 'name' => 'Membawa senjata tajam atau senjata api ke lingkungan sekolah untuk hal yang negatif'],
            ['code' => 'DISP19', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 30, 'name' => 'Peserta didik memakai seragam sekolah dan atau ditemukan di tempat yang tidak pantas'],
            ['code' => 'DISP20', 'group' => 'Kedisiplinan', 'aspect' => 'disiplin', 'score' => 40, 'name' => 'Merekam atau mengunggah video yang tidak santun, memalukan, mengandung ejekan, pelecehan, atau mempermalukan pihak lain di lingkungan sekolah'],

            // Kesehatan (1 Tahun / 12 Bulan)
            ['code' => 'KSHT01', 'group' => 'Kesehatan', 'aspect' => 'kesehatan', 'score' => 30, 'name' => 'Membawa/menghisap rokok/vape dan zat adiktif sejenisnya di dalam atau di luar lingkungan sekolah'],
            ['code' => 'KSHT02', 'group' => 'Kesehatan', 'aspect' => 'kesehatan', 'score' => 30, 'name' => 'Menyalahgunakan minuman beralkohol di dalam atau di luar lingkungan sekolah'],
            ['code' => 'KSHT03', 'group' => 'Kesehatan', 'aspect' => 'kesehatan', 'score' => 100, 'name' => 'Membawa narkoba di dalam ataupun di luar lingkungan sekolah'],

            // Sopan Santun (1 Tahun / 12 Bulan)
            ['code' => 'SSTN01', 'group' => 'Sopan Santun', 'aspect' => 'sopan_santun', 'score' => 60, 'name' => 'Menampilkan konten vulgar (ciuman, buka aurat, dll)'],
            ['code' => 'SSTN02', 'group' => 'Sopan Santun', 'aspect' => 'sopan_santun', 'score' => 30, 'name' => 'Berkata kasar, menghina, mengejek, atau memaki warga sekolah atau orang lain secara langsung atau melalui media'],
            ['code' => 'SSTN03', 'group' => 'Sopan Santun', 'aspect' => 'sopan_santun', 'score' => 40, 'name' => 'Berpacaran di lingkungan sekolah maupun di luar sekolah disertai tindakan tidak pantas (berpelukan/berciuman/menunjukkan kemesraan fisik lainnya)'],
            ['code' => 'SSTN04', 'group' => 'Sopan Santun', 'aspect' => 'sopan_santun', 'score' => 100, 'name' => 'Melakukan perbuatan asusila atau perilaku menyimpang seksual'],

            // Hubungan Sosial (1 Tahun / 12 Bulan)
            ['code' => 'HSOS01', 'group' => 'Hubungan Sosial', 'aspect' => 'hubungan_sosial', 'score' => 30, 'name' => 'Menghasut/memfitnah/adu domba antar peserta didik'],
            ['code' => 'HSOS02', 'group' => 'Hubungan Sosial', 'aspect' => 'hubungan_sosial', 'score' => 30, 'name' => 'Menghasut orang lain untuk melawan sekolah'],
            ['code' => 'HSOS03', 'group' => 'Hubungan Sosial', 'aspect' => 'hubungan_sosial', 'score' => 40, 'name' => 'Terlibat dalam perjudian'],
            ['code' => 'HSOS04', 'group' => 'Hubungan Sosial', 'aspect' => 'hubungan_sosial', 'score' => 60, 'name' => 'Tawuran/berkelahi dengan pihak baik dari dalam maupun luar sekolah'],
            ['code' => 'HSOS05', 'group' => 'Hubungan Sosial', 'aspect' => 'hubungan_sosial', 'score' => 40, 'name' => 'Menjadi provokator perkelahian'],
            ['code' => 'HSOS06', 'group' => 'Hubungan Sosial', 'aspect' => 'hubungan_sosial', 'score' => 40, 'name' => 'Mempermainkan atau mengancam atau mengintimidasi warga sekolah'],
            ['code' => 'HSOS07', 'group' => 'Hubungan Sosial', 'aspect' => 'hubungan_sosial', 'score' => 40, 'name' => 'Melakukan tindakan yang berpotensi membahayakan teman ke dalam situasi berbahaya/tindakan sembarangan yang dapat menimbulkan cedera/trauma'],

            // Kejujuran (1 Tahun / 12 Bulan)
            ['code' => 'JJUR02', 'group' => 'Kejujuran', 'aspect' => 'kejujuran', 'score' => 30, 'name' => 'Membuat surat izin palsu atau manipulasi data'],
            ['code' => 'JJUR03', 'group' => 'Kejujuran', 'aspect' => 'kejujuran', 'score' => 30, 'name' => 'Memberi atau menerima contekan dan/menyontek'],
            ['code' => 'JJUR04', 'group' => 'Kejujuran', 'aspect' => 'kejujuran', 'score' => 50, 'name' => 'Mencuri barang milik sekolah/guru/karyawan/teman'],
            ['code' => 'JJUR05', 'group' => 'Kejujuran', 'aspect' => 'kejujuran', 'score' => 30, 'name' => 'Menyebarkan hoaks/informasi palsu'],
            ['code' => 'JJUR06', 'group' => 'Kejujuran', 'aspect' => 'kejujuran', 'score' => 50, 'name' => 'Meretas sistem sekolah'],
            ['code' => 'JJUR07', 'group' => 'Kejujuran', 'aspect' => 'kejujuran', 'score' => 50, 'name' => 'Menyebarkan konten yang merusak nama baik sekolah atau warga sekolah'],
        ];

        $result = [];

        foreach ($semesterItems as $item) {
            $score = $item['score'];
            $category = $score >= 50 ? 'berat' : ($score >= 15 ? 'sedang' : 'ringan');
            $result[] = [
                'code'            => $item['code'],
                'group_label'     => $item['group'],
                'aspect'          => $item['aspect'],
                'validity_period' => 'semester',
                'category'        => $category,
                'name'            => $item['name'],
                'score'           => $score,
                'description'     => "Kategori {$item['group']} ({$item['code']}) - Berlaku 1 Semester",
            ];
        }

        foreach ($yearItems as $item) {
            $score = $item['score'];
            $category = $score >= 50 ? 'berat' : 'sedang';
            $result[] = [
                'code'            => $item['code'],
                'group_label'     => $item['group'],
                'aspect'          => $item['aspect'],
                'validity_period' => '1_tahun',
                'category'        => $category,
                'name'            => $item['name'],
                'score'           => $score,
                'description'     => "Kategori {$item['group']} ({$item['code']}) - Berlaku 12 Bulan (1 Tahun)",
            ];
        }

        return $result;
    }
};

