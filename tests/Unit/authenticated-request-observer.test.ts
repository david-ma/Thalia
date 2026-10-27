import { expect, test } from 'bun:test'
import { observeAuthenticatedRequest } from '../../server/authenticated-request-observer'

test('authenticated GETs and writes invoke the observer with website context', async () => {
  for (const method of ['GET', 'POST']) {
    let calls = 0
    const website = { config: { onAuthenticatedRequest(this: unknown, info: any) {
      expect(this).toBe(website)
      expect(info.method).toBe(method)
      calls++
    } } }
    await observeAuthenticatedRequest({ website, requestInfo: { method, userAuth: { role: 'user', userId: 2 } } })
    expect(calls).toBe(1)
  }
})

test('guest and invalid identities are ignored; missing hook and hook failures are harmless', async () => {
  for (const userAuth of [undefined, { role: 'guest' }, { role: 'user', userId: 0 }]) {
    await observeAuthenticatedRequest({ website: { config: { onAuthenticatedRequest() { throw new Error('must not run') } } }, requestInfo: { userAuth } })
  }
  await observeAuthenticatedRequest({ website: { config: {} }, requestInfo: { userAuth: { role: 'admin', userId: 1 } } })
  await expect(observeAuthenticatedRequest({ website: { config: { onAuthenticatedRequest() { throw new Error('test observer failure') } } }, requestInfo: { userAuth: { role: 'admin', userId: 1 } } })).resolves.toBeUndefined()
})

test('request pipeline observes authorised GETs before controllers and skips denied requests', async () => {
  const { RequestHandler } = await import('../../server/request-handler')
  for (const allowed of [true, false]) {
    const events: string[] = []
    const website: any = {
      rootPath: '/tmp',
      config: { onAuthenticatedRequest: () => { events.push('observed') } },
      routeGuard: { handleRequestChain: async (request: any) => {
        events.push('guard')
        request.requestInfo.userAuth = { role: 'user', userId: 1 }
        if (!allowed) throw 'Denied fixture request'
        return request
      } },
      controllers: { dashboard: () => { events.push('controller') } },
      renderError: (_res: any, error: Error) => { throw error },
    }
    new RequestHandler(website).handleRequest({ method: 'GET' } as any, {} as any, {
      pathname: '/dashboard', controller: 'dashboard', method: 'GET',
    } as any)
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(events).toEqual(allowed ? ['guard', 'observed', 'controller'] : ['guard'])
  }
})
