/**
 * Smart Move: Robot Mission: profile email + private Google Sheet, for your existing Google Form
 * ----------------------------------------------------------------------------------------------
 * Form: "Details Form" (https://forms.gle/ThESH9kmoU5ARBfg6), questions "Name" and "Email Address".
 *
 * At the end of the game the QR code opens this form with the player's name and a short "Game code"
 * already filled in. When the player submits, onFormSubmit() emails them their game scores and the
 * diplomas that suit them, and adds Name, Email and Suitable diplomas to the private sheet.
 *
 * One-time setup (steps in apps-script/SETUP.md):
 *   1. Open https://script.google.com as eugenetham2026@gmail.com > New project, and paste this whole file.
 *   2. Run setup() and approve the permissions. It adds a "Game code" question to your form (if missing)
 *      and turns on the email trigger.
 *   3. Copy the "GAME LINK" line from the log and send it to Claude (or paste it into CONFIG.formUrl
 *      in src/game.html and run `python build.py`).
 *
 * Keep in sync with src/game.html: PROFILE_KEY (= CONFIG.profileKey), IMPS (same order), SKILLS (= CONFIG.skills).
 */

const SETTINGS = {
  FORM_ID: '1XGl4hlnUUb3xzyIGV1NMPQ7B7bYtJ340CJ-RNe7m_q4',   // your "Details Form" (from its edit URL)
  SHEET_ID: '1iZIhAX6HnxtFp8DC8Ig9EWswFYLrVML2pSgA9jc_q6s',  // "Smart Move: Robot Mission: player responses"
  TEAM_VIEWERS: [],        // team members who can view the sheet, e.g. ['colleague@rp.edu.sg']
  TEAM_EDITORS: [],        // team members who can edit the sheet and the form
  EVENT_NAME: 'Open House 2027',
  SENDER_NAME: 'Smart Move Robot Mission',
  REPLY_TO: '',            // optional: where replies to the email should go
  EMAIL_SUBJECT: 'Your Smart Move game scores and diploma suggestions',
  CODE_QUESTION: 'Game code',
  CODE_HELP: 'Filled in automatically from the QR code at the end of the game. Please do not change it.'
};

const PROFILE_KEY = 'smartmove-2027'; // must match CONFIG.profileKey in src/game.html

// Improvement tips, by index. Same order as IMPS in final() in src/game.html.
const IMPS = [
  'Choose higher-load actuators so the robot moves faster.',
  'Pack fragile electronics in the cushioned rack.',
  'Only use safety-certified batteries.',
  'Isolate suspicious cargo before releasing a shipment.',
  'Combine upgrades with smart energy monitoring for a bonus.',
  'Plan the route around the shelves before running the robot.',
  'Balance part quality against the sourcing budget.',
  'Try a cheaper sourcing strategy to free up coins for green upgrades.',
  'Find all five security clues for a perfect investigation.',
  'Write a shorter robot program with fewer blocks.'
];

// Mission → skill → diplomas (exact diploma names). Same as CONFIG.skills in src/game.html.
const SKILLS = [
  { mission: 'Global Parts Hunt', role: 'Supply Planner', used: 'supply chain planning and process optimisation', dips: ['Diploma in Supply Chain Management', 'Diploma in Business Process & Engineering Management'] },
  { mission: 'Air Cargo Challenge', role: 'Transport Controller', used: 'air cargo planning, load balancing and dangerous-goods handling', dips: ['Diploma in Aviation Management', 'Diploma in Aerospace Engineering'] },
  { mission: 'Security Alert', role: 'Security Specialist', used: 'risk assessment and security screening', dips: ['Diploma in Defence & Security Management'] },
  { mission: 'Factory Makeover', role: 'Sustainability Engineer', used: 'energy management and sustainable design', dips: ['Diploma in Sustainable Built Environment'] },
  { mission: 'Build the Humanoid', role: 'Robot Engineer', used: 'electronics, mechatronics and systematic troubleshooting', dips: ['Diploma in Electrical & Electronic Engineering', 'Diploma in Engineering'] },
  { mission: 'Robot Delivery Mission', role: 'Robot Engineer', used: 'computational thinking and robot programming', dips: ['Diploma in Mobility & Robotic Systems'] }
];

