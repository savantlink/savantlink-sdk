import { useState } from 'react'

import { ComponentMeta, ComponentStory } from '@storybook/react'

import FestiveDoodle from './FestiveDoodle'
import type { FestiveDoodleProps } from './FestiveDoodle'

import Button from '@/Button'
import Typography from '@/Typography'

export default {
  title: 'Molecules/FestiveDoodle',
  component: FestiveDoodle,
  parameters: {
    layout: 'fullscreen',
    docs: {
      inlineStories: false,
      iframeHeight: 420,
      description: {
        component:
          'A seasonal doodle: falling snow and a Christmas tree in December, confetti and fireworks for New Year. Apps pass their feature flag as `enabled`; with `season="auto"` it only appears from 1 December to 6 January. These stories use their own storage keys, so dismissing one does not hide the others.',
      },
    },
  },
  args: {
    enabled: true,
    season: 'christmas',
    particles: 28,
    position: 'bottom-left',
  },
} as ComponentMeta<typeof FestiveDoodle>

const DoodlePreview = (args: FestiveDoodleProps) => {
  const [storageKey, setStorageKey] = useState(() => `storybook-festive-${Math.random().toString(36).slice(2)}`)
  return (
    <div style={{ minHeight: 420, padding: '2rem' }}>
      <Typography tag="h2" variant="h4" weight="bold">
        Festive doodle preview
      </Typography>
      <Typography>The page stays clickable underneath the particles.</Typography>
      <Button onClick={() => setStorageKey(`storybook-festive-${Math.random().toString(36).slice(2)}`)}>
        Reset dismissal
      </Button>
      <FestiveDoodle {...args} key={storageKey} storageKey={storageKey} />
    </div>
  )
}

const Template: ComponentStory<typeof FestiveDoodle> = (args) => <DoodlePreview {...args} />

export const Christmas = Template.bind({})

export const NewYear = Template.bind({})
NewYear.args = { season: 'new-year' }

export const Compact = Template.bind({})
Compact.args = { particles: 12, position: 'bottom-right' }
Compact.parameters = {
  docs: { description: { story: 'Fewer particles and the greeting on the right, as on a POS terminal.' } },
}

export const OutsideTheSeason = Template.bind({})
OutsideTheSeason.args = { season: 'auto', date: new Date(2027, 5, 15) }
OutsideTheSeason.parameters = {
  docs: { description: { story: 'In June, "auto" shows nothing, so the flag can stay on all year.' } },
}

export const Disabled = Template.bind({})
Disabled.args = { enabled: false }
