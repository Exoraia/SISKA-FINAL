<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Sikap & Kedisiplinan - Kelas {{ $classroom->name }}</title>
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
        .header-kop-text .yayasan {
            font-size: 11px;
            font-weight: bold;
            margin: 0;
            text-transform: uppercase;
        }
        .header-kop-text h1 {
            margin: 2px 0;
            font-size: 20px;
            font-weight: bold;
            letter-spacing: 0.5px;
            text-transform: uppercase;
            color: #111827;
        }
        .header-kop-text .akreditasi {
            margin: 1px 0;
            font-size: 11px;
            font-weight: bold;
        }
        .header-kop-text .alamat {
            margin: 1px 0;
            font-size: 10.5px;
            font-weight: bold;
        }
        .header-kop-text .kota {
            margin: 2px 0 0;
            font-size: 11px;
            font-weight: bold;
            text-transform: uppercase;
        }
        .doc-title {
            text-align: center;
            margin-bottom: 14px;
        }
        .doc-title h2 {
            margin: 0;
            font-size: 13px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .doc-title p {
            margin: 3px 0 0;
            font-size: 11px;
            color: #4b5563;
        }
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
        .section-title {
            font-size: 12px;
            font-weight: bold;
            margin: 14px 0 6px;
            text-transform: uppercase;
        }
        .signature-block {
            break-inside: avoid;
            page-break-inside: avoid;
        }
        .sig-date {
            text-align: right;
            font-size: 12px;
            margin-top: 28px;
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
        .signatures tr, .signatures td {
            break-inside: avoid;
            page-break-inside: avoid;
        }
        .signatures td { width: 33.33%; text-align: center; vertical-align: top; padding: 0 10px; line-height: 1.5; }
        .sig-space { height: 86px; }
        @media print {
            body { background: #fff; }
            .no-print-bar { display: none !important; }
            .page {
                margin: 0;
                padding: 0;
                width: 100%;
                min-height: auto;
                box-shadow: none;
            }
        }
    </style>
</head>
<body>
    <div class="no-print-bar">
        <div>
            <strong>Laporan Sikap & Kedisiplinan Siap Cetak (Format Raport)</strong> — Kelas {{ $classroom->name }} ({{ count($students) }} Siswa)
        </div>
        <div style="display:flex; gap:8px;">
            <button onclick="window.print()">Cetak / Print Sekarang</button>
        </div>
    </div>

    @foreach($students as $st)
        @php $d = $st['discipline']; @endphp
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
                <h2>Laporan Penilaian Sikap &amp; Kedisiplinan Siswa</h2>
                <p>Kelas {{ $classroom->name }} &bull; Tahun Ajaran {{ $academic_year?->name ?? '-' }} &bull; Semester {{ $semester?->name ?? '-' }}</p>
            </div>

            <table class="meta-table">
                <tr>
                    <td style="width:15%; white-space:nowrap;"><strong>Nama Siswa</strong></td>
                    <td style="width:33%;">: {{ $st['name'] }}</td>
                    <td style="width:16%; white-space:nowrap;"><strong>Poin Sikap</strong></td>
                    <td style="width:36%;">: <strong>{{ $d['points_left'] }} / 100 Poin</strong> ({{ $d['sp_label'] ?? 'Aman / Tanpa SP' }})</td>
                </tr>
                <tr>
                    <td style="white-space:nowrap;"><strong>NIS / NISN</strong></td>
                    <td>: {{ $st['nis'] }} / {{ $st['nisn'] }}</td>
                    <td style="white-space:nowrap;"><strong>Potongan Poin</strong></td>
                    <td>: Mapel -{{ $d['deductions']['mapel'] }} | Alpa -{{ $d['deductions']['alpha'] }} | Terlambat -{{ $d['deductions']['late'] }}</td>
                </tr>
                <tr>
                    <td style="white-space:nowrap;"><strong>Kelas</strong></td>
                    <td colspan="3">: {{ $classroom->name }}</td>
                </tr>
            </table>

            <div class="section-title">A. Capaian {{ count($aspects_map) }} Aspek Sikap & Karakter</div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width:8%;">No</th>
                        <th>Aspek Penilaian Sikap</th>
                        <th style="width:32%;">Predikat Final</th>
                    </tr>
                </thead>
                <tbody>
                    @php $no = 1; @endphp
                    @foreach($st['aspects'] as $asp)
                        <tr>
                            <td>{{ $no++ }}</td>
                            <td><strong>{{ $asp['label'] }}</strong></td>
                            <td><strong>{{ $asp['predicate'] }}</strong></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>

            <div class="section-title">B. Rincian Historis Catatan Kedisiplinan ({{ count($d['reasons']) }} Catatan)</div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width:18%;">Tanggal</th>
                        <th style="width:22%;">Aspek / Kategori</th>
                        <th>Keterangan / Jenis Catatan</th>
                        <th style="width:12%;">Poin</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($d['reasons'] as $r)
                        <tr>
                            <td>{{ $r['date_formatted'] }}</td>
                            <td>{{ $r['aspect_label'] ?? 'Kedisiplinan' }}</td>
                            <td>
                                <strong>{{ $r['label'] }}</strong>
                                @if(!empty($r['notes']))
                                    <br><span style="color:#4b5563;">Catatan: {{ $r['notes'] }}</span>
                                @endif
                            </td>
                            <td>-{{ $r['points'] }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="4" style="text-align:center; color:#4b5563; padding:12px;">
                                @if(($d['points_left'] ?? 100) == 100 && !empty($st['override_reason']))
                                    Belum terdapat catatan pelanggaran formal pada sistem, namun terdapat penyesuaian evaluasi sikap oleh Wali Kelas.
                                @else
                                    Siswa mempertahankan 100 poin penuh tanpa catatan pelanggaran, alpa, maupun keterlambatan.
                                @endif
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>

            @if(!empty($st['override_reason']))
                <div class="section-title">C. Catatan Khusus Wali Kelas</div>
                <table class="data-table">
                    <tbody>
                        <tr>
                            <td style="padding:10px 12px; color:#111827;">
                                {{ $st['override_reason'] }}
                            </td>
                        </tr>
                    </tbody>
                </table>
            @endif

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

