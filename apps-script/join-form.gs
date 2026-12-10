// NextGen Knowledge: join-the-team applications.
//
// Lives in an Apps Script project that writes to the "NGK Team Applications" Google Sheet
// (SHEET_ID below). Deployed as a web app: Execute as Me, Who has access: Anyone.
// The web app URL is JOIN_ENDPOINT in site.js. After editing, use Deploy > Manage deployments >
// edit > New version, so the URL stays the same. Apps Script project: "NGK Join Form".
//
// Stock Pitch entries go to the "Stock Pitch Entries" tab. Uploaded videos are saved privately
// in a Drive folder called "Stock Pitch Videos" and linked from the row.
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
const VIDEO_FOLDER = "Stock Pitch Videos";
const VIDEO_MAX = 500 * 1024 * 1024; // 500 MB
// Pages allowed to upload videos straight to Drive (the browser sends the file, not this script)
const ORIGINS = ["https://nextgenknowledge.org", "https://www.nextgenknowledge.org", "http://localhost:8766"];
const PITCH_HEADERS = ["Received", "Name", "Email", "Grade", "School", "Company", "Video link", "18 or older", "Parent or guardian", "Parent email", "Parent approved"];

function doPost(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.website) return reply_({ ok: true }); // spam bot filled the hidden field
    if (p.form === "video-session") return videoSession_(p);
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
  let video = clean_(p.video, 300);
  if (p.videoId) video = claimVideo_(p.videoId, clean_(p.name, 80) + " - " + clean_(p.stock, 80));
  if (!clean_(p.name, 80) || !ok.test(email) || !/^https?:\/\//i.test(video)) return reply_({ ok: false, error: "missing fields" });
  if (!adult && (!ok.test(clean_(p.parentEmail, 120)) || p.parentOk !== "yes")) return reply_({ ok: false, error: "missing parent permission" });
  tab_(PITCH_SHEET, PITCH_HEADERS).appendRow([
    new Date(), clean_(p.name, 80), email, clean_(p.grade, 20), clean_(p.school, 120), clean_(p.stock, 80),
    video, adult ? "Yes" : "No", adult ? "" : clean_(p.parentName, 80), adult ? "" : clean_(p.parentEmail, 120),
    adult ? "" : "Yes"
  ].map(safe_));
  return reply_({ ok: true });
}

// Starts a private upload into the "Stock Pitch Videos" Drive folder and returns the upload
// address. The student's browser then sends the video straight to Google Drive, so big files
// never pass through this script.
function videoSession_(p) {
  const size = Number(p.size);
  const type = clean_(p.type, 60) || "video/mp4";
  const origin = ORIGINS.indexOf(p.origin) >= 0 ? p.origin : ORIGINS[0];
  if (!(size > 0) || size > VIDEO_MAX) return reply_({ ok: false, error: "video must be under 500 MB" });
  if (!/^video\//.test(type)) return reply_({ ok: false, error: "file must be a video" });
  const ext = (clean_(p.name, 120).match(/\.[a-z0-9]{2,5}$/i) || [""])[0];
  const res = UrlFetchApp.fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id", {
    method: "post",
    contentType: "application/json; charset=UTF-8",
    headers: {
      Authorization: "Bearer " + ScriptApp.getOAuthToken(),
      "X-Upload-Content-Type": type,
      "X-Upload-Content-Length": String(size),
      Origin: origin
    },
    payload: JSON.stringify({ name: "Unsubmitted upload " + new Date().toISOString() + ext, parents: [videoFolder_().getId()] }),
    muteHttpExceptions: true
  });
  const h = res.getHeaders();
  const url = h.Location || h.location;
  if (res.getResponseCode() !== 200 || !url) return reply_({ ok: false, error: "upload could not start" });
  return reply_({ ok: true, url: url });
}

// Names an uploaded video after its entry and returns its Drive link (only files in the videos folder)
function claimVideo_(id, label) {
  const file = DriveApp.getFileById(clean_(id, 100));
  const folder = videoFolder_().getId();
  const parents = file.getParents();
  let inFolder = false;
  while (parents.hasNext()) if (parents.next().getId() === folder) inFolder = true;
  if (!inFolder) return "";
  const ext = (file.getName().match(/\.[a-z0-9]{2,5}$/i) || [""])[0];
  file.setName(label.replace(/[\\/:*?"<>|]/g, "").slice(0, 120) + ext);
  return file.getUrl();
}

function videoFolder_() {
  const found = DriveApp.getFoldersByName(VIDEO_FOLDER);
  return found.hasNext() ? found.next() : DriveApp.createFolder(VIDEO_FOLDER);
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

// Run once from the editor after adding new features: Google asks for any new permissions
// and the "Stock Pitch Videos" folder gets created.
function setup() {
  videoFolder_();
}
