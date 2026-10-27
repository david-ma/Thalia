/** Optional site telemetry after authentication and authorisation; errors never block requests. */
export async function observeAuthenticatedRequest(request: {
  website: { config: { onAuthenticatedRequest?: Function } }
  requestInfo: { userAuth?: { role?: string; userId?: number }; [key: string]: any }
}): Promise<void> {
  const auth = request.requestInfo.userAuth
  if (!auth || !['admin', 'user'].includes(auth.role ?? '') || !Number.isSafeInteger(auth.userId) || auth.userId! <= 0) return
  try {
    await request.website.config.onAuthenticatedRequest?.call(request.website, request.requestInfo)
  } catch (error) {
    console.error('Authenticated request observer failed:', error)
  }
}
