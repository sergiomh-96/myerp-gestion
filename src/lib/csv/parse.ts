/**
 * Parser CSV ligero compatible con delimitador ',' o ';' y comillas dobles escapadas.
 */
export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsv(rawText: string): ParsedCsv {
  const clean = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim();
  if (!clean) return { headers: [], rows: [] };

  const lines = clean.split("\n").filter((l) => l.trim().length > 0);
  const firstLine = lines[0] ?? "";
  const delimiter =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  const headers = splitCsvLine(firstLine, delimiter).map((h) =>
    h.toLowerCase().trim(),
  );
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitCsvLine(lines[i] ?? "", delimiter);
    const record: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      const key = headers[j];
      if (key) {
        record[key] = values[j] ?? "";
      }
    }
    rows.push(record);
  }

  return { headers, rows };
}