const RATINGS = {
  'Smart Move Master': 'Strong mission score with a balanced budget and sustainability.',
  'Engineering Innovator': 'High mission readiness and technical performance.',
  'Green Mission Champion': 'You put sustainability first.',
  'Logistics Strategist': 'Strong cost and transport performance.',
  'Robot Rescue Hero': 'You kept the mission moving through every disruption.'
};

const PLAYERS_TAB = 'Players';
const PLAYER_HEADERS = ['Name', 'Email', 'Suitable diplomas']; // the sheet records only these
const PROFILE_PATTERN = '^[A-Za-z-]+[.]S[0-9]{1,2}[.]R[0-9]{1,3}[.]B-?[0-9]{1,3}[.]E-?[0-9]{1,3}[.]M[0-3]{6}[.]T[0-9]{0,3}[.]D[01][.]C[0-9a-z]{4}$';

/* ======================= one-time setup ======================= */

function setup() {
  const form = FormApp.openById(SETTINGS.FORM_ID);
  const text = form.getItems(FormApp.ItemType.TEXT);
  const nameItem = text.find(i => /name/i.test(i.getTitle()) && !/email/i.test(i.getTitle()));
  const emailItem = text.find(i => /e-?mail/i.test(i.getTitle()));
  if (!nameItem || !emailItem) throw new Error('Could not find the "Name" and "Email Address" short-answer questions in the form.');

  // The QR code fills this question in with the player's game scores.
  let codeItem = text.find(i => i.getTitle() === SETTINGS.CODE_QUESTION);
  if (codeItem) codeItem = codeItem.asTextItem().clearValidation();
  else codeItem = form.addTextItem().setTitle(SETTINGS.CODE_QUESTION);
  codeItem.setHelpText(SETTINGS.CODE_HELP).setRequired(true);
  form.setPublishingSummary(false); // players never see other people's answers

  const link = form.createResponse()
    .withItemResponse(nameItem.asTextItem().createResponse('__NAME__'))
    .withItemResponse(codeItem.createResponse('__PROFILE__'))
    .toPrefilledUrl();
  // Added after building the link, so the placeholder is not checked against the pattern.
  codeItem.setValidation(FormApp.createTextValidation().requireTextMatchesPattern(PROFILE_PATTERN)
    .setHelpText('This code comes from the game. Please scan the QR code again.').build());

  // Private sheet with just Name, Email, Suitable diplomas.
  const ss = SpreadsheetApp.openById(SETTINGS.SHEET_ID);
  let sh = ss.getSheetByName(PLAYERS_TAB);
  if (!sh) sh = ss.insertSheet(PLAYERS_TAB, 0);
  if (sh.getLastRow() === 0) sh.appendRow(PLAYER_HEADERS);
  shareWithTeam_(ss, form);

  // One submit trigger only.
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'onFormSubmit').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onFormSubmit').forForm(form).onFormSubmit().create();

  PropertiesService.getScriptProperties().setProperties({
    NAME_ITEM: String(nameItem.getId()), EMAIL_ITEM: String(emailItem.getId()), CODE_ITEM: String(codeItem.getId()), GAME_LINK: link
  });
  showLinks();
}

function showLinks() {
  const props = PropertiesService.getScriptProperties();
  Logger.log('GAME LINK (send to Claude, or paste into CONFIG.formUrl in src/game.html):\n' + props.getProperty('GAME_LINK'));
  Logger.log('Form editor: ' + FormApp.openById(SETTINGS.FORM_ID).getEditUrl());
  Logger.log('Private sheet: ' + SpreadsheetApp.openById(SETTINGS.SHEET_ID).getUrl());
  Logger.log('Emails you can still send today: ' + MailApp.getRemainingDailyQuota());
}

