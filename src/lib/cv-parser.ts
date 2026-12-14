import path from "path";
import JSZip from "jszip";

export interface ParsedCvFields {
  fullName: string;
  mobile: string;
  alternateMobile: string;
  email: string;
  gender: "" | "Male" | "Female" | "Other";
  age: string;
  experienceYears: string;
  address: string;
  qualification: string;
}

export interface CvParseScore {
  score: number; // 0 - 100
  grade: "High" | "Medium" | "Low";
  issues: string[];
}

function fallbackExtractPdfText(buffer: Buffer): string {
  const latin = buffer.toString("latin1");
  const chunks: string[] = [];
  const tjRegex = /\(([^()]*)\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = tjRegex.exec(latin)) !== null) {
    const cleaned = m[1]
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, "\n")
      .replace(/\\([()\\])/g, "$1")
      .trim();
    if (cleaned) chunks.push(cleaned);
  }
  return chunks.join("\n").trim();
}

export async function extractTextFromCv(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<string> {
  const ext = path.extname(fileName || "").toLowerCase();
  const lowerMime = (mimeType || "").toLowerCase();

  if (ext === ".pdf" || lowerMime.includes("pdf")) {
    try {
      // Load internal lib directly to avoid pdf-parse's index.js test-file side effect
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const pdfParse = require("pdf-parse/lib/pdf-parse.js") as (
        dataBuffer: Buffer
      ) => Promise<{ text: string }>;
      const result = await pdfParse(buffer);
      const extracted = (result?.text || "").trim();
      if (extracted) return extracted;
    } catch {
      // Fallback for PDFs with malformed XRef tables
    }
    return fallbackExtractPdfText(buffer);
  }

  if (
    ext === ".docx" ||
    lowerMime.includes("wordprocessingml") ||
    lowerMime.includes("officedocument")
  ) {
    const zip = await JSZip.loadAsync(buffer);
    const docXml = await zip.file("word/document.xml")?.async("string");
    if (!docXml) return "";
    return docXml
      .replace(/<w:br[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<w:tab[^>]*\/>/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{2,}/g, "\n")
      .trim();
  }

  if (ext === ".txt" || lowerMime.startsWith("text/")) {
    return buffer.toString("utf-8").trim();
  }

  return "";
}

const HEADING_BLACKLIST =
  /^(resume|curriculum\s*vitae|cv|bio[\s-]*data|profile|personal\s*(details|information)|contact(\s*details)?|career\s*objective|objective|summary|experience|work\s*experience|education|academic|skills|technical\s*skills|strengths|languages|projects?|achievements|certifications?|roles\s*(and|&)\s*responsibilit(y|ies)|declaration|references|page\s*\d+|set|etc|and|the|for|with|from|gmail|yahoo|outlook|english|tamil|hindi|telugu|malayalam|kannada)$/i;

const NON_NAME_WORDS = /\b(looking|forward|concern|improve|skills|learn|grow|organizational|goals|seeking|challenge|position|reputed|organization|career|valuable|objective|experience|responsibilit|declaration|hereby|declare|knowledge|belief|street|road|nagar|colony|chennai|madurai|coimbatore|bangalore|bengaluru|hyderabad|engineering|aeronautical|mechanical|computer|science|technology|university|college|school|private|limited|ltd|pvt|airlines|airport|customer|support|trainee|recruiter|coordinator|planner|outlook|research|decision|maker|time|management|strategic)\b/i;

function titleCaseName(raw: string): string {
  const cleaned = raw
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Handle concatenated uppercase name with trailing initial like "BHARATHKUMARP" -> "BHARATHKUMAR P"
  const spaced = /^[A-Z]{6,}[A-Z]$/.test(cleaned)
    ? `${cleaned.slice(0, -1)} ${cleaned.slice(-1)}`
    : cleaned.replace(/\.([A-Za-z])$/, " $1");

  return spaced
    .split(" ")
    .filter(Boolean)
    .map((part) => {
      if (part.length <= 2 && /^[a-zA-Z.]+$/.test(part)) return part.toUpperCase();
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join(" ");
}

function isLikelyNameLine(raw: string): boolean {
  const cleaned = raw.replace(/[|•]/g, " ").replace(/[()]/g, "").trim();
  if (!cleaned || cleaned.length < 3 || cleaned.length > 50) return false;
  if (HEADING_BLACKLIST.test(cleaned)) return false;
  if (NON_NAME_WORDS.test(cleaned)) return false;
  if (/@|http|www\.|\d/i.test(cleaned)) return false;
  if (/^[•✓\-*]/.test(raw.trim())) return false;
  if (!/^[a-zA-Z][a-zA-Z.\s'-]{2,48}$/.test(cleaned)) return false;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 4) return false;
  // Reject single lowercase word fragments like "set"
  if (words.length === 1 && !/^[A-Z][A-Z.]{3,}$/.test(cleaned) && words[0].length < 5) {
    return false;
  }
  if (words.length === 1 && /^[a-z]+$/.test(cleaned)) return false;
  return true;
}

function extractName(lines: string[]): string {
  // 1. Explicit "Name: ..." label
  for (const line of lines.slice(0, 40)) {
    const m = line.match(/^(?:full\s*name|candidate\s*name|name)\s*[:\-]\s*(.+)$/i);
    if (m && m[1]) {
      const candidate = m[1].replace(/[|•,].*$/, "").trim();
      if (isLikelyNameLine(candidate)) {
        return titleCaseName(candidate);
      }
    }
  }

  // 2. Signature under Declaration (e.g., "(BHARATHKUMAR.P)" near the end)
  let signatureCandidate = "";
  for (let i = Math.max(0, lines.length - 8); i < lines.length; i++) {
    const raw = lines[i].trim();
    const sigMatch = raw.match(/^\(?([A-Z][A-Z.\s]{3,40})\)?$/);
    if (sigMatch && isLikelyNameLine(sigMatch[1])) {
      signatureCandidate = titleCaseName(sigMatch[1]);
    }
  }

  // 3. Contact-anchored search: look near the first phone number or email (handles 2-column PDFs)
  const contactIdx = lines.findIndex(
    (l) => /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(l) || /(?:\+91[\s.-]?)?[6-9]\d{9}/.test(l)
  );
  if (contactIdx >= 0) {
    const start = Math.max(0, contactIdx - 6);
    const end = Math.min(lines.length, contactIdx + 3);
    for (let i = start; i < end; i++) {
      const candidate = lines[i].replace(/[|•].*$/, "").trim();
      if (isLikelyNameLine(candidate)) {
        const formatted = titleCaseName(candidate);
        // Prefer signature formatting if both refer to the same person (e.g. BHARATHKUMAR.P vs BHARATHKUMARP)
        if (
          signatureCandidate &&
          signatureCandidate.replace(/[\s.]/g, "").toLowerCase() ===
            formatted.replace(/[\s.]/g, "").toLowerCase()
        ) {
          return signatureCandidate;
        }
        return formatted;
      }
    }
  }

  // 4. Top-of-resume fallback (first 15 lines)
  for (const line of lines.slice(0, 15)) {
    const cleaned = line.replace(/[|•].*$/, "").trim();
    if (isLikelyNameLine(cleaned)) {
      return titleCaseName(cleaned);
    }
  }

  if (signatureCandidate) return signatureCandidate;
  return "";
}

function extractMobiles(text: string): { mobile: string; alternateMobile: string } {
  const found: string[] = [];
  const seen = new Set<string>();

  // Match Indian 10-digit numbers with optional +91 / 0 prefix and separators
  const regex = /(?:\+91[\s.-]?|0)?([6-9]\d{4}[\s.-]?\d{5}|[6-9]\d{2}[\s.-]?\d{3}[\s.-]?\d{4})/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const digits = match[1].replace(/\D/g, "");
    if (digits.length === 10 && !seen.has(digits)) {
      seen.add(digits);
      found.push(digits);
    }
  }

  return {
    mobile: found[0] || "",
    alternateMobile: found[1] || "",
  };
}

function extractEmail(text: string): string {
  const m = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return m ? m[0].toLowerCase() : "";
}

function extractGender(text: string): "" | "Male" | "Female" | "Other" {
  const m = text.match(/\b(?:gender|sex)\s*[:\-]?\s*(male|female|other|transgender)\b/i);
  if (!m) return "";
  const val = m[1].toLowerCase();
  if (val === "male") return "Male";
  if (val === "female") return "Female";
  return "Other";
}

function computeAgeFromYear(year: number, month = 1, day = 1): string {
  const now = new Date();
  let age = now.getFullYear() - year;
  if (
    now.getMonth() + 1 < month ||
    (now.getMonth() + 1 === month && now.getDate() < day)
  ) {
    age -= 1;
  }
  if (age >= 16 && age <= 75) return String(age);
  return "";
}

function extractAge(text: string): string {
  const explicit = text.match(/\bage\s*[:\-]\s*(\d{2})\b/i);
  if (explicit) {
    const n = Number(explicit[1]);
    if (n >= 16 && n <= 75) return String(n);
  }

  // Date of Birth patterns: DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD
  const dobNum = text.match(
    /(?:date\s*of\s*birth|d\.?o\.?b\.?)\s*[:\-]?\s*(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/i
  );
  if (dobNum) {
    return computeAgeFromYear(Number(dobNum[3]), Number(dobNum[2]), Number(dobNum[1]));
  }

  const dobIso = text.match(
    /(?:date\s*of\s*birth|d\.?o\.?b\.?)\s*[:\-]?\s*(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})/i
  );
  if (dobIso) {
    return computeAgeFromYear(Number(dobIso[1]), Number(dobIso[2]), Number(dobIso[3]));
  }

  const dobText = text.match(
    /(?:date\s*of\s*birth|d\.?o\.?b\.?)\s*[:\-]?\s*(\d{1,2})(?:st|nd|rd|th)?\s+([a-zA-Z]{3,9})[\s,]+(\d{4})/i
  );
  if (dobText) {
    const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const mIdx = months.indexOf(dobText[2].slice(0, 3).toLowerCase());
    if (mIdx >= 0) {
      return computeAgeFromYear(Number(dobText[3]), mIdx + 1, Number(dobText[1]));
    }
  }

  return "";
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function parseMonthYearToken(monthStr: string, yearStr: string): number | null {
  const m = MONTH_MAP[monthStr.toLowerCase()];
  const y = Number(yearStr);
  if (m === undefined || !Number.isInteger(y) || y < 1980 || y > 2035) return null;
  return y * 12 + m;
}

function extractExperienceYears(text: string): string {
  // 1. Explicit "X years Y months" or "X.5 years"
  const ym = text.match(
    /(?:total\s*)?(?:work\s*)?experience\s*[:\-]?\s*(\d{1,2})(?:\.(\d))?\s*(?:\+)?\s*(?:years?|yrs?)(?:\s*(?:and\s*)?(\d{1,2})\s*(?:months?|mos?))?/i
  );
  if (ym) {
    const yrs = Number(ym[1]);
    const dec = ym[2] ? Number(`0.${ym[2]}`) : 0;
    const mos = ym[3] ? Number(ym[3]) / 12 : 0;
    const total = Math.min(50, Math.round((yrs + dec + mos) * 2) / 2);
    return String(total);
  }

  const inlineYrs = text.match(/\b(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:work\s+)?experience\b/i);
  if (inlineYrs) {
    const n = Number(inlineYrs[1]);
    if (n >= 0 && n <= 50) return String(Math.round(n * 2) / 2);
  }

  // 2. Employment date ranges: "June2022–August 2024", "March2022-May2022", "Aug 2021 - Present"
  const intervals: Array<[number, number]> = [];
  const now = new Date();
  const currentMonthIdx = now.getFullYear() * 12 + now.getMonth();
  const monthPat = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
  const rangeRegex = new RegExp(
    `(${monthPat})\\s*['’]?\\s*(\\d{4})\\s*(?:-|–|—|to)\\s*(?:(${monthPat})\\s*['’]?\\s*(\\d{4})|(present|current|till\\s*date|now))`,
    "gi"
  );
  let rm: RegExpExecArray | null;
  while ((rm = rangeRegex.exec(text)) !== null) {
    const start = parseMonthYearToken(rm[1], rm[2]);
    const end = rm[5] ? currentMonthIdx : parseMonthYearToken(rm[3], rm[4]);
    if (start !== null && end !== null && end >= start && end - start <= 50 * 12) {
      intervals.push([start, end + 1]); // inclusive of end month
    }
  }

  if (intervals.length > 0) {
    intervals.sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [intervals[0]];
    for (let i = 1; i < intervals.length; i++) {
      const prev = merged[merged.length - 1];
      if (intervals[i][0] <= prev[1]) {
        prev[1] = Math.max(prev[1], intervals[i][1]);
      } else {
        merged.push(intervals[i]);
      }
    }
    const totalMonths = merged.reduce((sum, [s, e]) => sum + (e - s), 0);
    const totalYears = Math.min(50, Math.round((totalMonths / 12) * 2) / 2);
    return String(totalYears);
  }

  if (/\bfresher\b/i.test(text)) {
    return "0";
  }

  return "";
}

function extractQualification(text: string): string {
  const patterns: Array<[RegExp, string]> = [
    [/\bM\.?\s*Tech\b/i, "M.Tech"],
    [/\b(?:M\.E\.?|M\s+E)\b/, "M.E"],
    [/\bM\.?\s*B\.?\s*A\.?\b/i, "MBA"],
    [/\bM\.?\s*C\.?\s*A\.?\b/i, "MCA"],
    [/\bM\.?\s*Sc\.?\b/i, "M.Sc"],
    [/\bB\.?\s*Tech\b/i, "B.Tech"],
    [/\b(?:B\.E\.?|B\s+E)\b/, "B.E"],
    [/\bB\.?\s*Sc\.?\b/i, "B.Sc"],
    [/\bB\.?\s*Com\.?\b/i, "B.Com"],
    [/\bB\.?\s*B\.?\s*A\.?\b/i, "BBA"],
    [/\bB\.?\s*C\.?\s*A\.?\b/i, "BCA"],
    [/\b(?:B\.A\.?|B\s+A)\b/, "B.A"],
    [/\b(?:Diploma|Polytechnic)\b/i, "Diploma"],
    [/\bI\.?\s*T\.?\s*I\.?\b/i, "ITI"],
    [/\b(?:HSC|12th|Higher\s*Secondary)\b/i, "HSC / 12th"],
    [/\b(?:SSLC|10th)\b/i, "SSLC / 10th"],
  ];

  for (const [regex, label] of patterns) {
    if (regex.test(text)) return label;
  }
  return "";
}

function extractAddress(lines: string[]): string {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(
      /^(?:permanent\s*address|present\s*address|current\s*address|address|location|city)\s*[:\-]\s*(.*)$/i
    );
    if (m) {
      let addr = m[1].trim();
      if (!addr && lines[i + 1]) {
        addr = lines[i + 1].trim();
      } else if (addr.length < 30 && lines[i + 1] && !/^(email|phone|mobile|dob|gender)/i.test(lines[i + 1])) {
        addr = `${addr}, ${lines[i + 1].trim()}`;
      }
      if (addr.length >= 3) {
        return addr.slice(0, 200);
      }
    }
  }

  // Door/Street/Locality pattern (e.g., "#42/29 Anthony Pillai Street, East" + "Tambaram, Chennai 59.")
  const streetHint =
    /^(?:#\s*\d+|no\.?\s*\d+|plot\s*no|door\s*no|flat\s*no|\d+\/\d+)|\b(?:street|st\.|road|rd\.|nagar|colony|avenue|layout|cross|main|taluk|district)\b/i;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.length > 120 || /@|http|www\.|^[•✓\-*]/i.test(line)) continue;
    if (streetHint.test(line)) {
      let addr = line;
      const next = lines[i + 1]?.trim() || "";
      if (
        next &&
        next.length <= 60 &&
        !/@|http|^[•✓\-*]/i.test(next) &&
        !/^(strengths|skills|languages|objective|experience|education|declaration|email|phone|mobile)/i.test(next) &&
        (/(?:chennai|tambaram|coimbatore|madurai|bangalore|bengaluru|hyderabad|hosur|tamil\s*nadu|karnataka|kerala|\d{2,6}\.?$)/i.test(next) ||
          line.endsWith(",") ||
          line.length < 45)
      ) {
        addr = `${addr}${addr.endsWith(",") ? " " : " "}${next}`.replace(/\s+/g, " ");
      }
      return addr.slice(0, 200);
    }
  }

  // Fallback: line containing a 6-digit Indian PIN code (e.g. Chennai - 600032)
  for (const line of lines) {
    if (/\b[1-8]\d{5}\b/.test(line) && !/@/.test(line) && line.length <= 160) {
      return line.trim();
    }
  }

  return "";
}

export function scoreCvParse(fields: ParsedCvFields, rawText: string): CvParseScore {
  let score = 0;
  const issues: string[] = [];

  // Name (25 pts)
  if (fields.fullName && fields.fullName.trim().length >= 4 && !/^(set|the|and|for)$/i.test(fields.fullName.trim())) {
    score += 25;
  } else if (fields.fullName) {
    score += 10;
    issues.push("Candidate Name looks uncertain — please verify");
  } else {
    issues.push("Candidate Name not detected");
  }

  // Mobile (20 pts)
  if (/^[6-9]\d{9}$/.test(fields.mobile)) {
    score += 20;
  } else {
    issues.push("Mobile Number not detected");
  }

  // Email (15 pts)
  if (fields.email && fields.email.includes("@")) {
    score += 15;
  } else {
    issues.push("Email not detected");
  }

  // Qualification (15 pts)
  if (fields.qualification) {
    score += 15;
  } else {
    issues.push("Qualification not detected");
  }

  // Experience (15 pts)
  if (fields.experienceYears !== "") {
    score += 15;
  } else {
    issues.push("Experience years not detected");
  }

  // Address (10 pts)
  if (fields.address && fields.address.length >= 6) {
    score += 10;
  } else {
    issues.push("Address not detected");
  }

  if (rawText.trim().length < 80) {
    score = Math.min(score, 40);
    issues.unshift("Very little selectable text found in CV");
  }

  const grade: CvParseScore["grade"] =
    score >= 80 ? "High" : score >= 50 ? "Medium" : "Low";

  return { score, grade, issues };
}

export function parseCvText(rawText: string): ParsedCvFields {
  const normalized = (rawText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const lines = normalized
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const { mobile, alternateMobile } = extractMobiles(normalized);

  return {
    fullName: extractName(lines),
    mobile,
    alternateMobile,
    email: extractEmail(normalized),
    gender: extractGender(normalized),
    age: extractAge(normalized),
    experienceYears: extractExperienceYears(normalized),
    address: extractAddress(lines),
    qualification: extractQualification(normalized),
  };
}
