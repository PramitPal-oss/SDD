/** The columns of the employee workbook, in order. The template and the parser both read this list. */
export const COLUMNS = [
  'Employee Code', 'First Name', 'Last Name', 'Email', 'Department', 'Location', 'Role',
  'Reporting Manager', 'Assigned HR', 'HR Vice President', 'Skills', 'Total Experience',
  'Employment Status', 'Portal User ID', 'Portal Roles'
] as const;

export type Column = (typeof COLUMNS)[number];
export type RawRow = { rowNumber: number; cells: Record<Column, string> };

export const REQUIRED: Column[] = [
  'Employee Code', 'First Name', 'Last Name', 'Email', 'Department', 'Location', 'Role',
  'Total Experience', 'Employment Status'
];