/** Shares the sheet with the team in SETTINGS and keeps link sharing off. */
function shareWithTeam_(ss, form) {
  DriveApp.getFileById(ss.getId()).setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  if (SETTINGS.TEAM_VIEWERS.length) ss.addViewers(SETTINGS.TEAM_VIEWERS);
  if (SETTINGS.TEAM_EDITORS.length) { ss.addEditors(SETTINGS.TEAM_EDITORS); form.addEditors(SETTINGS.TEAM_EDITORS); }
}

/** Run after adding emails to TEAM_VIEWERS / TEAM_EDITORS. */
function shareSheet() {
  shareWithTeam_(SpreadsheetApp.openById(SETTINGS.SHEET_ID), FormApp.openById(SETTINGS.FORM_ID));
  Logger.log('Shared. Link sharing is off.');
}

/* ======================= on each form submission ======================= */

function onFormSubmit(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const player = readResponse_(e.response);
    const p = parseProfile(player.code);
    sheet_().appendRow([player.name, player.email, p ? suitableDiplomaList(p).join('; ') : '']);
    const status = p ? sendProfile(player, p) : 'Not sent: no game code';
    if (!status.startsWith('Sent')) {
      if (p) markUnsent_(e.response.getId(), true); // retried by resendUnsent()
      Logger.log(status + ' (' + player.email + ')');
    }
  } finally {
    lock.releaseLock();
  }
}

function readResponse_(response) {
  const props = PropertiesService.getScriptProperties();
  const byId = {};
  response.getItemResponses().forEach(r => { byId[String(r.getItem().getId())] = String(r.getResponse() || '').trim(); });
  return { name: byId[props.getProperty('NAME_ITEM')] || '', email: byId[props.getProperty('EMAIL_ITEM')] || '', code: byId[props.getProperty('CODE_ITEM')] || '' };
}

function sendProfile(player, p) {
  if (MailApp.getRemainingDailyQuota() < 1) return 'Not sent: daily email limit reached (run resendUnsent tomorrow)';
  try {
    const msg = { to: player.email, subject: SETTINGS.EMAIL_SUBJECT, htmlBody: buildEmailHtml(player, p), body: buildEmailText(player, p), name: SETTINGS.SENDER_NAME };
    if (SETTINGS.REPLY_TO) msg.replyTo = SETTINGS.REPLY_TO;
    MailApp.sendEmail(msg);
    return 'Sent';
  } catch (err) {
    return 'Not sent: ' + err.message;
  }
}

/** Re-sends emails that could not be sent (e.g. after the daily limit). Run it the next day. */
function resendUnsent() {
  const form = FormApp.openById(SETTINGS.FORM_ID);
  let sent = 0;
  for (const id of unsentIds_()) {
    const player = readResponse_(form.getResponse(id));
    const p = parseProfile(player.code);
    if (!p) { markUnsent_(id, false); continue; }
    const status = sendProfile(player, p);
    if (status === 'Sent') { sent++; markUnsent_(id, false); } else if (status.includes('limit')) break;
  }
  Logger.log('Re-sent ' + sent + ' email(s). Still waiting: ' + unsentIds_().length);
}

function unsentIds_() { return JSON.parse(PropertiesService.getScriptProperties().getProperty('UNSENT') || '[]'); }
function markUnsent_(id, add) {
  const ids = unsentIds_().filter(x => x !== id);
  if (add) ids.push(id);
  PropertiesService.getScriptProperties().setProperty('UNSENT', JSON.stringify(ids));
}

function sheet_() {
  const ss = SpreadsheetApp.openById(SETTINGS.SHEET_ID);
  let sh = ss.getSheetByName(PLAYERS_TAB);
  if (!sh) { sh = ss.insertSheet(PLAYERS_TAB, 0); sh.appendRow(PLAYER_HEADERS); sh.setFrozenRows(1); }
  return sh;
}

