import {expect, type Page} from '@playwright/test'

// v015 moves focus to the route heading on the next frame after navigation.
export async function fillOnEntry(page: Page, title: string, label: string, value: string) {
  const input = page.getByLabel(label, {exact: true})
  await input.waitFor({state: 'visible'})
  await expect(page.getByRole('heading', {level: 1, name: title, exact: true})).toBeFocused()
  await input.fill(value)
  await expect(input).toHaveValue(value)
}
