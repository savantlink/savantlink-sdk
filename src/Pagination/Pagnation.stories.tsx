import { useEffect, useState } from 'react'

import { ComponentMeta, ComponentStory } from '@storybook/react'

import Pagination from './Pagination'

export default {
  title: 'Molecules/Pagination',
  component: Pagination,
} as ComponentMeta<typeof Pagination>

const Template: ComponentStory<typeof Pagination> = (args) => {
  const [state, setState] = useState({ page: args.currentPage, size: args.perPageSize })
  useEffect(() => {
    setState({ page: args.currentPage, size: args.perPageSize })
  }, [args.currentPage, args.perPageSize])
  return (
    <Pagination
      {...args}
      currentPage={state.page}
      perPageSize={state.size}
      onPageChange={(page) => {
        setState((previous) => ({ ...previous, page }))
        return args.onPageChange?.(page)
      }}
      onPageSizeChange={(size, page) => {
        setState({ size, page })
        return args.onPageSizeChange?.(size, page)
      }}
    />
  )
}

export const Default = Template.bind({})
Default.args = { totalSize: 980, perPageSize: 10, currentPageSiblings: 2, currentPage: 1, showPageSize: false }

export const LargeDataset = Template.bind({})
LargeDataset.args = { ...Default.args, totalSize: 10000, currentPage: 350 }

export const OptionalPageSize = Template.bind({})
OptionalPageSize.args = { ...LargeDataset.args, showPageSize: true }

export const Mobile = Template.bind({})
Mobile.args = { ...LargeDataset.args }
Mobile.parameters = { viewport: { defaultViewport: 'mobile1' } }
