<?php

namespace App\Support;

use RuntimeException;
use ZipArchive;

/**
 * Generator dokumen Word (.docx) resmi untuk Surat Peringatan (F4, Arial 12pt, spasi 1.15)
 * dengan kop header & footer penuh selebar halaman.
 */
class WarningLetterDocx
{
    private const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    private const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    private const WP_NS = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
    private const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
    private const PIC_NS = 'http://schemas.openxmlformats.org/drawingml/2006/picture';

    // F4: 215mm x 330mm dalam twips (1 mm ≈ 56.6929 twips) & EMU (1 mm = 36000 EMU)
    private const PAGE_WIDTH_TWIPS = 12189;
    private const PAGE_HEIGHT_TWIPS = 18709;
    private const PAGE_WIDTH_EMU = 7740000;
    private const MARGIN_SIDE_TWIPS = 1656; // 1.15 inch (2.92 cm) sesuai template
    private const CONTENT_WIDTH_TWIPS = 8877; // 12189 - (1656 * 2)

    public static function generate(array $data): string
    {
        $tmpFile = tempnam(sys_get_temp_dir(), 'sp_docx_');
        if ($tmpFile === false) {
            throw new RuntimeException('Gagal membuat file sementara untuk dokumen Word.');
        }

        $zip = new ZipArchive();
        if ($zip->open($tmpFile, ZipArchive::OVERWRITE | ZipArchive::CREATE) !== true) {
            @unlink($tmpFile);
            throw new RuntimeException('Gagal membuka arsip .docx.');
        }

        $headerPath = public_path('images/surat-header-imma.png');
        $footerPath = public_path('images/surat-footer-imma.png');
        $hasHeader = is_file($headerPath);
        $hasFooter = is_file($footerPath);

        $zip->addFromString('[Content_Types].xml', self::contentTypesXml($hasHeader, $hasFooter));
        $zip->addFromString('_rels/.rels', self::rootRelsXml());
        $zip->addFromString('word/_rels/document.xml.rels', self::documentRelsXml($hasHeader, $hasFooter));
        $zip->addFromString('word/styles.xml', self::stylesXml());

        if ($hasHeader) {
            $zip->addFile($headerPath, 'word/media/header.png');
            $zip->addFromString('word/_rels/header1.xml.rels', self::mediaRelXml('header.png'));
            $zip->addFromString('word/header1.xml', self::imageHeaderFooterXml($headerPath, true));
        }

        if ($hasFooter) {
            $zip->addFile($footerPath, 'word/media/footer.png');
            $zip->addFromString('word/_rels/footer1.xml.rels', self::mediaRelXml('footer.png'));
            $zip->addFromString('word/footer1.xml', self::imageHeaderFooterXml($footerPath, false));
        }

        $zip->addFromString('word/document.xml', self::documentXml($data, $hasHeader, $hasFooter));
        $zip->close();

        $binary = (string) file_get_contents($tmpFile);
        @unlink($tmpFile);

        return $binary;
    }

    private static function esc(string $text): string
    {
        return htmlspecialchars($text, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    private static function contentTypesXml(bool $hasHeader, bool $hasFooter): string
    {
        $extra = '';
        if ($hasHeader) {
            $extra .= '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>';
        }
        if ($hasFooter) {
            $extra .= '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>';
        }

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Default Extension="png" ContentType="image/png"/>'
            . '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
            . '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
            . $extra
            . '</Types>';
    }

    private static function rootRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
            . '</Relationships>';
    }

    private static function documentRelsXml(bool $hasHeader, bool $hasFooter): string
    {
        $rels = '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
        if ($hasHeader) {
            $rels .= '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>';
        }
        if ($hasFooter) {
            $rels .= '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>';
        }

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . $rels
            . '</Relationships>';
    }

    private static function mediaRelXml(string $target): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' . $target . '"/>'
            . '</Relationships>';
    }

    private static function stylesXml(): string
    {
        $w = self::W_NS;
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<w:styles xmlns:w="' . $w . '">'
            . '<w:docDefaults>'
            . '<w:rPrDefault><w:rPr>'
            . '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'
            . '<w:sz w:val="24"/><w:szCs w:val="24"/>'
            . '<w:color w:val="111827"/>'
            . '</w:rPr></w:rPrDefault>'
            . '<w:pPrDefault><w:pPr>'
            . '<w:spacing w:before="0" w:after="80" w:line="360" w:lineRule="auto"/>'
            . '</w:pPr></w:pPrDefault>'
            . '</w:docDefaults>'
            . '<w:style w:type="paragraph" w:default="1" w:styleId="Normal">'
            . '<w:name w:val="Normal"/>'
            . '<w:qFormat/>'
            . '</w:style>'
            . '</w:styles>';
    }

