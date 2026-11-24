# SavantLink SDK
The SavantLink SDK provides reusable React components, SCSS-based theming, and services for SavantLink frontend projects.
Table of Contents

## Tools
- React: JavaScript library for building user interfaces.
- SCSS: CSS preprocessor for modular and maintainable styles.
- Storybook: UI component explorer for developing and testing components in isolation.

## Getting Started
- Install Dependencies: To set up the SDK, install its dependencies:
```
yarn install
```
- View Components in Storybook: To explore the SDK's components in Storybook, run:
```
yarn storybook
```
This launches Storybook, typically accessible at http://localhost:6006.

## Linking the SDK Locally with Yalc
To test the SDK in a consumer application during development, link it locally using yalc:

- Ensure yalc is installed globally:
```
npm install -g yalc
```

- In the SDK's root directory, publish the SDK:
```
yalc publish
```

- In the consumer application's root directory, link the SDK:
```
yalc link @savantlink/sdk
```

OR

```
yalc link @savantlink/sdk
```


The SDK is now linked to the consumer application for local development.

## Publishing to the Public npm Registry

Authenticate with npm from the SDK root directory:

```bash
npm login
```

Increment the package version before publishing. For a backward-compatible fix, use a patch release:

```bash
npm version patch
```

Publish the scoped package to the public npm registry:

```bash
npm publish --access public
```

After upgrading the SDK in a Vite application, clear Vite's dependency cache and restart the development server when the old bundle is still being used:

```bash
rm -rf node_modules/.vite
yarn dev --force
```



*You are welcome 🚀*

### Table bulk selection

Pass `rowSelection` to show row checkboxes and a selected-count footer. Selection is controlled: store `selectedRowKeys` in your app and update it through `onChange`. Keys must be unique and stable across sorting and pagination.

```tsx
const [selectedRowKeys, setSelectedRowKeys] = useState<Array<string | number>>([])

<Table
  columns={columns}
  data={products}
  emptyState={{}}
  rowSelection={{
    getRowKey: (product) => product.id,
    getRowLabel: (product) => product.name,
    selectedRowKeys,
    onChange: setSelectedRowKeys,
    isRowSelectable: (product) => !product.locked,
    renderActions: (keys) => (
      <Button disabled={!keys.length} onClick={() => publishProducts(keys)}>
        Publish
      </Button>
    ),
  }}
/>
```

Select-all toggles eligible rows in the supplied `data` only, preserving keys from other pages. The header and footer checkboxes show a mixed state when some eligible rows are selected. `renderActions` receives all selected keys; the app handles bulk operations and clears selection after deletion or a dataset change when appropriate. Omitting `rowSelection` preserves the existing table behavior.

### Currency input

`CurrencyInput` reuses `Input` styling and separates the non-editable currency prefix from the amount. It supports controlled `value` and uncontrolled `defaultValue`, forwarded input refs, labels, hints, error messages, and native input events. Its default currency is `NGN`, precision is two decimal places, and negatives are disabled.

```tsx
import { useState } from 'react'
import { CurrencyInput } from '@savantlink/sdk/dist'

const AmountField = () => {
  const [amount, setAmount] = useState('100000.00')
  return <CurrencyInput label="Amount" name="amount" currency="NGN" value={amount} onChange={setAmount} />
}
```

`onChange(rawValue, valueAsNumber)` emits an **unformatted decimal string** first (`"100000.00"`, `"0."`), preserving trailing zeros and amounts beyond JavaScript's safe numeric precision. Empty input emits `("", null)`. With `allowNegative`, a standalone minus sign is an editable draft and emits `("-", null)`. The optional numeric argument uses JavaScript numbers; use the raw string when exact decimal precision matters.

The display uses commas for grouping and a period for decimals, independently of the currency symbol. `decimalScale` accepts integers from 0 to 20. Extra typed or pasted decimal places, invalid characters, and multiple decimal points are rejected. Initial/external numeric values are formatted to the selected precision; external strings are truncated to that precision. Pasting the selected currency's symbol or ISO code is supported, for example `₦100,000.50` or `NGN 100,000.50`.

