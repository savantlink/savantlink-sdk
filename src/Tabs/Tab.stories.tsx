import { ComponentMeta, ComponentStory } from '@storybook/react'

import Tabs from './Tabs'

export default {
  title: 'Molecules/Tabs',
  component: Tabs,
} as ComponentMeta<typeof Tabs>

// Template for individual stories
const Template: ComponentStory<typeof Tabs> = (args) => <Tabs {...args} />

const tabs = [
  { id: 'tab-1', label: 'Tab 1', content: <div>Tab 1</div> },
  { id: 'tab-2', label: 'Tab 2', content: <div>Tab 2</div> },
  { id: 'tab-3', label: 'Tab 3', content: <div>Tab 3</div> },
]
// Default story
export const Default = Template.bind({})
Default.args = {
  tabs,
}
