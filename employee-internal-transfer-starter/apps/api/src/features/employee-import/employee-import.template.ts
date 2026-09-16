import ExcelJS from "exceljs";
import { EMPLOYEE_IMPORT_HEADERS } from "./employee-import.columns.js";

const FICTIONAL_EXAMPLE_ROW = [
  "SAMPLE001",
  "Sample",
  "Employee",
  "sample.employee@example.com",
  "",
  "ENG",
  "BLR",
  "SOFTWARE_ENGINEER",
  "ACTIVE",
];

export async function generateEmployeeImportTemplate(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Employee Internal Transfer Portal";
  workbook.created = new Date(0);
  const sheet = workbook.addWorksheet("Employees", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.addRow([...EMPLOYEE_IMPORT_HEADERS]);
  sheet.addRow(FICTIONAL_EXAMPLE_ROW);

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
  sheet.autoFilter = { from: "A1", to: "I1" };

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
    ["IT", "Information Technology"], ["LEGAL", "Legal"],
  ];
  const locations = [
    ["KOL", "Kolkata"], ["BLR", "Bengaluru"], ["HYD", "Hyderabad"],
    ["PUNE", "Pune"], ["DEL", "Delhi"], ["MUM", "Mumbai"], ["CHN", "Chennai"],
  ];
  const positions = [
    ["SOFTWARE_ENGINEER", "Software Engineer"], ["SENIOR_ENGINEER", "Senior Engineer"],
    ["ANALYST", "Analyst"], ["MANAGER", "Manager"], ["HR_EXECUTIVE", "HR Executive"],
    ["FINANCE_ANALYST", "Finance Analyst"], ["OPERATIONS_EXECUTIVE", "Operations Executive"],
    ["SALES_EXECUTIVE", "Sales Executive"],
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

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
