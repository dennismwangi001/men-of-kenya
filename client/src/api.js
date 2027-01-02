const TOKEN_KEY = 'mok_token'
const API_BASE = import.meta.env.VITE_API_URL || '/api'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}
export function setToken(t) {
  if (t) localStorage.setItem(TOKEN_KEY, t)
  else localStorage.removeItem(TOKEN_KEY)
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (auth) {
    const t = getToken()
    if (t) headers.Authorization = `Bearer ${t}`
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  })
  let data = null
  const text = await res.text()
  if (text) {
    try { data = JSON.parse(text) } catch { data = { error: text } }
  }
  if (!res.ok) {
    const err = new Error((data && data.error) || 'Request failed. Please try again.')
    err.status = res.status
    throw err
  }
  return data
}

const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : ''
}

export const api = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload, auth: false }),
  requestCode: (email) => request('/auth/request-code', { method: 'POST', body: { email }, auth: false }),
  verifyCode: (email, code) => request('/auth/verify-code', { method: 'POST', body: { email, code }, auth: false }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload, auth: false }),
  requestReset: (email) => request('/auth/request-reset', { method: 'POST', body: { email }, auth: false }),
  resetPassword: (token, newPassword) => request('/auth/reset-password', { method: 'POST', body: { token, newPassword }, auth: false }),
  me: () => request('/auth/me'),
  updateMe: (payload) => request('/auth/me', { method: 'PATCH', body: payload }),

  listPosts: (params) => request(`/posts${qs(params)}`),
  getPost: (id) => request(`/posts/${id}`),
  createPost: (payload) => request('/posts', { method: 'POST', body: payload }),
  deletePost: (id) => request(`/posts/${id}`, { method: 'DELETE' }),
  likePost: (id, reaction) => request(`/posts/${id}/like`, { method: 'POST', body: { reaction } }),
  addComment: (id, payload) => request(`/posts/${id}/comments`, { method: 'POST', body: payload }),

  listGroups: (params) => request(`/groups${qs(params)}`),
  getGroup: (id) => request(`/groups/${id}`),
  createGroup: (payload) => request('/groups', { method: 'POST', body: payload }),
  toggleGroup: (id) => request(`/groups/${id}/join`, { method: 'POST' }),

  listEvents: (params) => request(`/events${qs(params)}`),
  getEvent: (id) => request(`/events/${id}`),
  createEvent: (payload) => request('/events', { method: 'POST', body: payload }),
  toggleAttend: (id) => request(`/events/${id}/attend`, { method: 'POST' }),
  cancelEvent: (id) => request(`/events/${id}`, { method: 'DELETE' }),

  listResources: () => request('/resources', { auth: false }),
  report: (payload) => request('/reports', { method: 'POST', body: payload }),

  directory: (params) => request(`/directory${qs(params)}`),
  dailyPrompt: () => request('/prompt', { auth: false }),

  listOpportunities: (params) => request(`/opportunities${qs(params)}`),
  createOpportunity: (payload) => request('/opportunities', { method: 'POST', body: payload }),
  toggleOpportunityInterest: (id) => request(`/opportunities/${id}/interest`, { method: 'POST' }),
  setOpportunityOpen: (id, isOpen) => request(`/opportunities/${id}`, { method: 'PATCH', body: { isOpen } }),
  deleteOpportunity: (id) => request(`/opportunities/${id}`, { method: 'DELETE' }),

  adminStats: () => request('/admin/stats'),
  adminReports: (params) => request(`/admin/reports${qs(params)}`),
  adminUpdateReport: (id, payload) => request(`/admin/reports/${id}`, { method: 'PATCH', body: payload }),
  adminUsers: (params) => request(`/admin/users${qs(params)}`),
  adminUpdateUser: (id, payload) => request(`/admin/users/${id}`, { method: 'PATCH', body: payload }),

  adminGroups: () => request('/admin/groups'),
  adminCreateGroup: (payload) => request('/admin/groups', { method: 'POST', body: payload }),
  adminUpdateGroup: (id, payload) => request(`/admin/groups/${id}`, { method: 'PATCH', body: payload }),
  adminDeleteGroup: (id) => request(`/admin/groups/${id}`, { method: 'DELETE' }),

  adminEvents: () => request('/admin/events'),
  adminCreateEvent: (payload) => request('/admin/events', { method: 'POST', body: payload }),
  adminUpdateEvent: (id, payload) => request(`/admin/events/${id}`, { method: 'PATCH', body: payload }),
  adminDeleteEvent: (id) => request(`/admin/events/${id}`, { method: 'DELETE' }),

  adminResources: () => request('/admin/resources'),
  adminCreateResource: (payload) => request('/admin/resources', { method: 'POST', body: payload }),
  adminUpdateResource: (id, payload) => request(`/admin/resources/${id}`, { method: 'PATCH', body: payload }),
  adminDeleteResource: (id) => request(`/admin/resources/${id}`, { method: 'DELETE' }),

  adminContent: (params) => request(`/admin/content${qs(params)}`),
  adminUpdateContent: (id, payload) => request(`/admin/content/posts/${id}`, { method: 'PATCH', body: payload }),

  adminAnnounce: (payload) => request('/admin/announce', { method: 'POST', body: payload }),

  chatMessages: (room, after = 0) => request(`/chat/messages${qs({ room, after: after || undefined })}`),
  chatSend: (room, content) => request('/chat/messages', { method: 'POST', body: { room, content } }),
  chatRemove: (id) => request(`/chat/messages/${id}`, { method: 'DELETE' }),

  // Streaks
  getStreak: () => request('/streaks/me'),
  checkIn: () => request('/streaks/check-in', { method: 'POST' }),

  notifications: () => request('/notifications'),
  unreadCount: () => request('/notifications/unread'),
  markNotificationsRead: () => request('/notifications/read', { method: 'POST' }),

  // Football
  footballFixtures: (params) => request(`/football/fixtures${qs(params)}`),
  footballFixture: (id) => request(`/football/fixtures/${id}`),
  footballSearch: (q) => request(`/football/search${qs({ q })}`),
  footballLeagues: () => request('/football/leagues'),
  footballStandings: (league, season) => request(`/football/standings${qs({ league, season })}`),
  footballTopScorers: (league, season) => request(`/football/topscorers${qs({ league, season })}`),
  footballAnalyze: (payload) => request('/football/analyze', { method: 'POST', body: payload }),
}
