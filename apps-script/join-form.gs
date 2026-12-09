// NextGen Knowledge: join-the-team applications.
//
// Lives in an Apps Script project that writes to the "NGK Team Applications" Google Sheet
// (SHEET_ID below). Deployed as a web app: Execute as Me, Who has access: Anyone.
// The web app URL is JOIN_ENDPOINT in site.js. After editing, use Deploy > Manage deployments >
// edit > New version, so the URL stays the same. Apps Script project: "NGK Join Form".
//
// Each application becomes a row in the "Applications" tab of the Sheet.
// Resume files are saved privately in a Drive folder called "NGK Team Applications"
// and linked from the row. Only your account can open them.

const SHEET_ID = "16GmktvihugirGOXRq4VYEmyVxEsC6CbFcFS6SyPcOIo";
const SHEET_NAME = "Applications";
const FOLDER_NAME = "NGK Team Applications";
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const TYPES = {
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx"
};
const HEADERS = ["Received", "Name", "Email", "Grade", "School", "Team", "Why they want to join", "LinkedIn", "Resume"];

const PITCH_SHEET = "Stock Pitch Entries";
const PITCH_HEADERS = ["Received", "Name", "Email", "Grade", "School", "Company", "Video link", "18 or older", "Parent or guardian", "Parent email", "Parent approved"];

function doPost(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.website) return reply_({ ok: true }); // spam bot filled the hidden field
    if (p.form === "pitch") return pitch_(p);

    const name = clean_(p.name, 80);
    const email = clean_(p.email, 120);
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply_({ ok: false, error: "missing name or email" });

    let resume = "";
    if (p.resumeData) {
      const type = TYPES[p.resumeType];
      if (!type) return reply_({ ok: false, error: "resume must be a PDF or Word file" });
      const bytes = Utilities.base64Decode(p.resumeData);
      if (bytes.length > MAX_BYTES) return reply_({ ok: false, error: "resume is over 5 MB" });
      const fileName = name.replace(/[^\w\- ]/g, "").slice(0, 60) + " - resume" + type;
      resume = folder_().createFile(Utilities.newBlob(bytes, p.resumeType, fileName)).getUrl();
    }

    sheet_().appendRow([
      new Date(), name, email, clean_(p.grade, 20), clean_(p.school, 120), clean_(p.team, 60),
      clean_(p.why, 600), clean_(p.linkedin, 200), resume
    ].map(safe_));
    return reply_({ ok: true });
  } catch (err) {
    return reply_({ ok: false, error: String(err) });
  }
}

// Stock Pitch Challenge entries (stock-pitch.html)
function pitch_(p) {
  const email = clean_(p.email, 120);
  const adult = p.adult === "yes";
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!clean_(p.name, 80) || !ok.test(email) || !/^https?:\/\//i.test(clean_(p.video, 300))) return reply_({ ok: false, error: "missing fields" });
  if (!adult && (!ok.test(clean_(p.parentEmail, 120)) || p.parentOk !== "yes")) return reply_({ ok: false, error: "missing parent permission" });
  tab_(PITCH_SHEET, PITCH_HEADERS).appendRow([
    new Date(), clean_(p.name, 80), email, clean_(p.grade, 20), clean_(p.school, 120), clean_(p.stock, 80),
    clean_(p.video, 300), adult ? "Yes" : "No", adult ? "" : clean_(p.parentName, 80), adult ? "" : clean_(p.parentEmail, 120),
    adult ? "" : "Yes"
  ].map(safe_));
  return reply_({ ok: true });
}

function tab_(name, headers) {
  const book = SpreadsheetApp.openById(SHEET_ID);
  let sh = book.getSheetByName(name);
  if (!sh) {
    sh = book.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  return sh;
}

function sheet_() {
  const book = SpreadsheetApp.openById(SHEET_ID);
  let sh = book.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = book.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function folder_() {
  const found = DriveApp.getFoldersByName(FOLDER_NAME);
  return found.hasNext() ? found.next() : DriveApp.createFolder(FOLDER_NAME);
}

function clean_(v, max) {
  return String(v || "").trim().slice(0, max);
}

// Stop text that starts with = + - @ from running as a spreadsheet formula
function safe_(v) {
  return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
