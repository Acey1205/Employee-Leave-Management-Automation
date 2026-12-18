const WEB_APP_URL = "REPLACE_WITH_YOUR_OWN_DEPLOYED_WEB_APP_URL";

const REMINDER_COL = 17; // Column Q
const MIN_DAYS_BEFORE_REMINDER = 3; // Reminder sent when more than 2 days left before requested leave days

function getResponsesSheet() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Form Responses 4");
}

function getEmployeesSheet() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Employees");
}

// ===== Helper: Force sheet date to local midnight (Pakistan time) =====
function parseDateFromSheet(cellValue) {
  const d = new Date(cellValue);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()); // local midnight
}

// ===== Helper: Get holidays from Holidays sheet =====
function getHolidays() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Holidays");
  const data = sheet.getRange("A2:A").getValues(); // skip header
  const holidays = [];
  data.forEach(row => {
    if (row[0] instanceof Date) { // only real dates
      holidays.push(new Date(row[0].getFullYear(), row[0].getMonth(), row[0].getDate()));
    }
  });
  return holidays;
}

// ===== Helper: Half Days time display =====
function formatLeaveDate(fromDate, toDate, leaveCategory) {
  const fullFrom = Utilities.formatDate(fromDate, "Asia/Singapore", "dd MMM yyyy");
  const fullTo = Utilities.formatDate(toDate, "Asia/Singapore", "dd MMM yyyy");

  if (leaveCategory === "Half Day: First Half") {
    return {
      from: `${fullFrom}, 9:00 AM`,
      to: `${fullFrom}, 1:00 PM`
    };
  } else if (leaveCategory === "Half Day: Second Half") {
    return {
      from: `${fullFrom}, 1:00 PM`,
      to: `${fullFrom}, 5:00 PM`
    };
  } else {
    return {
      from: fullFrom,
      to: fullTo
    };
  }
}

// ===== Helper: Calculate leave days, excluding weekends and holidays, handle half-days =====
function calculateLeaveDays(fromDate, toDate, leaveCategory) {
  // Hardcoded holidays as YYYY-MM-DD strings
  const holidays = [
    "2026-02-05", // Kashmir Solidarity Day
    "2026-03-23", // Pakistan Day
    "2026-05-01", // Labour Day
    "2026-08-14", // Independence Day
    "2026-11-09", // Allama Iqbal Day
    "2026-12-25", // Quaid-e-Azam Day / Christmas
    "2026-03-30", // Eid-ul-Fitr (Day 1)
    "2026-03-31", // Eid-ul-Fitr (Day 2)
    "2026-04-01", // Eid-ul-Fitr (Day 3)
    "2026-06-07", // Eid-ul-Azha (Day 1)
    "2026-06-08", // Eid-ul-Azha (Day 2)
    "2026-06-09", // Eid-ul-Azha (Day 3)
    "2026-07-05", // Ashura (9 Muharram)
    "2026-07-06", // Ashura (10 Muharram)
    "2026-09-06"  // Eid Milad-un-Nabi
  ];

  let count = 0;
  let current = new Date(fromDate);

  while (current <= toDate) {
    const day = current.getDay(); // 0=Sun, 6=Sat
    const isWeekend = (day === 0 || day === 6);
    const yyyy = current.getFullYear();
    const mm = (current.getMonth() + 1).toString().padStart(2, "0");
    const dd = current.getDate().toString().padStart(2, "0");
    const currentStr = `${yyyy}-${mm}-${dd}`;
    const isHoliday = holidays.includes(currentStr);

    if (!isWeekend && !isHoliday) count++;
    current.setDate(current.getDate() + 1);
  }

  // Handle half-days
  if (leaveCategory === "Half Day: First Half" || leaveCategory === "Half Day: Second Half") {
    return 0.5;
  }

  return count;
}