    private static function imageHeaderFooterXml(string $imagePath, bool $isHeader): string
    {
        $info = @getimagesize($imagePath);
        $imgW = ($info && $info[0] > 0) ? (int) $info[0] : 1200;
        $imgH = ($info && $info[1] > 0) ? (int) $info[1] : 220;
        $cx = self::PAGE_WIDTH_EMU;
        $cy = (int) round(($imgH / $imgW) * $cx);

        $tag = $isHeader ? 'hdr' : 'ftr';
        $alignV = $isHeader ? 'top' : 'bottom';
        $docPrId = $isHeader ? 1 : 2;
        $name = $isHeader ? 'Kop Header' : 'Kop Footer';

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<w:' . $tag . ' xmlns:w="' . self::W_NS . '" xmlns:r="' . self::R_NS . '" xmlns:wp="' . self::WP_NS . '" xmlns:a="' . self::A_NS . '" xmlns:pic="' . self::PIC_NS . '">'
            . '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>'
            . '<w:r><w:drawing>'
            . '<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1">'
            . '<wp:simplePos x="0" y="0"/>'
            . '<wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH>'
            . '<wp:positionV relativeFrom="page"><wp:align>' . $alignV . '</wp:align></wp:positionV>'
            . '<wp:extent cx="' . $cx . '" cy="' . $cy . '"/>'
            . '<wp:effectExtent l="0" t="0" r="0" b="0"/>'
            . '<wp:wrapNone/>'
            . '<wp:docPr id="' . $docPrId . '" name="' . $name . '"/>'
            . '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>'
            . '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
            . '<pic:pic>'
            . '<pic:nvPicPr><pic:cNvPr id="' . $docPrId . '" name="' . $name . '"/><pic:cNvPicPr/></pic:nvPicPr>'
            . '<pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
            . '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' . $cx . '" cy="' . $cy . '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'
            . '</pic:pic>'
            . '</a:graphicData></a:graphic>'
            . '</wp:anchor>'
            . '</w:drawing></w:r></w:p></w:' . $tag . '>';
    }

    private static function run(string $text, bool $bold = false, int $sz = 24, string $color = '111827'): string
    {
        $rPr = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'
            . ($bold ? '<w:b/><w:bCs/>' : '')
            . '<w:sz w:val="' . $sz . '"/><w:szCs w:val="' . $sz . '"/>'
            . '<w:color w:val="' . $color . '"/>';

        return '<w:r><w:rPr>' . $rPr . '</w:rPr><w:t xml:space="preserve">' . self::esc($text) . '</w:t></w:r>';
    }

    private static function paragraph(string $runsXml, array $opts = []): string
    {
        $jc = $opts['jc'] ?? null;
        $indent = $opts['indent'] ?? 0;
        $before = $opts['before'] ?? 0;
        $after = $opts['after'] ?? 80;
        $line = $opts['line'] ?? 360;

        $pPr = '<w:spacing w:before="' . $before . '" w:after="' . $after . '" w:line="' . $line . '" w:lineRule="auto"/>';
        if ($indent > 0) {
            $pPr .= '<w:ind w:firstLine="' . $indent . '"/>';
        }
        if ($jc) {
            $pPr .= '<w:jc w:val="' . $jc . '"/>';
        }

        return '<w:p><w:pPr>' . $pPr . '</w:pPr>' . $runsXml . '</w:p>';
    }

    private static function metaTableXml(array $letter): string
    {
        $rows = [
            ['No.', ':', (string) ($letter['nomor_surat'] ?? '-'), false],
            ['Lamp', ':', '-', false],
            ['H a l', ':', 'Peringatan Tingkat ' . ($letter['sp_roman'] ?? 'I'), true],
        ];

        $trXml = '';
        foreach ($rows as [$label, $colon, $val, $isBold]) {
            $trXml .= '<w:tr>'
                . '<w:tc><w:tcPr><w:tcW w:w="950" w:type="dxa"/></w:tcPr>' . self::paragraph(self::run($label), ['after' => 20]) . '</w:tc>'
                . '<w:tc><w:tcPr><w:tcW w:w="220" w:type="dxa"/></w:tcPr>' . self::paragraph(self::run($colon), ['after' => 20]) . '</w:tc>'
                . '<w:tc><w:tcPr><w:tcW w:w="7707" w:type="dxa"/></w:tcPr>' . self::paragraph(self::run($val, $isBold), ['after' => 20]) . '</w:tc>'
                . '</w:tr>';
        }

        return '<w:tbl><w:tblPr><w:tblW w:w="' . self::CONTENT_WIDTH_TWIPS . '" w:type="dxa"/>'
            . '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>'
            . '<w:tblCellMar><w:top w:w="15" w:type="dxa"/><w:bottom w:w="15" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tblCellMar>'
            . '</w:tblPr>' . $trXml . '</w:tbl>';
    }

