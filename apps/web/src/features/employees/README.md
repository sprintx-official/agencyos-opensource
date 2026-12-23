# Employees

Standalone HR employee records for owners and HR users.

## Structure

- `index.tsx` — `EmployeesPage` (`/employees`, `/employees/:employeeId`); `employee-profile-modal.tsx` — profile modal opened from other pages.
- `components/` — list toolbar, table row and card (`employee-collection` picks one), shared badges, context menu, create/edit/delete forms, detail sections, attendance and leave tabs.
- `lib/` — `employee-list` (Current/Former/All, sorting, search), `employee-view-store` (remembered Table/Cards choice), `employee-profile-tabs`, `employee-profile-navigation`.
- `api/employees.ts` — TanStack Query hooks; `types.ts` — record types.

- `/employees` shows the workforce as a table or as cards (Table/Cards switch, remembered on this device), sorted by name. It opens on Current staff (Active and On leave); Former (Resigned and Terminated) and All are one click away. A search across name, code, department and designation narrows it further, within the chosen group. Cards show name, role, department and status. Cards open and right-click exactly like rows. Opening a row shows the employee record in a modal with Overview, Attendance, Leave, and Documents tabs.
- Identity appears once. The drawer header owns the name and code, so the detail sections below it are titled by what they contain (`Employment`) rather than repeating the employee.
- Edit Employee can correct the linked active user. Selecting a destination loads that user's account identity fields before saving.
- Right-click an employee in the directory to delete the employee record. The AgencyOS user account is preserved.

- Use **Employee settings** to manage the Department and Designation choices used by the create and edit forms. Use **Overview → Shift** to assign, change, or clear a shift.
- **Attendance** includes the employee’s Monthly and Yearly calendars. **Documents** stores the two CNIC images and other HR attachments. Owners and HR can access these files.