`min` and `max` are inclusive validation bounds. Out-of-range values remain editable and fail native form validation; values are never silently clamped. Use `error` (a boolean or message), or the existing `isError`/`errorMessage` props, for application validation. `size` accepts `sm`, `md` (42px, matching `Input`), and `lg`. Colors inherit SDK CSS variables, including theme overrides.

For native forms, `name` belongs to a hidden raw-value input; the forwarded ref points to the visible text input. Uncontrolled fields support form reset. For React Hook Form, use `Controller` with a string default value:

```tsx
<Controller
  name="amount"
  control={control}
  render={({ field, fieldState }) => (
    <CurrencyInput {...field} label="Amount" error={fieldState.error?.message} />
  )}
/>
```

Validate the raw decimal string with Zod, and transform it to a number only when needed. See **Molecules / CurrencyInput / React Hook Form** for a complete example with validation and reset. Run `yarn test:currency-input` for formatting, editing, paste, native form, and form integration tests. React Hook Form and Zod are development dependencies for examples and tests; the component adds no runtime dependency.

## Shared Pagination

`Pagination` remains controlled: it calls `onPageChange(page)` and does not fetch records or alter URLs.
Existing HazelOS consumers keep their page state, server pagination, search, and filter callbacks.
The active page, ellipses, and compact page indicator open a numeric jump dialog. Mobile and narrow
cards use Previous / Page X of Y / Next; wider layouts show a bounded window with first/last pages.
The dialog supports Enter, Escape, focus trapping, and restoring focus after dismissal.

Existing props are unchanged; `currentPageSiblings` now defaults to `2` and the visible window is
capped at two siblings per side (one on tablets). New optional props:

- `disabled`: block pagination interactions.
- `isLoading`: block navigation and postpone clamping until server totals are ready.
- `showPageSize`: explicitly display the optional page-size selector; defaults to `false`.
- `onPageSizeChange(pageSize, page)`: handle the page-size selector. Update both controlled values
  together; the supplied page is `1`. This callback replaces a separate `onPageChange` call for size
  changes, avoiding an intermediate request with the old size or page.
- `pageSizeOptions`: selectable sizes, defaulting to `[10, 25, 50, 100]`.

```tsx
const [pagination, setPagination] = useState({ page: 1, pageSize: 10 })

<Pagination
  totalSize={totalRecords}
  currentPage={pagination.page}
  perPageSize={pagination.pageSize}
  isLoading={query.isFetching}
  showPageSize
  onPageChange={(page) => setPagination((previous) => ({ ...previous, page }))}
  onPageSizeChange={(pageSize, page) => setPagination({ pageSize, page })}
/>
```

When an application stores pagination in query parameters, update its existing page and page-size
parameters in these callbacks while preserving other parameters. Page-size selection is opt-in;
no existing default size changes. Callbacks may return a promise: controls stay busy until it
settles, and a rejected navigation keeps the jump dialog open for retry. A stale page beyond the
new total is clamped once through `onPageChange` after loading finishes.
Consumers that already display save errors may return `false` to cancel a requested page change
without closing the dialog or showing a second error message.

### MultiSelect migration

Use `Select` for a single `string | number | null` value. Replace every
`<Select multiple ... />` with `<MultiSelect ... />`; the `multiple` prop and
array values have been removed from `Select`.

```tsx
const [stores, setStores] = useState<string[] | null>(null)

<MultiSelect
  label="Stores"
  options={storeOptions}
  value={stores}
  onChange={setStores}
  searchable
/>
```

`MultiSelect` preserves string and numeric values and emits `null` when emptied.
It is controlled: changes apply immediately, while Done only closes the popover.
The default compact summary shows two tags and an overflow count; configure
`maxVisibleTags` or use `displayMode="expanded"` for removable, wrapping tags.
`showSelectAll` and `clearable` default to true.

For remote search, set `filterOptions={false}` and provide `onSearch`. Bulk
selection affects loaded options only. Selected labels are retained as results
change; supply `selectedOptions` for preselected values missing from the initial
results. Keep remote fetching in the parent.

Exports include `MultiSelect`, `MultiSelectProps<T>`, `MultiSelectOption<T>` and
`MultiSelectValue` (`string | number`). Publish the updated SDK before releasing
applications migrated to this API.
