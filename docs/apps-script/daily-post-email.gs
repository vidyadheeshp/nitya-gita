/**
 * Emails you every morning today's ready-to-paste posts for WhatsApp, LinkedIn, X and Instagram,
 * with the share pictures attached, at about 5:45 AM IST (the shloka opens on the site at 6:00 AM).
 *
 * Runs in Google Apps Script (script.google.com) under your own Google account and sends the mail to that
 * same account, so no address, password or secret is stored in this repository.
 * Set-up steps: docs/DAILY-EMAIL.md. Run `setUp` once; run `sendTodaysPost` any time to test.
 */
var POSTS_URL = "https://vidyadheeshp.github.io/nitya-gita/daily-posts.json";
var TIME_ZONE = "Asia/Kolkata";
// Optional: more people who should get the same mail, separated by commas, e.g. "brother@example.com".
var ALSO_SEND_TO = "";
// Warn when fewer than this many days of approved shlokas are left.
var WARN_WHEN_DAYS_LEFT = 3;

/** Run once. Creates the daily timer (replacing any earlier one) and sends a test mail now. */
function setUp() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === "sendTodaysPost") ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger("sendTodaysPost").timeBased().everyDays(1).atHour(5).nearMinute(45).inTimezone(TIME_ZONE).create();
  sendTodaysPost();
}

/** Downloads the share pictures. A problem here never stops the text from being sent. */
function fetchCards(post) {
  var names = ["tall", "wide"];
  var files = [];
  var problems = [];
  (post.cards || []).forEach(function (url, i) {
    try {
      var response = UrlFetchApp.fetch(url + "?t=" + Date.now(), { muteHttpExceptions: true });
      if (response.getResponseCode() !== 200) throw new Error("HTTP " + response.getResponseCode());
      files.push(response.getBlob().setName("nitya-gita-" + post.id + "-" + (names[i] || i) + ".png"));
    } catch (error) {
      problems.push(names[i] + " picture: " + String(error.message || error));
    }
  });
  return { files: files, problems: problems };
}

function daysLeft(data, today) {
  if (!data.readyThrough) return 0;
  return Math.round((Date.parse(data.readyThrough) - Date.parse(today)) / 86400000);
}

function block(title, text) {
  return [title, "----------", text, "----------", ""].join("\n");
}

function recipients() {
  var list = [Session.getEffectiveUser().getEmail()];
  ALSO_SEND_TO.split(",").forEach(function (a) {
    a = a.trim();
    if (a) list.push(a);
  });
  return list.join(",");
}

function sendTodaysPost() {
  var to = recipients();
  try {
    // The query string stops a cached copy being returned.
    var response = UrlFetchApp.fetch(POSTS_URL + "?t=" + Date.now(), { muteHttpExceptions: true });
    if (response.getResponseCode() !== 200) throw new Error("Could not read the posts file (HTTP " + response.getResponseCode() + ").");
    var data = JSON.parse(response.getContentText());

    var today = Utilities.formatDate(new Date(), TIME_ZONE, "yyyy-MM-dd");
    var left = daysLeft(data, today);
    var runway =
      "APPROVED AHEAD: " + (data.readyThrough ? "through " + data.readyThrough + " (" + Math.max(left, 0) + " more day(s) after today)." : "nothing approved yet.") +
      (left < WARN_WHEN_DAYS_LEFT ? "\nWARNING: only " + Math.max(left, 0) + " day(s) of approved shlokas left after today. Approve more soon: node tools/approve.mjs <range>, then push." : "");

    var post = data.posts.filter(function (p) {
      return p.date === today;
    })[0];
    if (!post) {
      MailApp.sendEmail(
        to,
        "Nitya Gita: NO shloka ready for today (" + today + ")",
        ["There is no approved shloka published for today, so nothing can be posted.", "", runway, "", "Approve the day's shloka (node tools/approve.mjs 1.2), push, and wait about a minute for the site to rebuild.", "Then run sendTodaysPost again."].join("\n")
      );
      return;
    }

    var cards = fetchCards(post);
    var pictureNote = cards.files.length
      ? "PICTURES: " + cards.files.length + " attached. The TALL one is for WhatsApp, Instagram and LinkedIn; the WIDE one is for X."
      : "PICTURES: none attached. " + cards.problems.join("; ");
    var reviewNote = post.reviewed === false ? "CHECK FIRST: this shloka is not marked as reviewed. Read it before posting." : "";
    var dateText = Utilities.formatDate(new Date(), TIME_ZONE, "EEEE d MMMM yyyy");

    MailApp.sendEmail({
      to: to,
      subject: "Nitya Gita: post Day " + post.day + " today (Chapter " + post.chapter + ", Shloka " + post.verse + ")",
      attachments: cards.files,
      body: [
        "Day " + post.day + " · Chapter " + post.chapter + ", Shloka " + post.verse + " · " + dateText,
        "The page opens at 6:00 AM IST. Post at or after 6:00 AM so the link works.",
        "",
        pictureNote,
        reviewNote,
        runway,
        "",
        block("1. WHATSAPP (group or channel): copy everything between the lines", post.whatsapp),
        block("2. LINKEDIN: copy everything between the lines", post.linkedin),
        block("3. X", post.x),
        block("4. INSTAGRAM caption (put the link in your bio: " + data.siteUrl + "today/)", post.instagram),
        "Link for today: " + post.url,
      ].join("\n"),
    });
  } catch (error) {
    // Always send something, so a missing mail never goes unnoticed.
    MailApp.sendEmail(to, "Nitya Gita: today's post could not be prepared", String(error.message || error));
  }
}
