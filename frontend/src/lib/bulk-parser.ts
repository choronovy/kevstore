export interface ParsedBulkAccountRow {
  username: string;
  password: string;
  note: string;
  two_fa: string;
  website: string;
  password_akses: string;
  allow_empty_password?: boolean;
}

function splitWithLimit(str: string, delimiter: string, limit: number): string[] {
  const parts: string[] = [];
  let remaining = String(str ?? "");
  for (let i = 1; i < limit; i += 1) {
    const idx = remaining.indexOf(delimiter);
    if (idx === -1) break;
    parts.push(remaining.slice(0, idx));
    remaining = remaining.slice(idx + delimiter.length);
  }
  parts.push(remaining);
  return parts;
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

export function normalizeBulkProduct(product: string): string {
  const upper = String(product || "").trim().toUpperCase();
  if (/^ZOOM(?:\s|$)/.test(upper)) return "ZOOM";
  return upper;
}

export function resolveStatusFromNote(status: string, note: string, useNoteStatus = false): string {
  if (!useNoteStatus) return status;
  const normalized = String(note || "").toLowerCase().replace(/[-_]/g, " ");
  if (/\bdisable\s*x\b/.test(normalized)) return "tidak_preimum";
  if (/\bdisable\s*email\b/.test(normalized)) return "lainnya";
  if (/\bban(?:ned)?\b/.test(normalized)) return "ban";
  return status;
}

/** Parses bulk account text using the exact same rules as CodeIgniter Admin::parse_bulk_account_rows. */
export function parseBulkAccountRows(bulkAccounts: string, rawProduct: string): ParsedBulkAccountRow[] {
  const bulkProduct = normalizeBulkProduct(rawProduct);
  const text = String(bulkAccounts ?? "");
  const rows: ParsedBulkAccountRow[] = [];

  if (bulkProduct === "ADOBE") {
    const accessLines = text
      .split(/\r\n|\r|\n/)
      .map((line) => line.trim())
      .filter((line) => line !== "");
    let accessEmails: string[] = [];
    let accessNote = "";
    let hasTermsMarker = false;

    for (const accessLine of accessLines) {
      if (isValidEmail(accessLine)) {
        accessEmails.push(accessLine);
        continue;
      }
      if (/^Syarat\s*(?:&|dan)\s*Ketentuan\s*:?[ \t]*$/iu.test(accessLine)) {
        hasTermsMarker = true;
        continue;
      }
      if (/^[^\p{L}\p{N}]*Akses\s+email\b.*$/iu.test(accessLine)) {
        accessNote = accessLine.replace(/^[^\p{L}\p{N}]+/u, "").trim();
        continue;
      }
      accessEmails = [];
      accessNote = "";
      break;
    }

    if (hasTermsMarker && accessEmails.length > 0 && accessNote !== "") {
      for (const accessEmail of accessEmails) {
        rows.push({
          username: accessEmail,
          password: "",
          note: accessNote,
          two_fa: "",
          website: "",
          password_akses: "",
          allow_empty_password: true,
        });
      }
      return rows;
    }

    const adobeLines = text
      .split(/\r\n|\r|\n/)
      .map((line) => line.trim())
      .filter((line) => line !== "" && line !== "-");

    if (adobeLines.length >= 2 && adobeLines.length % 2 === 0) {
      let adobeRows: ParsedBulkAccountRow[] = [];
      for (let i = 0; i < adobeLines.length; i += 2) {
        const password = adobeLines[i];
        const note = adobeLines[i + 1];
        const pipePos = note.indexOf("|");
        const colonPos = note.indexOf(":");
        const delimiter =
          pipePos === -1
            ? ":"
            : colonPos === -1 || pipePos < colonPos
              ? "|"
              : ":";
        const noteParts = splitWithLimit(note, delimiter, 3);
        const username = String(noteParts[0] || "").trim();
        const passwordAkses = String(noteParts[1] || "").trim();

        if (!password || !isValidEmail(username) || !passwordAkses || noteParts.length < 3) {
          adobeRows = [];
          break;
        }

        adobeRows.push({
          username,
          password,
          note,
          two_fa: "",
          website: "",
          password_akses: passwordAkses,
        });
      }
      if (adobeRows.length > 0) {
        return adobeRows;
      }
    }

    if (adobeLines.length >= 4 && adobeLines.length % 4 === 0) {
      let adobeRows: ParsedBulkAccountRow[] = [];
      for (let i = 0; i < adobeLines.length; i += 4) {
        const accountPassword = adobeLines[i];
        const emailLine = adobeLines[i + 1];
        const accessPasswordLine = adobeLines[i + 2];
        const accessUrlLine = adobeLines[i + 3];

        const emailMatch = emailLine.match(/^Email\s*:\s*(\S+)/iu);
        const accessPasswordMatch = accessPasswordLine.match(/^Password\s*:\s*(.+)$/iu);
        const accessUrlMatch = accessUrlLine.match(/^(?:Email\s*)?akses\s*:\s*(https?:\/\/\S+)$/iu);

        const username = String(emailMatch?.[1] || "").trim();
        const passwordAkses = String(accessPasswordMatch?.[1] || "").trim();
        const website = String(accessUrlMatch?.[1] || "").trim();

        if (!accountPassword || !isValidEmail(username) || !passwordAkses || !website) {
          adobeRows = [];
          break;
        }

        adobeRows.push({
          username,
          password: accountPassword,
          note: "",
          two_fa: "",
          website,
          password_akses: passwordAkses,
        });
      }
      if (adobeRows.length > 0) {
        return adobeRows;
      }
    }
  }

  if (bulkProduct === "APPLE MUSIC" || bulkProduct === "ZOOM") {
    const remainingText = text.replace(
      /(?:^|\r\n|\r|\n)\s*(?:\d+\.\s*)?Email\s*:\s*([^\s\r\n]+)[^\r\n]*(?:\r\n|\r|\n)\s*(?:[^\p{L}\p{N}\r\n]\s*)?Password\s*:\s*([^\r\n]*)/giu,
      (_match, email: string, password: string) => {
        rows.push({
          username: String(email || "").trim(),
          password: String(password || "").trim(),
          note: "",
          two_fa: "",
          website: "",
          password_akses: "",
        });
        return "\n";
      },
    );

    const lines = remainingText.split(/\r\n|\r|\n/);
    for (const rawLine of lines) {
      let line = String(rawLine || "").trim();
      if (!line) continue;
      line = line.replace(/^\d+\.\s+/, "");
      const parts = splitWithLimit(line, "|", 3);
      rows.push({
        username: String(parts[0] || "").trim(),
        password: String(parts[1] || "").trim(),
        note: String(parts[2] || "").trim(),
        two_fa: "",
        website: "",
        password_akses: "",
      });
    }
    return rows;
  }

  if (bulkProduct === "GEMINI" || bulkProduct === "ADOBE") {
    const blockRegex =
      /(?:^|\r\n|\r|\n)\s*(?:\d+\.\s*)?Email\s*:\s*([^\s\r\n]+)[^\r\n]*(.*?)(?=(?:\r\n|\r|\n)\s*(?:\d+\.\s*)?Email\s*:|(?![\s\S]))/gius;
    let match: RegExpExecArray | null;
    while ((match = blockRegex.exec(text)) !== null) {
      const details = String(match[2] || "");
      const passwordMatch = details.match(
        /(?:^|\r\n|\r|\n)\s*(?:[^\p{L}\p{N}\r\n]\s*)?Password\s*:\s*([^\r\n]*)/iu,
      );
      if (!passwordMatch) continue;

      const passwordAndTwoFa = String(passwordMatch[1] || "").trim();
      const twoFaSplitIdx = passwordAndTwoFa.search(/\s+2fa\s*:\s*/iu);
      let password = passwordAndTwoFa;
      let twoFa = "";
      if (twoFaSplitIdx !== -1) {
        const sepMatch = passwordAndTwoFa.slice(twoFaSplitIdx).match(/^\s+2fa\s*:\s*/iu);
        password = passwordAndTwoFa.slice(0, twoFaSplitIdx).trim();
        twoFa = passwordAndTwoFa.slice(twoFaSplitIdx + (sepMatch ? sepMatch[0].length : 0)).trim();
      }

      let website = "";
      let passwordAkses = "";

      const accessMatch = details.match(
        /(?:^|\r\n|\r|\n)\s*(?:[^\p{L}\p{N}\r\n]\s*)?(?:(?:Email\s*)?Akses\s*:?[ \t]*|Link\s+Akses[^\r\n]*?)(https?:\/\/\S+)/iu,
      );
      if (accessMatch) {
        website = String(accessMatch[1] || "").trim();
      }

      const accessPasswordMatch = details.match(/Email\s+sama\s*\|\s*Password\s*:\s*([^\r\n]+)/iu);
      if (accessPasswordMatch) {
        passwordAkses = String(accessPasswordMatch[1] || "").trim();
      }

      if (!twoFa) {
        const twoFaMatch = details.match(
          /(?:^|\r\n|\r|\n)\s*(?:[^\p{L}\p{N}\r\n]\s*)?2fa\s*:\s*([^\r\n]*)/iu,
        );
        if (twoFaMatch) {
          twoFa = String(twoFaMatch[1] || "").trim();
        }
      }

      const mdUrlMatch = twoFa.match(/\[[^\]]*\]\((https?:\/\/[^)]+)\)/iu);
      if (mdUrlMatch) {
        twoFa = String(mdUrlMatch[1] || "").trim();
      }

      rows.push({
        username: String(match[1] || "").trim(),
        password,
        note: "",
        two_fa: twoFa,
        website: bulkProduct === "ADOBE" ? website : "",
        password_akses: bulkProduct === "ADOBE" ? passwordAkses : "",
      });
    }

    if (rows.length > 0) {
      return rows;
    }
  }

  if (bulkProduct === "ADOBE") {
    const plainLines = text
      .split(/\r\n|\r|\n/)
      .map((line) => line.trim())
      .filter((line) => line !== "");

    for (const fieldsPerAccount of [4, 3]) {
      if (plainLines.length === 0 || plainLines.length % fieldsPerAccount !== 0) {
        continue;
      }

      let plainRows: ParsedBulkAccountRow[] = [];
      for (let i = 0; i < plainLines.length; i += fieldsPerAccount) {
        const username = plainLines[i];
        const password = plainLines[i + 1];
        const website = plainLines[i + 2];

        if (!username.includes("@") || !password || !/^https?:\/\/\S+$/iu.test(website)) {
          plainRows = [];
          break;
        }

        plainRows.push({
          username,
          password,
          note: "",
          two_fa: "",
          website,
          password_akses: fieldsPerAccount === 4 ? plainLines[i + 3] : "",
        });
      }

      if (plainRows.length > 0) {
        return plainRows;
      }
    }
  }

  const lines = text.split(/\r\n|\r|\n/);
  for (const rawLine of lines) {
    const line = String(rawLine || "").trim();
    if (!line) continue;
    const parts = splitWithLimit(line, "|", 4);
    rows.push({
      username: String(parts[0] || "").trim(),
      password: String(parts[1] || "").trim(),
      note: String(parts[2] || "").trim(),
      two_fa: bulkProduct === "GEMINI" || bulkProduct === "ADOBE" ? String(parts[3] || "").trim() : "",
      website: "",
      password_akses: "",
    });
  }

  return rows;
}