    private static function violationTableXml(array $reasons): string
    {
        $colWidths = [1700, 1700, 3427, 2050];
        $headers = ['Aspek', 'Tgl Kejadian', 'Jenis Pelanggaran', 'Pengurangan Poin'];

        $headerCells = '';
        foreach ($headers as $idx => $title) {
            $headerCells .= '<w:tc><w:tcPr><w:tcW w:w="' . $colWidths[$idx] . '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>'
                . self::paragraph(self::run($title, true, 24), ['jc' => 'center', 'after' => 0, 'before' => 0, 'line' => 240])
                . '</w:tc>';
        }
        $rowsXml = '<w:tr>' . $headerCells . '</w:tr>';

        if (empty($reasons)) {
            $rowsXml .= '<w:tr><w:tc><w:tcPr><w:tcW w:w="' . self::CONTENT_WIDTH_TWIPS . '" w:type="dxa"/><w:gridSpan w:val="4"/><w:vAlign w:val="center"/></w:tcPr>'
                . self::paragraph(self::run('Pelanggaran tata tertib sekolah', false, 24), ['jc' => 'center', 'after' => 0, 'before' => 0, 'line' => 240])
                . '</w:tc></w:tr>';
        } else {
            foreach ($reasons as $item) {
                $aspect = (string) ($item['aspect_label'] ?? '-');
                $date = (string) ($item['date_formatted'] ?? '-');
                $label = (string) ($item['label'] ?? '-');
                $points = (int) ($item['points'] ?? 0) . ' poin';

                $descXml = self::paragraph(self::run($label, false, 24), ['after' => 0, 'before' => 0, 'line' => 240]);

                $rowsXml .= '<w:tr>'
                    . '<w:tc><w:tcPr><w:tcW w:w="' . $colWidths[0] . '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' . self::paragraph(self::run($aspect, true, 24), ['jc' => 'center', 'after' => 0, 'before' => 0, 'line' => 240]) . '</w:tc>'
                    . '<w:tc><w:tcPr><w:tcW w:w="' . $colWidths[1] . '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' . self::paragraph(self::run($date, false, 24), ['jc' => 'center', 'after' => 0, 'before' => 0, 'line' => 240]) . '</w:tc>'
                    . '<w:tc><w:tcPr><w:tcW w:w="' . $colWidths[2] . '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' . $descXml . '</w:tc>'
                    . '<w:tc><w:tcPr><w:tcW w:w="' . $colWidths[3] . '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' . self::paragraph(self::run($points, false, 24), ['jc' => 'center', 'after' => 0, 'before' => 0, 'line' => 240]) . '</w:tc>'
                    . '</w:tr>';
            }
        }

        return '<w:tbl><w:tblPr><w:tblW w:w="' . self::CONTENT_WIDTH_TWIPS . '" w:type="dxa"/>'
            . '<w:tblBorders>'
            . '<w:top w:val="single" w:sz="6" w:space="0" w:color="111827"/>'
            . '<w:left w:val="single" w:sz="6" w:space="0" w:color="111827"/>'
            . '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="111827"/>'
            . '<w:right w:val="single" w:sz="6" w:space="0" w:color="111827"/>'
            . '<w:insideH w:val="single" w:sz="6" w:space="0" w:color="111827"/>'
            . '<w:insideV w:val="single" w:sz="6" w:space="0" w:color="111827"/>'
            . '</w:tblBorders>'
            . '<w:tblCellMar><w:top w:w="15" w:type="dxa"/><w:bottom w:w="15" w:type="dxa"/><w:left w:w="70" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar>'
            . '</w:tblPr>' . $rowsXml . '</w:tbl>';
    }

    private static function signatureTableXml(): string
    {
        $leftW = 5600;
        $rightW = self::CONTENT_WIDTH_TWIPS - $leftW;

        $rightCell = self::paragraph(self::run('Kepala Satuan Pendidikan,'), ['after' => 60, 'line' => 240])
            . self::paragraph('', ['after' => 60, 'line' => 240])
            . self::paragraph('', ['after' => 60, 'line' => 240])
            . self::paragraph('', ['after' => 60, 'line' => 240])
            . self::paragraph('', ['after' => 60, 'line' => 240])
            . self::paragraph(self::run('Siaw Leng, S.T., M.Si.', true), ['after' => 0, 'line' => 240]);

        return '<w:tbl><w:tblPr><w:tblW w:w="' . self::CONTENT_WIDTH_TWIPS . '" w:type="dxa"/>'
            . '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>'
            . '</w:tblPr><w:tr><w:trPr><w:cantSplit/></w:trPr>'
            . '<w:tc><w:tcPr><w:tcW w:w="' . $leftW . '" w:type="dxa"/></w:tcPr>' . self::paragraph('', ['after' => 0, 'line' => 240]) . '</w:tc>'
            . '<w:tc><w:tcPr><w:tcW w:w="' . $rightW . '" w:type="dxa"/></w:tcPr>' . $rightCell . '</w:tc>'
            . '</w:tr></w:tbl>';
    }

