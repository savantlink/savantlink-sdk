import { useEffect, useState } from 'react'

import { action } from '@storybook/addon-actions'
import { ComponentMeta, ComponentStory } from '@storybook/react'

import VersionUpdateNotice, { DEFAULT_CHECK_INTERVAL_MS } from './VersionUpdateNotice'
import type { VersionUpdateNoticeProps } from './VersionUpdateNotice'

import Button from '@/Button'
import Typography from '@/Typography'

export default {
  title: 'Molecules/VersionUpdateNotice',
  component: VersionUpdateNotice,
  parameters: {
    layout: 'fullscreen',
    docs: {
      inlineStories: false,
      iframeHeight: 360,
      description: {
        component:
          'Checks version metadata and displays a persistent update notice when a newer build is available. These stories use a local version fixture and log update requests without reloading the preview.',
      },
    },
  },
  args: {
    currentBuildId: 'storybook-current',
    versionUrl: './version-update-notice.json',
    checkIntervalMs: DEFAULT_CHECK_INTERVAL_MS,
    enabled: true,
    title: 'New version available',
    description: 'Update now to get the latest improvements.',
    updateLabel: 'Update now',
    onUpdate: action('update requested'),
  },
  argTypes: {
    storageKey: {
      control: false,
      description: 'Each preview uses its own session storage key to keep dismissals isolated.',
    },
    onUpdate: { action: 'update requested', control: false },
  },
} as ComponentMeta<typeof VersionUpdateNotice>

const NoticePreview = (args: VersionUpdateNoticeProps) => {
  const [storageKey] = useState(() => `storybook-version-update-notice-${Math.random().toString(36).slice(2)}`)
  const [preview, setPreview] = useState(0)
  const [updated, setUpdated] = useState(false)

  useEffect(
    () => () => {
      sessionStorage.removeItem(storageKey)
    },
    [storageKey],
  )

  const reset = () => {
    sessionStorage.removeItem(storageKey)
    setUpdated(false)
    setPreview((value) => value + 1)
  }

  return (
    <div style={{ padding: '2rem' }}>
      <Typography tag="h2" variant="h4" weight="bold">
        Application update preview
      </Typography>
      <Typography>
        A newer build shows a notice in the bottom-right corner. Update requests appear in the Actions panel.
      </Typography>
      <Button onClick={reset}>Reset preview</Button>
      {updated && <Typography role="status">Update requested. Reset the preview to show the notice again.</Typography>}
      <VersionUpdateNotice
        {...args}
        key={preview}
        storageKey={storageKey}
        onUpdate={() => {
          setUpdated(true)
          args.onUpdate?.()
        }}
      />
    </div>
  )
}

const Template: ComponentStory<typeof VersionUpdateNotice> = (args) => <NoticePreview {...args} />

export const Default = Template.bind({})

export const CustomContent = Template.bind({})
CustomContent.args = {
  title: 'A fresh update is ready',
  description: 'Refresh to use the latest checkout improvements.',
  updateLabel: 'Refresh application',
}

export const UpToDate = Template.bind({})
UpToDate.args = { currentBuildId: 'storybook-next' }
UpToDate.parameters = {
  docs: { description: { story: 'The current build matches the version fixture, so no notice appears.' } },
}

export const Disabled = Template.bind({})
Disabled.args = { enabled: false }
Disabled.parameters = {
  docs: { description: { story: 'Version checks are disabled, so no notice appears.' } },
}
