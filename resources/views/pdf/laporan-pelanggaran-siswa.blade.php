<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Laporan Pelanggaran Siswa - {{ $student['name'] }}</title>
    <style>
        * {
            box-sizing: border-box;
        }
        body {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 11px;
            color: #111827;
            margin: 0;
            padding: 20px 28px;
            background: #ffffff;
        }
        .no-print {
            display: flex;
            justify-content: flex-end;
            gap: 8px;
            margin-bottom: 14px;
            padding-bottom: 10px;
            border-bottom: 1px solid #e5e7eb;
        }
        .btn-print {
            background: #1d4ed8;
            color: #ffffff;
            border: none;
            padding: 7px 14px;
            border-radius: 6px;
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
        }
        .btn-close {
            background: #f3f4f6;
            color: #374151;
            border: 1px solid #d1d5db;
            padding: 7px 14px;
            border-radius: 6px;
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
        }
        .header {
            text-align: center;
            border-bottom: 2px solid #111827;
            padding-bottom: 10px;
            margin-bottom: 16px;
        }
        .header h1 {
            margin: 0;
            font-size: 15px;
            text-transform: uppercase;
            letter-spacing: 0.4px;
        }
        .header p {
            margin: 3px 0 0;
            font-size: 10px;
            color: #4b5563;
        }
        .meta-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .meta-grid td {
            padding: 3px 6px;
            font-size: 11px;
            vertical-align: top;
        }
        .meta-label {
            width: 130px;
            color: #4b5563;
            font-weight: 700;
        }
        .summary-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
        }
        .summary-table td {
            width: 25%;
            border: 1px solid #d1d5db;
            padding: 8px 10px;
            background: #f9fafb;
        }
        .summary-title {
            font-size: 9px;
            text-transform: uppercase;
            color: #6b7280;
            font-weight: 700;
            margin-bottom: 3px;
        }
        .summary-value {
            font-size: 13px;
            font-weight: 700;
            color: #111827;
        }
        .summary-danger {
            color: #b91c1c;
        }
        .section-title {
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            margin: 0 0 8px;
            color: #111827;
        }
        .data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
        }
        .data-table th,
        .data-table td {
            border: 1px solid #d1d5db;
            padding: 6px 8px;
            text-align: left;
            vertical-align: top;
            font-size: 10.5px;
        }
        .data-table th {
            background: #f3f4f6;
            font-weight: 700;
            color: #1f2937;
        }
        .badge {
            display: inline-block;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 9.5px;
            font-weight: 700;
            border: 1px solid #d1d5db;
            background: #f9fafb;
            color: #374151;
        }
        .text-danger {
            color: #b91c1c;
            font-weight: 700;
        }
        .signature-wrap {
            width: 100%;
            margin-top: 24px;
            border-collapse: collapse;
        }
        .signature-wrap td {
            width: 50%;
            text-align: center;
            vertical-align: top;
            font-size: 10.5px;
            padding: 4px 12px;
        }
        .signature-space {
            height: 58px;
        }
        @media print {
            body {
                padding: 0;
            }
            .no-print {
                display: none !important;
            }
        }
    </style>