/* ======================= scores and diplomas ======================= */

/** Same function as profileCheck() in src/game.html. */
function profileCheck(body) {
  let h = 2166136261;
  const s = body + '|' + PROFILE_KEY;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (h % 1679616).toString(36).padStart(4, '0');
}

/** "Engineering-Innovator.S15.R82.B46.E46.M333222.T035.D1.Cxxxx" → profile object, or null. */
function parseProfile(code) {
  const m = /^([A-Za-z-]+)\.S(\d{1,2})\.R(\d{1,3})\.B(-?\d{1,3})\.E(-?\d{1,3})\.M([0-3]{6})\.T(\d{0,3})\.D([01])\.C([0-9a-z]{4})$/.exec(code);
  if (!m) return null;
  return {
    rating: m[1].replace(/-/g, ' '),
    stars: +m[2], ready: +m[3], budget: +m[4], eco: +m[5],
    missions: m[6].split('').map(Number),
    tips: m[7].split('').map(Number).filter(i => IMPS[i]).map(i => IMPS[i]),
    delivered: m[8] === '1',
    verified: profileCheck(code.slice(0, code.lastIndexOf('.C'))) === m[9]
  };
}

/** Missions the player did best in: every 3-star mission, or their best-scoring ones if none reached 3. */
function strongMissions(p) {
  const best = Math.max.apply(null, p.missions);
  return best < 1 ? [] : p.missions.map((s, i) => s === best ? i : -1).filter(i => i >= 0);
}

/** Suggested diplomas, each with the missions that point to it. */
function suggestions(p) {
  const out = [];
  strongMissions(p).forEach(i => SKILLS[i].dips.forEach(d => {
    let row = out.find(o => o.dip === d);
    if (!row) { row = { dip: d, missions: [] }; out.push(row); }
    row.missions.push(i);
  }));
  return out;
}

function suitableDiplomaList(p) { return suggestions(p).map(s => s.dip); }

/* ======================= the email ======================= */

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function starText(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }
function missionList(ids) {
  const names = ids.map(i => SKILLS[i].mission);
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
}

