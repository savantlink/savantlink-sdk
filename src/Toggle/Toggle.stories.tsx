import { ComponentMeta, ComponentStory } from '@storybook/react'

import Toggle from './Toggle'

export default {
  title: 'Atoms/Toggle',
  component: Toggle,
} as ComponentMeta<typeof Toggle>

// Template for individual stories
const Template: ComponentStory<typeof Toggle> = (args) => <Toggle {...args} />

// Default story
export const Default = Template.bind({})
Default.args = { checked: true, label: "Default Toggle", description: "This is the default toggle component in default state." }

// Template for a gallery of Toggle variations
const GalleryTemplate: ComponentStory<typeof Toggle> = (args) => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '1rem',
      maxWidth: '500px',
    }}
  >
    <Toggle {...args} label="Danger" checked variant="danger" />
    <Toggle {...args} label="Info" checked variant="info" />
    <Toggle {...args} label="Success" checked variant="success" />
    <Toggle {...args} label="Warning" checked variant="warning" />
  </div>
)

// Gallery of Toggle variations
export const Gallery = GalleryTemplate.bind({})
Gallery.args = {}
Gallery.parameters = {}