</head>
<body>
    <div class="no-print">
        <button type="button" class="btn-print" onclick="window.print()">Cetak / Simpan PDF</button>
        <button type="button" class="btn-close" onclick="window.close()">Tutup</button>
    </div>

    <div class="header" style="display:flex; align-items:center; gap:14px; border-bottom:3px double #111827; padding-bottom:10px; margin-bottom:12px;">
        <img src="{{ asset('images/kop-immanuel.png') }}" alt="Logo SMA Kristen Immanuel" style="width:66px; height:auto; object-fit:contain; flex-shrink:0;">
        <div style="flex:1; text-align:center; line-height:1.25;">
            <p style="font-size:10.5px; font-weight:bold; margin:0; text-transform:uppercase; color:#111827;">YAYASAN GEREJA PROTESTAN KAMPUNG BALI - PONTIANAK</p>
            <h1 style="margin:2px 0; font-size:18px; font-weight:bold; text-transform:uppercase; color:#111827;">{{ $schoolName ?? 'SMA KRISTEN IMMANUEL' }}</h1>
            <p style="font-size:10.5px; font-weight:bold; margin:1px 0; color:#111827;">&ldquo;AKREDITASI A&rdquo;</p>
            <p style="font-size:10px; font-weight:bold; margin:1px 0; color:#111827;">Jalan Letjen Sutoyo Tel (0561) 732594 Fax: (0561) 737045</p>
            <p style="font-size:10px; font-weight:bold; margin:1px 0; color:#111827;">Email: sma@ski.sch.id, website: ski.sch.id</p>
            <p style="font-size:10.5px; font-weight:bold; margin:2px 0 0; text-transform:uppercase; color:#111827;">PONTIANAK</p>
        </div>
    </div>
    <div style="text-align:center; margin-bottom:14px;">
        <h2 style="margin:0; font-size:13px; font-weight:bold; text-transform:uppercase;">Laporan Catatan Kedisiplinan &amp; Pelanggaran Siswa</h2>
        <p style="margin:3px 0 0; font-size:10.5px; color:#4b5563;">Tahun Ajaran {{ $academicYear }} - {{ $semester }}</p>
    </div>

    <table class="meta-grid">
        <tr>
            <td class="meta-label">Nama Siswa</td>
            <td>: <strong>{{ $student['name'] }}</strong></td>
            <td class="meta-label">Kelas</td>
            <td>: {{ $student['classroom'] }}</td>
        </tr>
        <tr>
            <td class="meta-label">NIS</td>
            <td>: {{ $student['nis'] }}</td>
            <td class="meta-label">Wali Kelas</td>
            <td>: {{ $waliKelasName }}</td>
        </tr>
        <tr>
            <td class="meta-label">Tanggal Cetak</td>
            <td>: {{ $generatedAt }}</td>
            <td class="meta-label">Periode</td>
            <td>: {{ $academicYear }} ({{ $semester }})</td>
        </tr>
    </table>

    <table class="summary-table">
        <tr>
            <td>
                <div class="summary-title">Modal Awal</div>
                <div class="summary-value">{{ $student['initial_points'] }} Poin</div>
            </td>
            <td>
                <div class="summary-title">Total Pengurangan Poin</div>
                <div class="summary-value summary-danger">
                    {{ $student['total_deduction'] > 0 ? '-' . $student['total_deduction'] : '0' }} Poin
                </div>
                @if(($student['total_deduction'] ?? 0) > 0)
                    <div style="font-size:9px; color:#6b7280; margin-top:3px;">
                        Pelanggaran: -{{ $student['deductions']['mapel'] ?? 0 }} |
                        Alpa: -{{ $student['deductions']['alpha'] ?? 0 }} |
                        Terlambat: -{{ $student['deductions']['late'] ?? 0 }}
                    </div>
                @endif
            </td>
            <td>
                <div class="summary-title">Sisa Poin</div>
                <div class="summary-value">{{ $student['remaining_points'] }} Poin</div>
            </td>
            <td>
                <div class="summary-title">Status Tahapan SP</div>
                <div class="summary-value">{{ $student['sp_label'] }}</div>
            </td>
        </tr>
    </table>

    <div class="section-title">Daftar Catatan Pengurangan Poin Aktif ({{ count($violations) }} Catatan)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width:5%; text-align:center;">No</th>
                <th style="width:15%;">Tanggal</th>
                <th>Pelanggaran &amp; Keterangan</th>
                <th style="width:15%;">Kategori</th>
                <th style="width:17%;">Masa Berlaku</th>
                <th style="width:10%; text-align:right;">Poin</th>
            </tr>
        </thead>
        <tbody>
            @forelse($violations as $idx => $v)
                <tr>
                    <td style="text-align:center;">{{ $idx + 1 }}</td>
                    <td>{{ $v['date_formatted'] }}</td>
                    <td>
                        <strong>{{ $v['type'] }}</strong>
                        @if(!empty($v['description']))
                            <br><span style="color:#4b5563;">Keterangan: {{ $v['description'] }}</span>
                        @endif
                    </td>
                    <td><span class="badge">{{ $v['category_label'] }}</span></td>
                    <td>{{ $v['validity_label'] }}</td>
                    <td style="text-align:right;" class="text-danger">-{{ $v['points'] }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="6" style="text-align:center; color:#4b5563; padding:14px;">
                        Tidak ada catatan pelanggaran aktif pada periode ini.
                    </td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <table class="signature-wrap" style="break-inside: avoid; page-break-inside: avoid;">
        <tr>
            <td>
                Mengetahui,<br>
                Orang Tua / Wali Murid
                <div class="signature-space"></div>
                <strong>( __________________________ )</strong>
            </td>
            <td>
                Wali Kelas {{ $student['classroom'] }}
                <div class="signature-space"></div>
                <strong><u>{{ $waliKelasName }}</u></strong>
            </td>
        </tr>
    </table>

    <script>
        window.addEventListener('load', function () {
            window.print();
        });
    </script>
</body>
</html>

