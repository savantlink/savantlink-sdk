import { useState } from 'react'

import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import Pagination from './Pagination'
import { ELLIPSIS, getPaginationRange, getPaginationState } from '../hooks/use-pagination'

const props = { totalSize: 10000, perPageSize: 10, currentPage: 1, currentPageSiblings: 2 }
const openJump = () => {
  const trigger = screen.getByRole('button', { name: /^Jump to page, page/ })
  trigger.focus()
  fireEvent.click(trigger)
  return trigger
}
const enterPage = (value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Page number' }), { target: { value } })

const Controlled = ({
  initialPage = 1,
  onChange = jest.fn(),
}: {
  initialPage?: number
  onChange?: (page: number) => void
}) => {
  const [page, setPage] = useState(initialPage)
  return (
    <Pagination
      {...props}
      currentPage={page}
      onPageChange={(next) => {
        onChange(next)
        setPage(next)
      }}
    />
  )
}

test('jumps directly from page 1 to 350 of 1000 with one navigation callback', async () => {
  const onChange = jest.fn()
  render(<Controlled onChange={onChange} />)
  openJump()
  const input = screen.getByRole('textbox', { name: 'Page number' })
  expect(input).toHaveFocus()
  expect(input).toHaveAttribute('inputmode', 'numeric')
  expect(input).toHaveValue('1')
  enterPage('350')
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Go to page' }))
  })
  expect(onChange).toHaveBeenCalledTimes(1)
  expect(onChange).toHaveBeenCalledWith(350)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText(/Showing 3,491–3,500 of/)).toHaveTextContent('Showing 3,491–3,500 of 10,000')
  expect(screen.getByRole('button', { name: /^Page 350 of/ })).toHaveAttribute('aria-current', 'page')
})

test.each(['', '0', '-1', '1.5', 'abc', '1e2', '0x10', '1001', 'Infinity'])(
  'rejects invalid jump value %p',
  async (value) => {
    const onChange = jest.fn()
    render(<Pagination {...props} onPageChange={onChange} />)
    openJump()
    enterPage(value)
    expect(screen.getByRole('button', { name: 'Go to page' })).toBeDisabled()
    const form = screen.getByRole('dialog').querySelector('form')
    if (!form) throw new Error('Jump form was not rendered')
    await act(async () => {
      fireEvent.submit(form)
    })
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  }
)

test('Enter submits, and the jump form does not submit an enclosing consumer form', async () => {
  const enclosingSubmit = jest.fn((event) => event.preventDefault())
  const onChange = jest.fn()
  render(
    <form onSubmit={enclosingSubmit}>
      <Pagination {...props} onPageChange={onChange} />
    </form>
  )
  openJump()
  await act(async () => {
    userEvent.type(screen.getByRole('textbox', { name: 'Page number' }), '{selectall}350{enter}')
  })
  expect(onChange).toHaveBeenCalledWith(350)
  expect(enclosingSubmit).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test.each(['Cancel', 'Escape', 'outside'])(
  'dismissal by %s preserves the page and restores trigger focus',
  (method) => {
    const onChange = jest.fn()
    render(<Pagination {...props} currentPage={4} onPageChange={onChange} />)
    const trigger = openJump()
    enterPage('350')
    if (method === 'Cancel') fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    else if (method === 'Escape') fireEvent.keyDown(document, { key: 'Escape' })
    else {
      const overlay = screen.getByRole('dialog').parentElement?.parentElement
      if (!overlay) throw new Error('Jump dialog overlay was not rendered')
      fireEvent.click(overlay)
    }
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(onChange).not.toHaveBeenCalled()
  }
)

test('the dialog cycles focus and keeps invalid submission out of the tab order', () => {
  render(<Pagination {...props} onPageChange={jest.fn()} />)
  openJump()
  const input = screen.getByRole('textbox', { name: 'Page number' })
  const go = screen.getByRole('button', { name: 'Go to page' })
  fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })
  expect(go).toHaveFocus()
  fireEvent.keyDown(go, { key: 'Tab' })
  expect(input).toHaveFocus()
  enterPage('0')
  fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
})