function buildEmailHtml(player, p) {
  const name = esc(player.name || 'Engineer');
  const sug = suggestions(p);
  const stat = (label, value) =>
    `<td style="padding:12px 8px;background:#12264d;border-radius:10px;text-align:center;width:25%">
       <div style="font-size:22px;font-weight:700;color:#ffffff">${value}</div>
       <div style="font-size:12px;color:#9fb3d9">${label}</div></td>`;
  const missions = SKILLS.map((s, i) =>
    `<tr><td style="padding:9px 0;border-top:1px solid #1d3566">
       <div style="font-weight:700;color:#ffffff">${i + 1}. ${esc(s.mission)} <span style="color:#ff8a3d;font-weight:400">· ${esc(s.role)}</span></div>
       <div style="color:#9fb3d9;font-size:13px">You used ${esc(s.used)}</div></td>
     <td style="padding:9px 0 9px 12px;border-top:1px solid #1d3566;color:#ffd166;font-size:18px;white-space:nowrap;text-align:right">${starText(p.missions[i])}</td></tr>`).join('');
  const sugRows = sug.map(s =>
    `<tr><td style="padding:10px 14px;background:#12264d;border-left:4px solid #b4f03c;border-radius:8px">
       <div style="font-size:17px;font-weight:700;color:#b4f03c">${esc(s.dip)}</div>
       <div style="font-size:13px;color:#c8d6f0">You did best in ${esc(missionList(s.missions))}, which uses skills from this diploma.</div></td></tr>
     <tr><td style="height:8px"></td></tr>`).join('');
  const tips = p.tips.map(t => `<li style="margin:4px 0">${esc(t)}</li>`).join('');
  return `<div style="background:#081226;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#e6eefc">
  <div style="max-width:600px;margin:0 auto;background:#0d1d3d;border-radius:16px;padding:28px">
    <div style="color:#1fd8c8;font-size:13px;font-weight:700">SMART MOVE: ROBOT MISSION · ${esc(SETTINGS.EVENT_NAME)}</div>
    <p style="margin:18px 0 4px;font-size:16px">Hi ${name}, thanks for playing! Here are your results.</p>
    <h1 style="margin:0 0 6px;font-size:30px;color:#ffffff">${esc(p.rating)}</h1>
    <p style="margin:0 0 6px;color:#c8d6f0">${esc(RATINGS[p.rating] || '')}</p>
    ${p.delivered ? '' : '<p style="color:#ff8a3d;font-weight:700;margin:0">Mission incomplete. You identified improvements for the next deployment.</p>'}

    <h2 style="font-size:18px;color:#ffffff;margin:22px 0 8px">Your game scores</h2>
    <table role="presentation" cellspacing="6" cellpadding="0" style="width:100%;border-collapse:separate;margin:0 -6px"><tr>
      ${stat('stars out of 18', p.stars)}${stat('robot ready', p.ready + '%')}${stat('coins left', p.budget)}${stat('Eco points', p.eco)}
    </tr></table>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;margin-top:8px">${missions}</table>

    ${sug.length ? `<h2 style="font-size:18px;color:#ffffff;margin:24px 0 4px">Diplomas we suggest for you</h2>
    <p style="margin:0 0 10px;color:#9fb3d9;font-size:14px">Based on the missions where you scored highest.</p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width:100%">${sugRows}</table>` : ''}

    ${tips ? `<h2 style="font-size:18px;color:#ffffff;margin:20px 0 4px">Improvements for your next deployment</h2><ul style="padding-left:20px;color:#c8d6f0;margin:6px 0">${tips}</ul>` : ''}
    <p style="margin-top:24px;color:#9fb3d9;font-size:13px">Thanks for visiting us at ${esc(SETTINGS.EVENT_NAME)}. You received this email because you asked for your results after playing Smart Move: Robot Mission.</p>
  </div></div>`;
}

function buildEmailText(player, p) {
  const L = ['Hi ' + (player.name || 'Engineer') + ', thanks for playing! Here are your results.', '',
    p.rating + ': ' + (RATINGS[p.rating] || ''), ''];
  if (!p.delivered) L.push('Mission incomplete. You identified improvements for the next deployment.', '');
  L.push('YOUR GAME SCORES', p.stars + '/18 stars · ' + p.ready + '% robot ready · ' + p.budget + ' coins left · ' + p.eco + ' Eco points');
  SKILLS.forEach((s, i) => L.push((i + 1) + '. ' + s.mission + ' (' + s.role + '): ' + starText(p.missions[i])));
  const sug = suggestions(p);
  if (sug.length) {
    L.push('', 'DIPLOMAS WE SUGGEST FOR YOU (based on the missions where you scored highest)');
    sug.forEach(s => L.push('- ' + s.dip + ': you did best in ' + missionList(s.missions) + '.'));
  }
  if (p.tips.length) { L.push('', 'IMPROVEMENTS FOR YOUR NEXT DEPLOYMENT'); p.tips.forEach(t => L.push('- ' + t)); }
  L.push('', 'Thanks for visiting us at ' + SETTINGS.EVENT_NAME + '.');
  return L.join('\n');
}

/** Sends a sample email to yourself so you can check how it looks. */
function sendTestEmail() {
  const body = 'Engineering-Innovator.S15.R82.B46.E46.M333222.T035.D1';
  const me = Session.getEffectiveUser().getEmail();
  Logger.log(sendProfile({ name: 'Test Player', email: me }, parseProfile(body + '.C' + profileCheck(body))) + ' to ' + me);
}