// ===== Helper: Calculate days before leave =====
function daysBeforeLeave(fromDate) {
  const now = new Date();
  const pakistanOffset = 5 * 60 * 60 * 1000;
  const todayPakistan = new Date(now.getTime() + pakistanOffset);
  todayPakistan.setHours(0,0,0,0);

  const diffMs = fromDate.getTime() - todayPakistan.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

// ===== Inform HR & Manager =====
function sendHrNotification(row) {
  const sheet = getResponsesSheet();

  const empEmail = sheet.getRange(row, 6).getValue();
  const empName = sheet.getRange(row, 8).getValue();
  const leaveCategory = sheet.getRange(row, 7).getValue();

  const rawFromDate = parseDateFromSheet(sheet.getRange(row, 3).getValue());
  const rawToDate = parseDateFromSheet(sheet.getRange(row, 4).getValue());

  const formattedDates = formatLeaveDate(rawFromDate, rawToDate, leaveCategory);
  const fromDateStr = formattedDates.from;
  const toDateStr = formattedDates.to;

  const leaveDays = sheet.getRange(row, 9).getValue();
  const remainingBalance = sheet.getRange(row, 12).getValue();

  const daysBefore = daysBeforeLeave(rawFromDate);

  let automationNote = "";
  if (daysBefore >= MIN_DAYS_BEFORE_REMINDER) {
    automationNote = `
      This request was submitted with prior notice of more than two days to the leave start date.
      If the supervisor does not respond, the system will automatically issue a reminder 2 days before the requested dates.
    `;
  } else {
    automationNote = `
      This request was submitted on short notice within two days of the leave start date.
      No automated reminder will be sent. HR may follow up manually if required.
    `;
  }

  const employeesSheet = getEmployeesSheet();
  const empRow = employeesSheet.createTextFinder(empEmail).findNext().getRow();
  
  const supervisorEmail = employeesSheet.getRange(empRow, 5).getValue(); // Column E
  const hrEmail = employeesSheet.getRange(empRow, 6).getValue();         // Column F
  const managerEmail = employeesSheet.getRange(empRow, 7).getValue();   // NEW: Column G - Manager Email

  const subject = `Leave Request Logged (System Record): ${empName}`;

  const htmlBody = `
    <div style="font-family: Arial; max-width:600px; border:1px solid #ddd; border-radius:10px; padding:20px;">
      <h3>Leave Request Logged</h3>

      <p><strong>Employee:</strong> ${empName}</p>
      <p><strong>Email:</strong> ${empEmail}</p>
      <p><strong>Supervisor:</strong> ${supervisorEmail}</p>
      <p><strong>Leave Type:</strong> ${leaveCategory}</p>
      <p><strong>Leave Period:</strong> ${fromDateStr} → ${toDateStr}</p>
      <p><strong>Days Requested:</strong> ${leaveDays}</p>
      <p><strong>Remaining Balance:</strong> ${remainingBalance} days</p>
      <p style="font-size:12px; color:#666;">
        Supervisor listed above is responsible for approving or rejecting this request.
      </p>

      <hr>

      <p style="font-size:13px; color:#555;">
        ${automationNote}
      </p>

      <p style="font-size:12px; color:#777;">
        This email is generated automatically for HR documentation and tracking purposes.
      </p>
    </div>
  `;

  // Send to HR
  MailApp.sendEmail({
    to: hrEmail,
    subject,
    htmlBody
  });

  // Send to Manager (if the cell is not empty)
  if (managerEmail && managerEmail.trim() !== "") {
    MailApp.sendEmail({
      to: managerEmail,
      subject,
      htmlBody
    });
  }
}

// ===== Form Submit Handler =====
function onFormSubmit(e) {
  const sheet = getResponsesSheet();
  const row = e.range.getRow();

  const STATUS_COL = 13; // M
  const FINAL_COL = 16;  // P

  const status = sheet.getRange(row, STATUS_COL).getValue();

  const leaveCategory = sheet.getRange(row, 7).getValue(); // G
  const fromDate = parseDateFromSheet(sheet.getRange(row, 3).getValue())
  const toDate = parseDateFromSheet(sheet.getRange(row, 4).getValue())

  // ===== Calculate leave days and update sheet =====
  const leaveDays = calculateLeaveDays(fromDate, toDate, leaveCategory);
  sheet.getRange(row, 9).setValue(leaveDays); // column I = Days Requested

  // ===== Half-day validation =====
  if ((leaveCategory === "Half Day: First Half" || leaveCategory === "Half Day: Second Half") 
      && fromDate.getTime() !== toDate.getTime()) {
    sheet.getRange(row, FINAL_COL).setValue("Rejected"); // Final Status
    sheet.getRange(row, 14).setValue("Rejected"); // Manager Approval
    notifyEmployee(row, "rejected", "Half-day leave can only be requested for a single day.");
    return;
  }

  const now = new Date();
  const pakistanTimeOffset = 5*60; // UTC+5 in minutes
  const nowPakistan = new Date(now.getTime() + pakistanTimeOffset*60*1000);

  // ===== Prevent same-day leave after 6 PM =====
//  if (fromDate.toDateString() === nowPakistan.toDateString() && nowPakistan.getHours() >= 18) {
//    sheet.getRange(row, FINAL_COL).setValue("Rejected");
//    sheet.getRange(row, 14).setValue("Rejected");
//    notifyEmployee(row, "rejected", "Same-day leave requests must be submitted before 6 PM.");
//    return;
//  }

  // ===== Auto-reject if quota exceeded =====
  if (status !== "✅ Within quota") {
    sheet.getRange(row, FINAL_COL).setValue("Rejected");
    sheet.getRange(row, 14).setValue("Rejected");
    notifyEmployee(row, "rejected", "Leave exceeds available quota.");
    return;
  }

  // ===== Send approval request to supervisor =====
  sendApprovalEmail(row);

  // ===== Inform HR for bookkeeping =====
  sendHrNotification(row);
}

// ===== Send Approval Email to Supervisor =====
function sendApprovalEmail(row) {
  const sheet = getResponsesSheet();
  const empEmail = sheet.getRange(row, 6).getValue();
  const empName = sheet.getRange(row, 8).getValue();

  const leaveCategory = sheet.getRange(row, 7).getValue(); // Full/Half
  
  const rawFromDate = parseDateFromSheet(sheet.getRange(row, 3).getValue());
  const rawToDate = parseDateFromSheet(sheet.getRange(row, 4).getValue());

  const formattedDates = formatLeaveDate(rawFromDate, rawToDate, leaveCategory);
  const fromDateStr = formattedDates.from;
  const toDateStr = formattedDates.to;

  const leaveDays = sheet.getRange(row, 9).getValue();
  const remainingBefore = sheet.getRange(row, 12).getValue(); // Remaining leave
  const reason = sheet.getRange(row, 5).getValue(); // E - Reason/Comments

  // ===== Current Leave Period =====
  const periodStartRaw = sheet.getRange(row, 10).getValue(); // column J = leave period start
  const periodStart = Utilities.formatDate(periodStartRaw, "Asia/Singapore", "dd MMM yyyy");

  const periodEndRaw = new Date(periodStartRaw);
  periodEndRaw.setFullYear(periodEndRaw.getFullYear() + 1);
  periodEndRaw.setDate(periodEndRaw.getDate() - 1); // day before next anniversary
  const periodEnd = Utilities.formatDate(periodEndRaw, "Asia/Singapore", "dd MMM yyyy");

  // Get supervisor and HR emails dynamically
  const employeesSheet = getEmployeesSheet();
  const empRow = employeesSheet.createTextFinder(empEmail).findNext().getRow();
  const supervisorEmail = employeesSheet.getRange(empRow, 5).getValue();
  const hrEmail = employeesSheet.getRange(empRow, 6).getValue();

  const approveUrl = `${WEB_APP_URL}?action=approve&row=${row}&decision=approve`;
  const rejectUrl = `${WEB_APP_URL}?action=approve&row=${row}&decision=reject`;

  const subject = `Leave Approval Required: ${empName}`;
  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width:600px; border:1px solid #ddd; border-radius:10px; padding:25px; background:#f9f9f9;">
      <h2 style="color:#2c3e50; margin-top:0;">Leave Approval Request</h2>
      <p><strong>Employee:</strong> ${empName}</p>
      <p><strong>From:</strong> ${fromDateStr}</p>
      <p><strong>To:</strong> ${toDateStr}</p>
      <p><strong>Leave Category:</strong> ${leaveCategory}</p>
      <p><strong>Days Requested:</strong> ${leaveDays}</p>
      <p><strong>Remaining Leave Balance:</strong> ${remainingBefore} days</p>
      <p><strong>Current Leave Entitlement Period:</strong> ${periodStart} – ${periodEnd}</p>
      <p><strong>Reason for Leave:</strong> ${reason || "No reason provided."}</p>

      <div style="margin-top:30px; text-align:center;">
        <a href="${approveUrl}" 
           style="display:inline-block; background:#28a745; color:#fff; padding:16px 30px; margin-right:15px; text-decoration:none; border-radius:8px; font-weight:bold; font-size:16px;">
          Approve
        </a>
        <a href="${rejectUrl}" 
           style="display:inline-block; background:#dc3545; color:#fff; padding:16px 30px; text-decoration:none; border-radius:8px; font-weight:bold; font-size:16px;">
          Reject
        </a>
      </div>
      <p style="margin-top:30px; font-size:12px; color:#777;">Click a button to approve or reject this leave request.</p>
    </div>
  `;

  MailApp.sendEmail({
    to: supervisorEmail,
    subject: subject,
    htmlBody: htmlBody
  });
}

// ===== Send Reminder Email to Supervisor =====
function sendSupervisorReminder(row) {
  const sheet = getResponsesSheet();

  const finalStatus = sheet.getRange(row, 16).getValue();
  const managerStatus = sheet.getRange(row, 14).getValue();
  if (finalStatus || managerStatus) return;

  const rawFromDate = parseDateFromSheet(sheet.getRange(row, 3).getValue());
  if (daysBeforeLeave(rawFromDate) < MIN_DAYS_BEFORE_REMINDER) return;

  const empName = sheet.getRange(row, 8).getValue();
  const leaveCategory = sheet.getRange(row, 7).getValue();
  const leaveDays = sheet.getRange(row, 9).getValue();
  const reason = sheet.getRange(row, 5).getValue();

  const formattedDates = formatLeaveDate(
    rawFromDate,
    parseDateFromSheet(sheet.getRange(row, 4).getValue()),
    leaveCategory
  );

  const employeesSheet = getEmployeesSheet();
  const empEmail = sheet.getRange(row, 6).getValue();
  const empRow = employeesSheet.createTextFinder(empEmail).findNext().getRow();
  const supervisorEmail = employeesSheet.getRange(empRow, 5).getValue();

  const approveUrl = `${WEB_APP_URL}?action=approve&row=${row}&decision=approve`;
  const rejectUrl = `${WEB_APP_URL}?action=approve&row=${row}&decision=reject`;

  const subject = `Reminder: Pending Leave Approval for ${empName}`;

  const htmlBody = `
    <div style="font-family: Arial; max-width:600px; border:1px solid #ddd; border-radius:10px; padding:25px;">
      <h2 style="color:#b45309;">Pending Approval Reminder</h2>

      <p>
        This is an <strong>automated reminder</strong> from the leave management system.
        A leave request submitted earlier is still awaiting your decision,
        and the requested leave date is approaching.
      </p>

      <p><strong>Employee:</strong> ${empName}</p>
      <p><strong>Leave Period:</strong> ${formattedDates.from} → ${formattedDates.to}</p>
      <p><strong>Leave Type:</strong> ${leaveCategory}</p>
      <p><strong>Days Requested:</strong> ${leaveDays}</p>
      <p><strong>Reason:</strong> ${reason || "No reason provided."}</p>

      <div style="margin-top:30px; text-align:center;">
        <a href="${approveUrl}" style="background:#16a34a; color:#fff; padding:14px 26px; text-decoration:none; border-radius:6px; margin-right:12px;">
          Approve
        </a>
        <a href="${rejectUrl}" style="background:#dc2626; color:#fff; padding:14px 26px; text-decoration:none; border-radius:6px;">
          Reject
        </a>
      </div>

      <p style="margin-top:25px; font-size:12px; color:#777;">
        This reminder was generated automatically because no response has been recorded yet.
      </p>
    </div>
  `;

  MailApp.sendEmail({
    to: supervisorEmail,
    subject,
    htmlBody
  });

  sheet.getRange(row, REMINDER_COL).setValue("TRUE");
}

// ===== Process Approval/Rejection =====
function doGet(e) {
  const row = Number(e.parameter.row);
  const decision = e.parameter.decision; // approve or reject
  const sheet = getResponsesSheet();

  const finalStatus = sheet.getRange(row, 16).getValue(); // P
  const managerStatus = sheet.getRange(row, 14).getValue(); // N

  // Prevent double approvals
  if (finalStatus === "Approved" || finalStatus === "Rejected") {
    return HtmlService.createHtmlOutput("<h3>This request has already been finalized.</h3>");
  }
  if (managerStatus) {
    return HtmlService.createHtmlOutput("<h3>Manager decision already recorded.</h3>");
  }

  if (decision === "approve") {
    sheet.getRange(row, 14).setValue("Approved"); // Manager approval
    sheet.getRange(row, 16).setValue("Approved"); // Final Status
    sendFinalEmail(row);
  } else if (decision === "reject") {
    sheet.getRange(row, 14).setValue("Rejected");
    sheet.getRange(row, 16).setValue("Rejected");
    notifyEmployee(row, "rejected", "Leave request rejected by supervisor.");
  }

  return HtmlService.createHtmlOutput("<h3>Decision recorded successfully. You may close this tab.</h3>");
}

// ===== Final Email to Employee (CC Supervisor + HR) =====
function sendFinalEmail(row) {
  const sheet = getResponsesSheet();
  const empEmail = sheet.getRange(row, 6).getValue();
  const empName = sheet.getRange(row, 8).getValue();

  const leaveCategory = sheet.getRange(row, 7).getValue();

  const rawFromDate = parseDateFromSheet(sheet.getRange(row, 3).getValue());
  const rawToDate = parseDateFromSheet(sheet.getRange(row, 4).getValue());

  const formattedDates = formatLeaveDate(rawFromDate, rawToDate, leaveCategory);
  const fromDateStr = formattedDates.from;
  const toDateStr = formattedDates.to;

  const leaveDays = sheet.getRange(row, 9).getValue();
  const remaining = sheet.getRange(row, 12).getValue();

  // ===== Current Leave Period =====
  const periodStartRaw = sheet.getRange(row, 10).getValue(); // column J = leave period start
  const periodStart = Utilities.formatDate(periodStartRaw, "Asia/Singapore", "dd MMM yyyy");

  const periodEndRaw = new Date(periodStartRaw);
  periodEndRaw.setFullYear(periodEndRaw.getFullYear() + 1);
  periodEndRaw.setDate(periodEndRaw.getDate() - 1); // day before next anniversary
  const periodEnd = Utilities.formatDate(periodEndRaw, "Asia/Singapore", "dd MMM yyyy");

  // Pull supervisor + HR dynamically
  const employeesSheet = getEmployeesSheet();
  const empRow = employeesSheet.createTextFinder(empEmail).findNext().getRow();
  const supervisorEmail = employeesSheet.getRange(empRow, 5).getValue();
  const hrEmail = employeesSheet.getRange(empRow, 6).getValue();

  const htmlBody = `
    <div style="font-family: Arial;">
      <h2>Leave Approved</h2>
      <p><strong>Employee:</strong> ${empName}</p>
      <p><strong>From:</strong> ${fromDateStr}</p>
      <p><strong>To:</strong> ${toDateStr}</p>
      <p><strong>Leave Category:</strong> ${leaveCategory}</p>
      <p><strong>Days Taken:</strong> ${leaveDays}</p>
      <p><strong>Remaining Balance:</strong> ${remaining} days</p>
      <p><strong>Current Leave Entitlement Period:</strong> ${periodStart} – ${periodEnd}</p>
    </div>
  `;

  MailApp.sendEmail({
    to: empEmail,
    cc: supervisorEmail + "," + hrEmail,
    subject: "Leave Approved",
    htmlBody: htmlBody
  });
}

// ===== Notify Employee if Rejected =====
function notifyEmployee(row, status, reason = "") {
  const sheet = getResponsesSheet();
  const email = sheet.getRange(row, 6).getValue();
  const remaining = sheet.getRange(row, 12).getValue();

  // ===== Current Leave Period =====
  const periodStartRaw = sheet.getRange(row, 10).getValue(); // column J = leave period start
  const periodStart = Utilities.formatDate(periodStartRaw, "Asia/Singapore", "dd MMM yyyy");

  const periodEndRaw = new Date(periodStartRaw);
  periodEndRaw.setFullYear(periodEndRaw.getFullYear() + 1);
  periodEndRaw.setDate(periodEndRaw.getDate() - 1); // day before next anniversary
  const periodEnd = Utilities.formatDate(periodEndRaw, "Asia/Singapore", "dd MMM yyyy");  

  const subject = status === "approved" ? "Leave Request Approved" : "Leave Request Rejected";
  const htmlBody = status === "approved"
    ? `<div style="font-family: Arial;"><h2>Leave Approved</h2><p>Your leave request has been approved.</p><p><strong>Remaining balance:</strong> ${remaining} days</p></div>`
    : `<div style="font-family: Arial;"><h2>Leave Rejected</h2><p>Your leave request was rejected.</p><p><strong>Reason:</strong> ${reason}</p><p><strong>Remaining balance:</strong> ${remaining} days</p><p><strong>Current Leave Entitlement Period:</strong> ${periodStart} – ${periodEnd}</p></div>`;

  MailApp.sendEmail({
    to: email,
    subject: subject,
    htmlBody: htmlBody
  });
}

// ===== Automatic Reminder (Trigger function) =====
function processSupervisorReminders() {
  const sheet = getResponsesSheet();
  const lastRow = sheet.getLastRow();

  for (let row = 2; row <= lastRow; row++) {
    const reminderStatus = sheet.getRange(row, REMINDER_COL).getValue();
    if (reminderStatus === "TRUE") continue;

    sendSupervisorReminder(row);
  }
}