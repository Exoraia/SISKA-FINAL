<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Surat Pemanggilan Orang Tua - {{ $student['name'] }}</title>
    <style>
        @page {
            size: 215mm 330mm;
            margin: 10mm 18mm 10mm 18mm;
        }
        * { box-sizing: border-box; }
        body {
            font-family: 'Times New Roman', Times, serif;
            font-size: 12pt;
            line-height: 1.55;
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
            padding: 10mm 18mm 10mm 18mm;
            box-shadow: 0 4px 18px rgba(0,0,0,0.12);
            display: flex;
            flex-direction: column;
            justify-content: space-between;
        }
        .kop-img {
            width: 100%;
            height: auto;
            display: block;
            margin-bottom: 10px;
        }
        .footer-img {
            width: 100%;
            height: auto;
            display: block;
            margin-top: 14px;
        }
        .top-row {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 20px;
        }
        .meta-table {
            border-collapse: collapse;
        }
        .meta-table td {
            padding: 1px 0;
            vertical-align: top;
        }
        .meta-label { width: 68px; }
        .meta-colon { width: 14px; }
        .addressee {
            margin-bottom: 20px;
        }
        .addressee p { margin: 0; }
        .body-text p {
            margin: 0 0 12px;
            text-align: justify;
        }
        .schedule-table {
            border-collapse: collapse;
            margin: 10px 0 16px;
        }
        .schedule-table td {
            padding: 2px 0;
            vertical-align: top;
        }
        .sch-label { width: 145px; }
        .sch-colon { width: 14px; }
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
                width: 100%;
                min-height: 310mm;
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
            <strong>Surat Pemanggilan Orang Tua (Ukuran F4)</strong> — {{ $student['name'] }} ({{ $student['classroom'] }})
        </div>
        <div>
            <a href="javascript:window.close()">Tutup</a>
            <button onclick="window.print()">Cetak / Simpan PDF (F4)</button>
        </div>
    </div>

    <div class="sheet">
        <div>
            <img src="{{ asset('images/surat-header-imma.png') }}" alt="Kop SMA Kristen Immanuel" class="kop-img">

            <div class="top-row">
                <table class="meta-table">
                    <tr>
                        <td class="meta-label">Nomor</td>
                        <td class="meta-colon">:</td>
                        <td>{{ $letter['nomor_surat'] }}</td>
                    </tr>
                    <tr>
                        <td class="meta-label">Lamp</td>
                        <td class="meta-colon">:</td>
                        <td>-</td>
                    </tr>
                    <tr>
                        <td class="meta-label">Perihal</td>
                        <td class="meta-colon">:</td>
                        <td><strong>Pemanggilan Orang Tua</strong></td>
                    </tr>
                </table>
                <div>Pontianak, {{ $generatedAt }}</div>
            </div>

            <div class="addressee">
                <p>Yth. Orang Tua/Wali {{ $student['name'] }}</p>
                <p>Di</p>
                <p style="padding-left: 14px;">Tempat</p>
            </div>

            <div class="body-text">
                <p>Dengan Hormat,</p>
                <p>
                    Kami mengharapkan Bapak/Ibu yang bersangkutan dapat meluangkan waktu untuk datang di SMA Kristen Immanuel pada:
                </p>

                <table class="schedule-table">
                    <tr>
                        <td class="sch-label">Hari, tanggal</td>
                        <td class="sch-colon">:</td>
                        <td>{{ $letter['call_date_formatted'] }}</td>
                    </tr>
                    <tr>
                        <td class="sch-label">Waktu</td>
                        <td class="sch-colon">:</td>
                        <td>{{ $letter['call_time'] }}</td>
                    </tr>
                    <tr>
                        <td class="sch-label">Tempat</td>
                        <td class="sch-colon">:</td>
                        <td>{{ $letter['call_place'] }}</td>
                    </tr>
                    <tr>
                        <td class="sch-label">Guru yang ditemui</td>
                        <td class="sch-colon">:</td>
                        <td>{{ $letter['teacher_to_meet'] }}</td>
                    </tr>
                </table>

                @if(!empty($letter['custom_narrative']))
                    @foreach(preg_split('/\r\n|\r|\n/', $letter['custom_narrative']) as $para)
                        @if(trim($para) !== '')
                            <p>{{ $para }}</p>
                        @endif
                    @endforeach
                @else
                    <p>
                        Demikian surat ini kami sampaikan. Atas perhatian Bapak/Ibu, kami mengucapkan terima kasih.
                    </p>
                @endif
            </div>

            <div class="signature-wrap">
                <div class="signature-box">
                    Kepala Satuan Pendidikan
                    <div class="sig-space"></div>
                    <strong>Siaw Leng, S.T., M.Si.</strong>
                </div>
            </div>
        </div>

        <img src="{{ asset('images/surat-footer-imma.png') }}" alt="Footer SMA Kristen Immanuel" class="footer-img">
    </div>
</body>
</html>
