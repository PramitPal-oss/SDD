import ExcelJS from "exceljs";
import { EMPLOYEE_IMPORT_HEADERS } from "./employee-import.columns.js";
import { IMPORTABLE_ROLES } from "./employee-import.types.js";

/**
 * Fictional example rows.
 *
 * Several rows rather than one, because the revised import describes relationships and a single row
 * cannot show one. Together they form a complete, self-consistent organisation: an organisation-level
 * authority at the top, an HR Vice President reporting to them, an HR business partner mapped to
 * Engineering in Bengaluru, a manager, and an employee reporting to that manager. Every employee in
 * the same department and location names the same Assigned HR, which is what the import validates.
 *
 * The workbook contains no live employee data, credentials, formulas or macros.
 */
const FICTIONAL_EXAMPLE_ROWS = [
  //  ID          First     Last             Email                            Manager       Dept   Loc    Position                    Status    HR           HRVP         Roles               Portal User ID
  ["SAMPLE999", "Sample", "Authority",     "sample.authority@example.com",  "",           "OPS", "DEL", "CHIEF_RESOURCING_OFFICER", "ACTIVE", "SAMPLE900", "SAMPLE900", "CRO",              "sample.authority"],
  ["SAMPLE900", "Sample", "Vicepresident", "sample.vp@example.com",         "SAMPLE999",  "HR",  "BLR", "HR_VICE_PRESIDENT",        "ACTIVE", "SAMPLE900", "SAMPLE900", "EMPLOYEE;HRVP",    "sample.vp"],
  ["SAMPLE010", "Sample", "Partner",       "sample.partner@example.com",    "SAMPLE900",  "ENG", "BLR", "HR_BUSINESS_PARTNER",      "ACTIVE", "SAMPLE010", "SAMPLE900", "EMPLOYEE;HR",      "sample.partner"],
  ["SAMPLE020", "Sample", "Manager",       "sample.manager@example.com",    "SAMPLE999",  "ENG", "BLR", "MANAGER",                  "ACTIVE", "SAMPLE010", "SAMPLE900", "EMPLOYEE;MANAGER", "sample.manager"],
  // A blank Portal User ID is valid: it derives from the corporate email, which is already unique.
  ["SAMPLE001", "Sample", "Employee",      "sample.employee@example.com",   "SAMPLE020",  "ENG", "BLR", "SOFTWARE_ENGINEER",        "ACTIVE", "SAMPLE010", "SAMPLE900", "EMPLOYEE",         ""],
];

const COLUMN_NOTES: Array<[string, string]> = [
  ["Employee ID", "Organisation-assigned unique identifier. Required."],
  ["Manager Employee ID", "Employee ID of the reporting manager. Blank only for a legitimate top-level employee. An HR or HRVP user must have one."],
  ["Assigned HR Employee ID", "Required. Must name an employee holding HR or HRVP. Every employee in the same department and location must name the same HR."],
  ["Assigned HRVP Employee ID", "Optional. Must name an employee holding HRVP. Every employee in the same department must name the same HRVP."],
  ["Portal Roles", `Semicolon separated. Allowed: ${IMPORTABLE_ROLES.join(", ")}. Blank means EMPLOYEE.`],
  ["Portal User ID", "The identifier this employee signs in as. Blank derives it from the corporate email. Must be unique across the portal, at most 150 characters, no spaces."],
];

function columnLetter(index: number): string {
  let value = index + 1;
  let letters = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    letters = String.fromCharCode(65 + remainder) + letters;
    value = Math.floor((value - 1) / 26);
  }
  return letters;
}

export async function generateEmployeeImportTemplate(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Employee Internal Transfer Portal";
  workbook.created = new Date(0);
  const sheet = workbook.addWorksheet("Employees", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.addRow([...EMPLOYEE_IMPORT_HEADERS]);
  for (const row of FICTIONAL_EXAMPLE_ROWS) sheet.addRow(row);

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1D4ED8" },
  };
  header.alignment = { vertical: "middle", horizontal: "center" };
  header.height = 24;
  sheet.columns.forEach((column, index) => {
    column.width = Math.max(18, EMPLOYEE_IMPORT_HEADERS[index].length + 2);
  });
  sheet.autoFilter = { from: "A1", to: `${columnLetter(EMPLOYEE_IMPORT_HEADERS.length - 1)}1` };

  const referenceSheet = workbook.addWorksheet("Reference Data", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  referenceSheet.addRow([
    "Department Code",
    "Department Name",
    "Location Code",
    "Location Name",
    "Job Position Code",
    "Job Position Name",
  ]);
  const departments = [
    ["ENG", "Engineering"], ["HR", "Human Resources"], ["FIN", "Finance"],
    ["OPS", "Operations"], ["SALES", "Sales"], ["MKT", "Marketing"],
    ["IT", "Information Technology"], ["LEGAL", "Legal"], ["RND", "Research & Development"],
    ["CS", "Customer Success"], ["PROD", "Product Management"], ["QA", "Quality Assurance"],
  ];
  const locations = [
    ["KOL", "Kolkata"], ["BLR", "Bengaluru"], ["HYD", "Hyderabad"],
    ["PUNE", "Pune"], ["DEL", "Delhi"], ["MUM", "Mumbai"], ["CHN", "Chennai"],
    ["NOIDA", "Noida"], ["AHM", "Ahmedabad"],
  ];
  const positions = [
    ["SOFTWARE_ENGINEER", "Software Engineer"], ["SENIOR_ENGINEER", "Senior Engineer"],
    ["LEAD_ENGINEER", "Lead Engineer"], ["QA_ENGINEER", "QA Engineer"],
    ["SUPPORT_ENGINEER", "Support Engineer"], ["ANALYST", "Analyst"],
    ["MANAGER", "Manager"], ["SENIOR_MANAGER", "Senior Manager"],
    ["PRODUCT_MANAGER", "Product Manager"], ["HR_EXECUTIVE", "HR Executive"],
    ["HR_BUSINESS_PARTNER", "HR Business Partner"], ["HR_VICE_PRESIDENT", "HR Vice President"],
    ["CHIEF_RESOURCING_OFFICER", "Chief Resourcing Officer"],
    ["FINANCE_ANALYST", "Finance Analyst"], ["ACCOUNTANT", "Accountant"],
    ["OPERATIONS_EXECUTIVE", "Operations Executive"], ["SALES_EXECUTIVE", "Sales Executive"],
    ["LEGAL_COUNSEL", "Legal Counsel"],
  ];
  const referenceRows = Math.max(departments.length, locations.length, positions.length);
  for (let index = 0; index < referenceRows; index += 1) {
    referenceSheet.addRow([
      ...(departments[index] ?? ["", ""]),
      ...(locations[index] ?? ["", ""]),
      ...(positions[index] ?? ["", ""]),
    ]);
  }
  const referenceHeader = referenceSheet.getRow(1);
  referenceHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  referenceHeader.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF475569" } };
  referenceSheet.columns.forEach((column) => { column.width = 26; });

  const notesSheet = workbook.addWorksheet("Column Rules");
  notesSheet.addRow(["Column", "Rule"]);
  for (const note of COLUMN_NOTES) notesSheet.addRow(note);
  const notesHeader = notesSheet.getRow(1);
  notesHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  notesHeader.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF475569" } };
  notesSheet.getColumn(1).width = 30;
  notesSheet.getColumn(2).width = 110;

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
