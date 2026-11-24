import { useState } from 'react'

import { ComponentMeta } from '@storybook/react'

import MultiSelect, { MultiSelectProps, MultiSelectValue } from '.'

export default { title: 'Molecules/MultiSelect', component: MultiSelect } as ComponentMeta<typeof MultiSelect>

const options = Array.from({ length: 30 }, (_, index) => ({ label: `Option ${index + 1}`, value: index }))
const Example = (props: Partial<MultiSelectProps<MultiSelectValue>>) => {
  const [value, setValue] = useState<MultiSelectValue[] | null>([0, 1, 2, 3, 4])
  return (
    <div style={{ maxWidth: 400 }}>
      <MultiSelect label="Options" options={options} {...props} value={value} onChange={setValue} />
    </div>
  )
}
export const Basic = () => <Example />
export const Searchable = () => <Example searchable />
export const Expanded = () => <Example displayMode="expanded" searchable />
export const Validation = () => <Example required isError errorMessage="Choose at least one option" />
export const Disabled = () => <Example disabled />
export const ReadOnly = () => <Example readOnly />
export const RemoteSearch = () => {
  const [value, setValue] = useState<number[] | null>([0])
  const [query, setQuery] = useState('')
  // The parent owns remote fetching. This local fixture stands in for its response.
  const loaded = options.filter((option) => option.label.toLowerCase().includes(query.toLowerCase())).slice(0, 6)
  return (
    <div style={{ maxWidth: 400 }}>
      <MultiSelect
        label="Products"
        options={loaded}
        selectedOptions={options.filter((option) => value?.includes(option.value))}
        value={value}
        onChange={setValue}
        searchable
        filterOptions={false}
        onSearch={setQuery}
        searchPlaceholder="Search products"
      />
    </div>
  )
}
