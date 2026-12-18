/** Version 1.0 fictional workbook generator.
 * Run from a new blank Google spreadsheet. Does not send mail or deploy anything.
 */
function createV1DemoWorkbook() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (['Employees','Examples','Form Responses 4'].some(n => ss.getSheetByName(n))) throw new Error('Use a new blank spreadsheet.');
  const employees = ss.insertSheet('Employees');
  employees.getRange(1,1,4,7).setValues([
    ['Email Address','Name','Join Date','Annual Entitlement','Direct Supervisor','HR Manager','Manager'],
    ['alex@example.invalid','Alex Demo',new Date(2023,0,1),10,'lead@example.invalid','hr@example.invalid','manager@example.invalid'],
    ['sam@example.invalid','Sam Demo',new Date(2023,0,1),2,'lead@example.invalid','hr@example.invalid',''],
    ['jordan@example.invalid','Jordan Demo',new Date(2024,0,1),15,'lead@example.invalid','hr@example.invalid','']
  ]);
  employees.getRange('C2:C4').setNumberFormat('dd mmm yyyy');
  const headers = ['Timestamp','Leave Type','From Date','To Date','Reasoning/Comments','Email Address','Leave Category','Name','Leave Days Requested','Current Leave Year Start','Leave Taken This Year','Remaining leave','Status','Manager Approval','HR Approval','Final Status','Reminder'];
  const examples = ss.insertSheet('Examples'), live = ss.insertSheet('Form Responses 4');
  [examples,live].forEach(s=>s.getRange(1,1,1,headers.length).setValues([headers]));
  const year = new Date().getFullYear();
  const d = day=>new Date(year,0,day);
  const rows = [
    [d(1),'Annual',d(5),d(5),'Full-day approved','alex@example.invalid','Full Day'],
    [d(1),'Annual',d(6),d(6),'First-half approved','alex@example.invalid','Half Day: First Half'],
    [d(1),'Annual',d(7),d(7),'Second-half rejected','alex@example.invalid','Half Day: Second Half'],
    [d(1),'Annual',d(8),d(12),'Insufficient quota','sam@example.invalid','Full Day'],
    [d(1),'Annual',d(13),d(13),'Awaiting supervisor','jordan@example.invalid','Full Day']
  ];
  examples.getRange(2,1,rows.length,7).setValues(rows);
  for(let n=2;n<=rows.length+1;n++) {
    const formulas = [
      '=IF(F'+n+'="","",IFERROR(VLOOKUP(F'+n+',Employees!A:B,2,FALSE),"❌ Email not registered"))',
      '=IF(OR(F'+n+'="",C'+n+'="",D'+n+'=""),"",IF(C'+n+'=D'+n+',IF(G'+n+'="Full Day",1,IF(OR(G'+n+'="Half Day: First Half",G'+n+'="Half Day: Second Half"),0.5,1)),NETWORKDAYS(C'+n+',D'+n+')))',
      '=IF(F'+n+'="","",DATE(YEAR(TODAY())-IF(TODAY()<DATE(YEAR(TODAY()),MONTH(VLOOKUP(F'+n+',Employees!A:C,3,FALSE)),DAY(VLOOKUP(F'+n+',Employees!A:C,3,FALSE))),1,0),MONTH(VLOOKUP(F'+n+',Employees!A:C,3,FALSE)),DAY(VLOOKUP(F'+n+',Employees!A:C,3,FALSE))))',
      '=IF(F'+n+'="","",SUMIFS(I:I,F:F,F'+n+',C:C,">="&J'+n+',P:P,"Approved"))',
      '=IF(F'+n+'="","",VLOOKUP(F'+n+',Employees!A:D,4,FALSE)-K'+n+')',
      '=IF(F'+n+'="","",IF(OR(H'+n+'="❌ Email not registered",I'+n+'>L'+n+'),"❌ Exceeds quota","✅ Within quota"))'
    ];
    examples.getRange(n,8,1,6).setFormulas([formulas]);
  }
  examples.getRange('I2:I6').setValues([[1],[0.5],[0.5],[3],[1]]);
  examples.getRange('N2:Q6').setValues([['Approved','','Approved',''],['Approved','','Approved',''],['Rejected','','Rejected',''],['Rejected','','Rejected',''],['','','','']]);
  [examples,live].forEach(s=>{s.getRange('A2:A').setNumberFormat('dd mmm yyyy hh:mm');s.getRange('C2:D').setNumberFormat('dd mmm yyyy');s.getRange('J2:J').setNumberFormat('dd mmm yyyy');});
  [employees,examples,live].forEach(s=>{s.setFrozenRows(1);s.getRange(1,1,1,s.getLastColumn()).setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold');s.autoResizeColumns(1,s.getLastColumn());});
}
