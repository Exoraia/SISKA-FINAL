<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rapor Nilai Akademik - Kelas {{ $classroom->name }}</title>
    <style>
        @page { size: A4 portrait; margin: 15mm; }
        body {
            font-family: 'Times New Roman', Times, serif;
            font-size: 12px;
            line-height: 1.45;
            color: #111827;
            margin: 0;
            padding: 0;
            background: #f3f4f6;
        }
        .no-print-bar {
            background: #1e293b;
            color: #fff;
            padding: 12px 24px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            position: sticky;
            top: 0;
            z-index: 50;
        }
        .no-print-bar button {
            background: #10b981;
            color: #fff;
            border: 0;
            padding: 8px 16px;
            border-radius: 6px;
            font-weight: bold;
            cursor: pointer;
        }
        .page {
            background: #fff;
            width: 180mm;
            min-height: 260mm;
            margin: 16px auto;
            padding: 15mm;
            box-shadow: 0 2px 8px rgba(0,0,0,0.08);
            page-break-after: always;
        }
        .page:last-child { page-break-after: auto; }
        .header-kop {
            display: flex;
            align-items: center;
            gap: 14px;
            border-bottom: 3px double #111827;
            padding-bottom: 10px;
            margin-bottom: 14px;
            background: #ffffff;
        }
        .header-kop img {
            width: 72px;
            height: auto;
            object-fit: contain;
            flex-shrink: 0;
        }
        .header-kop-text {
            flex: 1;
            text-align: center;
            color: #111827;
            line-height: 1.25;
        }
        .header-kop-text .yayasan { font-size: 11px; font-weight: bold; margin: 0; text-transform: uppercase; }
        .header-kop-text h1 { margin: 2px 0; font-size: 20px; font-weight: bold; letter-spacing: 0.5px; text-transform: uppercase; }
        .header-kop-text .akreditasi { margin: 1px 0; font-size: 11px; font-weight: bold; }
        .header-kop-text .alamat { margin: 1px 0; font-size: 10.5px; font-weight: bold; }
        .header-kop-text .kota { margin: 2px 0 0; font-size: 11px; font-weight: bold; text-transform: uppercase; }
        .doc-title { text-align: center; margin-bottom: 14px; }
        .doc-title h2 { margin: 0; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.3px; }
        .doc-title p { margin: 3px 0 0; font-size: 11px; color: #4b5563; }
        .meta-table { width: 100%; margin-bottom: 14px; font-size: 12px; }
        .meta-table td { padding: 3px 4px; vertical-align: top; }
        .data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
            font-size: 11px;
        }
        .data-table th, .data-table td {
            border: 1px solid #374151;
            padding: 6px 8px;
            text-align: left;
        }
        .data-table th { background: #f3f4f6; font-weight: bold; }
        .signature-block {
            break-inside: avoid;
            page-break-inside: avoid;
        }
        .sig-date {
            text-align: right;
            font-size: 12px;
            margin-top: 24px;
            margin-bottom: 14px;
            padding-right: 12px;
        }
        .signatures {
            width: 100%;
            margin-top: 4px;
            font-size: 12px;
            border-collapse: collapse;
            table-layout: fixed;
            break-inside: avoid;
            page-break-inside: avoid;
        }
        .signatures tr, .signatures td { break-inside: avoid; page-break-inside: avoid; }
        .signatures td { width: 33.33%; text-align: center; vertical-align: top; padding: 0 10px; line-height: 1.5; }
        .sig-space { height: 86px; }
        @media print {
            body { background: #fff; }
            .no-print-bar { display: none !important; }
            .page { margin: 0; padding: 0; width: 100%; min-height: auto; box-shadow: none; }
        }
    </style>
</head>
<body>
    <div class="no-print-bar">
        <div>
            <strong>Laporan Hasil Belajar / Rapor Nilai Akademik</strong> - Kelas {{ $classroom->name }} ({{ count($students) }} Siswa)
        </div>
        <button onclick="window.print()">Cetak / Simpan PDF</button>
    </div>

    @foreach($students as $st)
        <div class="page">
            <div class="header-kop">
                <img src="{{ asset('images/kop-immanuel.png') }}" alt="Logo SMA Kristen Immanuel">
                <div class="header-kop-text">
                    <p class="yayasan">YAYASAN GEREJA PROTESTAN KAMPUNG BALI - PONTIANAK</p>
                    <h1>SMA KRISTEN IMMANUEL</h1>
                    <p class="akreditasi">&ldquo;AKREDITASI A&rdquo;</p>
                    <p class="alamat">Jalan Letjen Sutoyo Tel (0561) 732594 Fax: (0561) 737045</p>
                    <p class="alamat">Email: sma@ski.sch.id, website: ski.sch.id</p>
                    <p class="kota">PONTIANAK</p>
                </div>
            </div>
            <div class="doc-title">
                <h2>Laporan Capaian Hasil Belajar Akademik (Rapor Nilai)</h2>
                <p>Kelas {{ $classroom->name }} &bull; Tahun Ajaran {{ $academic_year?->name ?? '-' }} &bull; Semester {{ $semester?->name ?? '-' }}</p>
            </div>

            <table class="meta-table">
                <tr>
                    <td style="width:16%; white-space:nowrap;"><strong>Nama Siswa</strong></td>
                    <td style="width:38%;">: {{ $st['name'] }}</td>
                    <td style="width:18%; white-space:nowrap;"><strong>Rata-Rata Nilai</strong></td>
                    <td style="width:28%;">: <strong>{{ $st['overall_avg'] !== null ? number_format($st['overall_avg'], 1) : '-' }}</strong></td>
                </tr>
                <tr>
                    <td style="white-space:nowrap;"><strong>NIS / NISN</strong></td>
                    <td>: {{ $st['nis'] }} / {{ $st['nisn'] }}</td>
                    <td style="white-space:nowrap;"><strong>Ketuntasan Mapel</strong></td>
                    <td>: {{ $st['tuntas_count'] }} / {{ count($st['subjects']) }} Mapel Tuntas</td>
                </tr>
            </table>

            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width:7%; text-align:center;">No</th>
                        <th>Mata Pelajaran</th>
                        <th style="width:11%; text-align:center;">KKM</th>
                        <th style="width:14%; text-align:center;">Nilai Akhir</th>
                        <th style="width:20%; text-align:center;">Predikat</th>
                        <th style="width:16%; text-align:center;">Keterangan</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($st['subjects'] as $idx => $sub)
                        <tr>
                            <td style="text-align:center;">{{ $idx + 1 }}</td>
                            <td><strong>{{ $sub['subject_name'] }}</strong></td>
                            <td style="text-align:center;">{{ number_format($sub['kkm'], 0) }}</td>
                            <td style="text-align:center;"><strong>{{ number_format($sub['average'], 1) }}</strong></td>
                            <td style="text-align:center;">{{ $sub['predicate'] }}</td>
                            <td style="text-align:center;">{{ $sub['is_tuntas'] ? 'Tuntas' : 'Belum Tuntas' }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="6" style="text-align:center; color:#4b5563; padding:14px;">
                                Belum ada data nilai akademik pada semester ini.
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>

            <div class="signature-block">
                <div class="sig-date">Pontianak, {{ $printed_at }}</div>
                <table class="signatures">
                    <tr>
                        <td>
                            &nbsp;<br>
                            <strong>Wali Kelas {{ $classroom->name }}</strong>
                            <div class="sig-space"></div>
                            <strong><u>{{ $classroom->homeroomTeacher?->name ?? '.........................................' }}</u></strong>
                        </td>
                        <td>
                            &nbsp;<br>
                            <strong>Orang Tua / Wali Siswa</strong>
                            <div class="sig-space"></div>
                            ( ......................................... )
                        </td>
                        <td>
                            Mengetahui,<br>
                            <strong>Kepala Sekolah</strong>
                            <div class="sig-space"></div>
                            <strong><u>Siaw Leng., S.T., M.Si.</u></strong>
                        </td>
                    </tr>
                </table>
            </div>
        </div>
    @endforeach
</body>
</html>