    private static function documentXml(array $data, bool $hasHeader, bool $hasFooter): string
    {
        $letter = $data['letter'] ?? [];
        $student = $data['student'] ?? [];
        $reasons = $data['reasons'] ?? [];
        $generatedAt = (string) ($data['generatedAt'] ?? now()->locale('id')->translatedFormat('d F Y'));

        $body = '';
        $body .= self::paragraph(self::run('Pontianak, ' . $generatedAt), ['jc' => 'right', 'after' => 60]);
        $body .= self::metaTableXml($letter);

        $body .= self::paragraph(self::run('Kepada'), ['before' => 80, 'after' => 20]);
        $body .= self::paragraph(self::run((string) ($student['name'] ?? '-')), ['after' => 20]);
        $body .= self::paragraph(self::run('Kelas ' . ($student['classroom'] ?? '-')), ['after' => 20]);
        $body .= self::paragraph(self::run('Di SMA Kristen Immanuel Pontianak unit Reguler'), ['after' => 100]);

        $body .= self::paragraph(self::run('Dengan Hormat,'), ['after' => 80]);

        $customNarrative = trim((string) ($letter['custom_narrative'] ?? ''));
        if ($customNarrative !== '') {
            foreach (preg_split('/\r\n|\r|\n/', $customNarrative) as $para) {
                $para = trim((string) $para);
                if ($para !== '') {
                    $body .= self::paragraph(self::run($para), ['jc' => 'both', 'indent' => 567, 'after' => 80]);
                }
            }
        } else {
            $body .= self::paragraph(self::run('Sehubungan dengan pelanggaran tata tertib pada:'), ['indent' => 567, 'after' => 60]);
            $body .= self::violationTableXml($reasons);

            $runs = self::run('Berdasarkan ketentuan dalam Tata Tertib Siswa dan Laporan Skor Siswa, dengan ini kami informasikan bahwa skor perilaku saudara tersisa ')
                . self::run(((int) ($student['points_left'] ?? 100)) . ' poin', true)
                . self::run(' dari total 100 poin. ');

            if (!empty($letter['include_prev_sp']) && (int) ($letter['sp_level'] ?? 1) > 1) {
                $runs .= self::run('Dengan catatan telah diberi ')
                    . self::run('Peringatan Tingkat ' . ($letter['prev_roman'] ?? 'I'), true)
                    . self::run(' sebelumnya. ');
            }

            $runs .= self::run('Oleh karena itu, sekolah menyampaikan ')
                . self::run('Peringatan Tingkat ' . ($letter['sp_roman'] ?? 'I'), true)
                . self::run(' kepada saudara. Surat peringatan ini berlaku sejak tanggal ditetapkan dan berakhir dalam jangka ')
                . self::run((string) ($letter['validity_duration_text'] ?? '1 (satu) semester'), true)
                . self::run('.');

            $body .= self::paragraph($runs, ['jc' => 'both', 'indent' => 567, 'before' => 200, 'after' => 80]);

            $body .= self::paragraph(
                self::run('Apabila di kemudian hari saudara kembali melakukan pelanggaran terhadap tata tertib, sekolah akan memberlakukan tindakan sesuai ketentuan yang berlaku. Demikian kami sampaikan Surat Peringatan ini. Atas perhatian dan kerja sama saudara, kami ucapkan terima kasih.'),
                ['jc' => 'both', 'indent' => 567, 'after' => 80]
            );
        }

        $body .= self::signatureTableXml();

        $hdrRef = $hasHeader ? '<w:headerReference w:type="default" r:id="rId2"/>' : '';
        $ftrRef = $hasFooter ? '<w:footerReference w:type="default" r:id="rId3"/>' : '';

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<w:document xmlns:w="' . self::W_NS . '" xmlns:r="' . self::R_NS . '">'
            . '<w:body>'
            . $body
            . '<w:sectPr>'
            . $hdrRef
            . $ftrRef
            . '<w:pgSz w:w="' . self::PAGE_WIDTH_TWIPS . '" w:h="' . self::PAGE_HEIGHT_TWIPS . '"/>'
            . '<w:pgMar w:top="2380" w:right="' . self::MARGIN_SIDE_TWIPS . '" w:bottom="1850" w:left="' . self::MARGIN_SIDE_TWIPS . '" w:header="0" w:footer="0" w:gutter="0"/>'
            . '</w:sectPr>'
            . '</w:body>'
            . '</w:document>';
    }
}