test('desktop active page and omitted ranges open direct navigation', () => {
  render(<Pagination {...props} currentPage={350} onPageChange={jest.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: /^Page 350 of/ }))
  expect(screen.getByRole('dialog', { name: 'Jump to page' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.click(screen.getAllByRole('button', { name: 'Jump to page', exact: true })[0])
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

test('Previous, Next, First and Last use the controlled page and respect boundaries', async () => {
  const onChange = jest.fn()
  render(<Controlled initialPage={350} onChange={onChange} />)
  for (const [name, page] of [
    ['Next page', 351],
    ['Previous page', 350],
    ['First page', 1],
    ['Last page', 1000],
  ] as const) {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name }))
    })
    expect(onChange).toHaveBeenLastCalledWith(page)
    if (page === 1) {
      expect(screen.getByRole('button', { name: 'First page' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    }
  }
  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Last page' })).toBeDisabled()
})

test('shrinking totals clamp the controlled page once and revalidate an open jump draft', async () => {
  const onChange = jest.fn()
  const view = render(<Pagination {...props} currentPage={350} onPageChange={onChange} />)
  openJump()
  enterPage('800')
  await act(async () => {
    view.rerender(<Pagination {...props} totalSize={100} currentPage={350} onPageChange={onChange} />)
  })
  expect(onChange).toHaveBeenCalledTimes(1)
  expect(onChange).toHaveBeenCalledWith(10)
  expect(screen.getByRole('button', { name: 'Go to page' })).toBeDisabled()
  expect(screen.getByRole('dialog')).toHaveTextContent('10')
  expect(screen.getByText(/Showing 91–100 of/)).toBeInTheDocument()
})

test('loading defers clamping until the new server result is ready', async () => {
  const onChange = jest.fn()
  const view = render(<Pagination {...props} currentPage={350} totalSize={0} isLoading onPageChange={onChange} />)
  expect(onChange).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  await act(async () => {
    view.rerender(<Pagination {...props} currentPage={350} totalSize={100} onPageChange={onChange} />)
  })
  expect(onChange).toHaveBeenCalledWith(10)
})

test.each([0, 1, 10])(
  'empty and one-page datasets (%i rows) have truthful summaries and no usable navigation',
  (totalSize) => {
    const onChange = jest.fn()
    render(<Pagination {...props} totalSize={totalSize} onPageChange={onChange} />)
    for (const name of ['First page', 'Previous page', 'Next page', 'Last page'])
      expect(screen.getByRole('button', { name })).toBeDisabled()
    expect(screen.getByText(totalSize ? new RegExp(`Showing 1–${totalSize} of`) : /Showing 0–0 of/)).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  }
)

test.each([{ disabled: true }, { isLoading: true }])(
  'disabled and loading states block every navigation control',
  (state) => {
    render(<Pagination {...props} currentPage={4} {...state} onPageChange={jest.fn()} />)
    for (const button of within(screen.getByRole('navigation')).getAllByRole('button')) expect(button).toBeDisabled()
  }
)

test('pending asynchronous navigation ignores rapid clicks and allows retry after failure', async () => {
  let rejectNavigation: (error: Error) => void = jest.fn()
  const onChange = jest.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        rejectNavigation = reject
      })
  )
  render(<Pagination {...props} onPageChange={onChange} />)
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  expect(onChange).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('navigation')).toHaveAttribute('aria-busy', 'true')
  await act(async () => {
    rejectNavigation(new Error('Network failure'))
  })
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to change page')
  expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  expect(onChange).toHaveBeenCalledTimes(2)
  await act(async () => {
    rejectNavigation(new Error('Network failure'))
  })
})

test('page-size selection is opt-in and sends size and reset page in a single callback', async () => {
  const onPageChange = jest.fn()
  const onPageSizeChange = jest.fn()
  const view = render(<Pagination {...props} currentPage={350} onPageChange={onPageChange} />)
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  view.rerender(
    <Pagination {...props} currentPage={350} onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} />
  )
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  view.rerender(
    <Pagination
      {...props}
      currentPage={350}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      showPageSize
    />
  )
  fireEvent.click(screen.getByRole('combobox', { name: 'Rows per page' }))
  await act(async () => {
    fireEvent.click(screen.getByRole('option', { name: '100', exact: true }))
  })
  expect(onPageSizeChange).toHaveBeenCalledWith(100, 1)
  expect(onPageChange).not.toHaveBeenCalled()
})

test('visible windows are bounded, sorted, unique and contain the current, first and last pages', () => {
  expect(getPaginationRange({ ...props, currentPage: 350 })).toEqual([
    1,
    ELLIPSIS,
    348,
    349,
    350,
    351,
    352,
    ELLIPSIS,
    1000,
  ])
  for (let count = 1; count < 80; count++) {
    for (let page = 1; page <= count; page++) {
      const result = getPaginationRange({ totalSize: count, perPageSize: 1, currentPage: page, currentPageSiblings: 2 })
      const numbers = result.filter((value): value is number => typeof value === 'number')
      expect(result.length).toBeLessThanOrEqual(9)
      expect(numbers).toEqual([...new Set(numbers)].sort((a, b) => a - b))
      expect(numbers).toEqual(expect.arrayContaining([1, page, count]))
    }
  }
  expect(
    getPaginationRange({ totalSize: 1e12, perPageSize: 1, currentPage: 350, currentPageSiblings: 1e9 })
  ).toHaveLength(9)
})

test('invalid page sizes and totals never yield NaN, infinity or a negative visible range', () => {
  for (const totalSize of [-1, NaN, Infinity]) expect(getPaginationState({ ...props, totalSize }).totalPages).toBe(0)
  for (const perPageSize of [0, -1, NaN, Infinity, 1.5])
    expect(getPaginationState({ ...props, perPageSize }).totalPages).toBe(0)
  expect(getPaginationState({ ...props, currentPage: -2 }).page).toBe(1)
})

test('tablet pagination reduces the window and keyboard focus cannot leave an open dialog', () => {
  const previousWidth = window.innerWidth
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 900 })
  const view = render(<Pagination {...props} currentPage={350} onPageChange={jest.fn()} />)
  expect(screen.queryByRole('button', { name: 'Page 348', exact: true })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Page 349', exact: true })).toBeInTheDocument()
  openJump()
  screen.getByRole('button', { name: 'Next page' }).focus()
  fireEvent.keyDown(document, { key: 'Tab' })
  expect(screen.getByRole('textbox', { name: 'Page number' })).toHaveFocus()
  view.unmount()
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: previousWidth })
})

test('a consumer can cancel navigation after a failed save without losing the jump draft', async () => {
  render(<Pagination {...props} onPageChange={async () => false} />)
  openJump()
  enterPage('350')
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Go to page' }))
  })
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Page number' })).toHaveValue('350')
  expect(screen.getByRole('button', { name: 'Go to page' })).toBeEnabled()
})
