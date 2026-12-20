const zlib = require("zlib");

const KATEGORI_LABELS = {
  private: "Private",
  sharing: "Sharing",
  belum_terjual: "Belum Terjual",
  done: "Done",
  "1bulan": "1 Bulan",
  "2bulan": "2 Bulan",
  "3bulan": "3 Bulan",
  "4bulan": "4 Bulan",
  "1tahun": "1 Tahun",
};

const STATUS_LABELS = {
  aktif: "Aktif",
  terjual: "Terjual",
  verif: "Verif",
  deactived: "Akun Bermasalah",
  ban: "Ban",
  tidak_preimum: "Tidak Premium",
  lainnya: "Lainnya",
};

/**
 * Compute standard IEEE 802.3 CRC32 checksum for ZIP entries.
 * @param {Buffer} buf
 * @returns {number}
 */
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Encode a list of { name, content } entries into a valid ZIP archive Buffer.
 * @param {Array<{name: string, content: Buffer|string}>} files
 * @returns {Buffer}
 */
function buildZipBuffer(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, "utf8");
    const rawBuf = Buffer.isBuffer(file.content) ? file.content : Buffer.from(String(file.content), "utf8");
    const compressedBuf = zlib.deflateRawSync(rawBuf);
    const checksum = crc32(rawBuf);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed: 2.0
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // compression method: deflate
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressedBuf.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, compressedBuf);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressedBuf.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk number
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressedBuf.length;
  }

  const centralSize = centralParts.reduce((acc, b) => acc + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

/**
 * Strip illegal XML 1.0 control characters and escape XML entities.
 * @param {unknown} val
 * @returns {string}
 */
function xmlEsc(val) {
  return String(val ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Convert 0-based column index to Excel column letters (e.g. 0 -> A, 25 -> Z, 26 -> AA).
 * @param {number} idx
 * @returns {string}
 */
function colLetter(idx) {
  let n = idx;
  let s = "";
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function normStatus(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function formatZoomDuration(acc) {
  const name = String(acc?.nama_akun || "").trim().toUpperCase();
  if (!/^ZOOM(?:\s|$)/.test(name)) return "-";
  const dur = acc?.durasi_zoom || (name === "ZOOM 14 HARI" ? "14_hari" : name === "ZOOM 1 BULAN" ? "1_bulan" : "");
  if (dur === "14_hari") return "14 Hari";
  if (dur === "1_bulan") return "1 Bulan";
  return "-";
}

function formatExpiredDmy(val) {
  if (!val) return "-";
  return String(val).replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3-$2-$1");
}

/**
 * Build a minimal OOXML stylesheet (style 0: data cell, style 1: bold blue header).
 * @returns {string}
 */
function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1D4ED8"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

/**
 * Build an XLSX worksheet XML string from headers and 2D cell rows.
 * @param {string[]} headers
 * @param {Array<Array<string|number|null|undefined>>} rows
 * @returns {string}
 */
function buildWorksheetXml(headers, rows) {
  const allRows = [headers, ...rows];
  const colWidths = headers.map((h) => Math.max(8, String(h).length + 3));

  for (const row of rows) {
    for (let c = 0; c < headers.length; c += 1) {
      const text = String(row[c] ?? "");
      const longestLine = text.split(/\r?\n/).reduce((m, line) => Math.max(m, line.length), 0);
      colWidths[c] = Math.min(44, Math.max(colWidths[c], longestLine + 3));
    }
  }

  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("");

  const lastCol = colLetter(headers.length - 1);
  const lastRow = allRows.length;

  const rowsXml = allRows
    .map((row, rIdx) => {
      const rowNum = rIdx + 1;
      const styleIdx = rIdx === 0 ? 1 : 0;
      const htAttr = rIdx === 0 ? ' ht="24" customHeight="1"' : "";
      const cellsXml = row
        .map((val, cIdx) => {
          const ref = `${colLetter(cIdx)}${rowNum}`;
          if (rIdx > 0 && typeof val === "number" && Number.isFinite(val)) {
            return `<c r="${ref}" s="${styleIdx}" t="n"><v>${val}</v></c>`;
          }
          const safeText = xmlEsc(val ?? "");
          const preserve = /^\s|\s$|\n/.test(safeText) ? ' xml:space="preserve"' : "";
          return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t${preserve}>${safeText}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowNum}"${htAttr}>${cellsXml}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="19"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
  <autoFilter ref="A1:${lastCol}${lastRow}"/>
</worksheet>`;
}

/**
 * Generate a complete single-sheet .xlsx Buffer from sheet name, headers, and rows.
 * @param {{ sheetName?: string, headers: string[], rows: Array<Array<string|number|null|undefined>> }} params
 * @returns {Buffer}
 */
function buildXlsxBuffer({ sheetName = "Data Akun", headers, rows }) {
  const safeSheetName = String(sheetName || "Data Akun")
    .replace(/[\\/*?:\[\]]/g, " ")
    .trim()
    .slice(0, 31) || "Data Akun";

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${xmlEsc(safeSheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildZipBuffer([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: rootRelsXml },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
    { name: "xl/styles.xml", content: buildStylesXml() },
    { name: "xl/worksheets/sheet1.xml", content: buildWorksheetXml(headers, rows) },
  ]);
}

/**
 * Convert an array of Kevstore account objects into a styled .xlsx Buffer.
 * @param {Array<Record<string, any>>} accounts
 * @param {{ sheetName?: string }} [options]
 * @returns {Buffer}
 */
function buildAccountsXlsxBuffer(accounts = [], options = {}) {
  const headers = [
    "No",
    "Nama Akun",
    "Variasi Zoom",
    "Username",
    "Password",
    "Two FA",
    "Kategori",
    "Status",
    "Max User",
    "Expired Password",
    "Website",
    "Password Akses",
    "Note",
    "Created By",
    "Last Edited By",
    "Last Edited At",
  ];

  const rows = (accounts || []).map((acc, idx) => {
    const katKey = String(acc?.kategori || "").toLowerCase();
    const statusKey = normStatus(acc?.status);
    return [
      idx + 1,
      acc?.nama_akun || "-",
      formatZoomDuration(acc),
      acc?.username || "-",
      acc?.password || "-",
      acc?.two_fa || "-",
      KATEGORI_LABELS[katKey] || acc?.kategori || "-",
      STATUS_LABELS[statusKey] || acc?.status || "-",
      Number(acc?.max_user || 0),
      formatExpiredDmy(acc?.expired_password),
      acc?.website || "-",
      acc?.password_akses || "-",
      acc?.note || "-",
      acc?.created_by || "-",
      acc?.last_edited_by || "-",
      acc?.last_edited_at || "-",
    ];
  });

  return buildXlsxBuffer({
    sheetName: options.sheetName || "Data Akun",
    headers,
    rows,
  });
}

module.exports = {
  buildZipBuffer,
  buildXlsxBuffer,
  buildAccountsXlsxBuffer,
};
