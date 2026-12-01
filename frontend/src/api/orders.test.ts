import { describe, expect, it, vi } from 'vitest'
import { ApiError, createOrder, errorMessage, exportUrl, listOrders, updateOrderStatus } from './orders'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const answerWith = (response: Response) => vi.spyOn(globalThis, 'fetch').mockResolvedValue(response)
const order = { productName: 'Brazil', quantity: 12, dueDate: '2030-01-01', buyer: '' }

describe('requests', () => {
  it('asks for a page, with the status only when one is chosen', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({ data: [], meta: {} }))
    await listOrders(2, 20, '')
    await listOrders(1, 20, 'in_progress')
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/orders?page=2&limit=20',
      '/api/orders?page=1&limit=20&status=in_progress',
    ])
  })

  it('sends and returns JSON', async () => {
    const fetch = answerWith(json({ id: 1, ...order }, 201))
    expect(await createOrder(order)).toEqual({ id: 1, ...order })
    expect(fetch).toHaveBeenCalledWith('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    })
  })

  it('links to the export of one status or of everything', () => {
    expect([exportUrl(''), exportUrl('cancelled')]).toEqual(['/api/orders/export', '/api/orders/export?status=cancelled'])
  })
})

describe('failures', () => {
  it("passes on the server's message and field errors", async () => {
    answerWith(json({ error: { code: 'X', message: 'Not valid.', details: { quantity: 'Too small.' } } }, 400))
    const failure = await createOrder(order).catch((cause) => cause)
    expect(failure).toBeInstanceOf(ApiError)
    expect(failure).toMatchObject({ message: 'Not valid.', details: { quantity: 'Too small.' } })
  })

  it('survives an error without details', async () => {
    answerWith(json({ error: { code: 'X', message: 'Already completed.' } }, 409))
    expect(await updateOrderStatus(1, 'pending').catch((cause) => cause)).toMatchObject({ message: 'Already completed.', details: {} })
  })

  it.each([500, 200])('explains an answer that is not JSON (status %i)', async (status) => {
    answerWith(new Response('<html>proxy error</html>', { status }))
    await expect(listOrders(1, 20, '')).rejects.toThrow('The server had a problem')
  })

  it('explains when the server cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(listOrders(1, 20, '')).rejects.toThrow('Cannot reach the server')
  })

  it('does not show internal error text to the user', () => {
    expect(errorMessage(new TypeError('x is undefined'))).toBe('Something went wrong. Try again.')
  })
})
