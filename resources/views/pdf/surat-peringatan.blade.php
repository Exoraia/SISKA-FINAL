<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Surat Peringatan Tingkat {{ $letter['sp_roman'] }} - {{ $student['name'] }}</title>
    <style>
        @page {
            size: 215mm 330mm;
            margin: 0;
        }
        * { box-sizing: border-box; }
        body {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 12pt;
            line-height: 1.5;
            color: #111827;
            margin: 0;
            padding: 0;
            background: #e5e7eb;
        }
        .toolbar {
            background: #1e293b;
            color: #fff;
            padding: 12px 24px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            position: sticky;
            top: 0;
            z-index: 50;
            font-family: Arial, Helvetica, sans-serif;
            font-size: 12px;
        }
        .toolbar button {
            background: #4f46e5;
            color: #fff;
            border: 0;
            padding: 8px 16px;
            border-radius: 8px;
            font-weight: bold;
            cursor: pointer;
        }
        .toolbar a {
            color: #cbd5e1;
            text-decoration: none;
            margin-right: 12px;
        }
        .sheet {
            background: #ffffff;
            width: 215mm;
            min-height: 330mm;
            margin: 18px auto;
            padding: 0;
            box-shadow: 0 4px 18px rgba(0,0,0,0.12);
            display: flex;
            flex-direction: column;
            justify-content: space-between;
        }
        .kop-img {
            width: 100%;
            height: auto;
            display: block;
            margin: 0;
        }
        .letter-content {
            padding: 6mm 29.2mm 8mm 29.2mm;
        }
        .footer-img {
            width: 100%;
            height: auto;
            display: block;
            margin: 0;
        }
        .date-right {
            text-align: right;
            margin-bottom: 6px;
        }
        .meta-table {
            border-collapse: collapse;
            margin-bottom: 18px;
        }
        .meta-table td {
            padding: 1px 0;
            vertical-align: top;
        }
        .meta-label { width: 65px; }
        .meta-colon { width: 14px; }
        .addressee {
            margin-bottom: 18px;
        }
        .addressee p { margin: 0; }
        .body-text p {
            margin: 0 0 12px;
            text-align: justify;
        }
        .body-text .indent {
            text-indent: 36px;
        }
        .violation-table {
            width: 100%;
            border-collapse: collapse;
            margin: 10px 0 14px;
            font-size: 12pt;
            line-height: 1.5;
        }
        .violation-table th,
        .violation-table td {
            border: 1px solid #111827;
            padding: 6px 8px;
            vertical-align: middle;
        }
        .violation-table th {
            font-weight: bold;
            text-align: center;
        }
        .signature-wrap {
            margin-top: 28px;
            display: flex;
            justify-content: flex-end;
        }
        .signature-box {
            width: 240px;
            text-align: left;
        }
        .sig-space {
            height: 76px;
        }
        @media print {
            body { background: #fff; }
            .toolbar { display: none !important; }
            .sheet {
                width: 215mm;
                min-height: 330mm;
                margin: 0;
                padding: 0;
                box-shadow: none;
            }
        }
    </style>
</head>
<body>
    <div class="toolbar">
        <div>
            <strong>Surat Peringatan Tingkat {{ $letter['sp_roman'] }} (Ukuran F4)</strong> — {{ $student['name'] }} ({{ $student['classroom'] }})
        </div>
        <div>
            <a href="javascript:window.close()">Tutup</a>
            <button onclick="window.print()">Cetak / Simpan PDF (F4)</button>
        </div>
    </div>

    <div class="sheet">
        <div>
            <img src="{{ asset('images/surat-header-imma.png') }}" alt="Kop SMA Kristen Immanuel" class="kop-img">

            <div class="letter-content">
                <div class="date-right">Pontianak, {{ $generatedAt }}</div>

            <table class="meta-table">
                <tr>
                    <td class="meta-label">No.</td>
                    <td class="meta-colon">:</td>
                    <td>{{ $letter['nomor_surat'] }}</td>
                </tr>
                <tr>
                    <td class="meta-label">Lamp</td>
                    <td class="meta-colon">:</td>
                    <td>-</td>
                </tr>
                <tr>
                    <td class="meta-label">H a l</td>
                    <td class="meta-colon">:</td>
                    <td><strong>Peringatan Tingkat {{ $letter['sp_roman'] }}</strong></td>
                </tr>
            </table>

            <div class="addressee">
                <p>Kepada</p>
                <p>{{ $student['name'] }}</p>
                <p>Kelas {{ $student['classroom'] }}</p>
                <p>Di SMA Kristen Immanuel Pontianak unit Reguler</p>
            </div>

            <div class="body-text">
                <p>Dengan Hormat,</p>

                @if(!empty($letter['custom_narrative']))
                    @foreach(preg_split('/\r\n|\r|\n/', $letter['custom_narrative']) as $para)
                        @if(trim($para) !== '')
                            <p class="indent">{{ $para }}</p>
                        @endif
                    @endforeach
                @else
                    <p class="indent">
                        Sehubungan dengan pelanggaran tata tertib pada:
                    </p>

                    <table class="violation-table">
                        <thead>
                            <tr>
                                <th style="width: 18%;">Aspek</th>
                                <th style="width: 18%;">Tgl Kejadian</th>
                                <th>Jenis Pelanggaran</th>
                                <th style="width: 18%;">Pengurangan Poin</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($reasons as $item)
                                <tr>
                                    <td>{{ $item['aspect_label'] ?? '-' }}</td>
                                    <td style="text-align: center; white-space: nowrap;">{{ $item['date_formatted'] ?? '-' }}</td>
                                    <td>{{ $item['label'] ?? '-' }}</td>
                                    <td style="text-align: center; white-space: nowrap;">{{ (int) ($item['points'] ?? 0) }} poin</td>
                                </tr>
                            @empty
                                <tr>
                                    <td colspan="4" style="text-align: center;">Pelanggaran tata tertib sekolah</td>
                                </tr>
                            @endforelse
                        </tbody>
                    </table>

                    <p class="indent">
                        Berdasarkan ketentuan dalam Tata Tertib Siswa dan Laporan Skor Siswa, dengan ini kami informasikan bahwa skor perilaku saudara tersisa <strong>{{ $student['points_left'] }} poin</strong> dari total 100 poin.
                        @if(!empty($letter['include_prev_sp']) && (int) $letter['sp_level'] > 1)
                            Dengan catatan telah diberi <strong>Peringatan Tingkat {{ $letter['prev_roman'] }}</strong> sebelumnya.
                        @endif
                        Oleh karena itu, sekolah menyampaikan <strong>Peringatan Tingkat {{ $letter['sp_roman'] }}</strong> kepada saudara. Surat peringatan ini berlaku sejak tanggal ditetapkan dan berakhir dalam jangka <strong>{{ $letter['validity_duration_text'] }}</strong>.
                    </p>
                    <p class="indent">
                        Apabila di kemudian hari saudara kembali melakukan pelanggaran terhadap tata tertib, sekolah akan memberlakukan tindakan sesuai ketentuan yang berlaku. Demikian kami sampaikan Surat Peringatan ini. Atas perhatian dan kerja sama saudara, kami ucapkan terima kasih.
                    </p>
                @endif
            </div>

            <div class="signature-wrap">
                <div class="signature-box">
                    Kepala Satuan Pendidikan,
                    <div class="sig-space"></div>
                    <strong>Siaw Leng, S.T., M.Si.</strong>
                </div>
            </div>
            </div>
        </div>

        <img src="{{ asset('images/surat-footer-imma.png') }}" alt="Footer SMA Kristen Immanuel" class="footer-img">
    </div>
</body>
</html>
