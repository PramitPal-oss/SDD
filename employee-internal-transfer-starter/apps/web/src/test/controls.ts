import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/**
 * Drives the vendored shadcn Combobox the way a user does: open the control, then pick the option
 * by its accessible name.
 *
 * The combobox is a Popover holding a cmdk list rather than a native `<select>` (ADR-0002), so a
 * test cannot set its value directly — and should not want to, since what matters is that a person
 * can find and choose the option.
 */
export async function chooseFromCombobox(field: RegExp, optionName: string | RegExp) {
  await userEvent.click(await screen.findByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: optionName }));
}

/**
 * Opens a combobox and types into its search field, without choosing anything.
 *
 * The search field is found by its placeholder: cmdk gives it `role="combobox"` too, so selecting
 * by role would be ambiguous with the trigger that opened it.
 */
export async function searchCombobox(field: RegExp, term: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: field }));
  const search = await screen.findByPlaceholderText(/search/i);
  await userEvent.type(search, term);
  return search;
}

/**
 * Enters an ISO date into the date picker's text field.
 *
 * Addressed as a textbox rather than by label, because the picker's calendar button is also
 * labelled after the same field ("Open calendar for Effective date").
 *
 * Typing is the affordance a test should use for a date far from today, exactly as a person would;
 * the calendar is for dates near today.
 */
export async function typeDate(field: RegExp, isoDate: string) {
  await userEvent.type(screen.getByRole('textbox', { name: field }), isoDate);
}
