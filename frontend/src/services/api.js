import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000' : '')

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Chat axios instance with longer timeout
const chatApi = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach Bearer token to all outgoing requests if present
function attachAuthHeader(config) {
  const token = localStorage.getItem('repomind_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
}

api.interceptors.request.use(attachAuthHeader, (error) => Promise.reject(error))
chatApi.interceptors.request.use(attachAuthHeader, (error) => Promise.reject(error))

function normalizeError(error) {
  if (error.response) {
    const { status, data } = error.response
    const message = data?.detail?.message || data?.detail || data?.message || `Request failed with status ${status}`
    return { status, message }
  } else if (error.request) {
    return { status: 0, message: 'Network error — could not reach server' }
  }
  return { status: -1, message: error.message || 'Unknown error' }
}

api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeError(error))
)

chatApi.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeError(error))
)

// =========================================================================
// AUTHENTICATION APIS
// =========================================================================

export function authSignup(email, password, name) {
  return api.post('/api/auth/signup', { email, password, name: name || undefined })
}

export function authLogin(email, password) {
  return api.post('/api/auth/login', { email, password })
}

export function authGetMe() {
  return api.get('/api/auth/me')
}

// =========================================================================
// REPOSITORY APIS
// =========================================================================

export function analyzeRepository(url) {
  return api.post('/api/repositories/analyze', { github_url: url })
}

export function getStatus(id) {
  return api.get(`/api/repositories/${id}/status`)
}

export function getRepository(id) {
  return api.get(`/api/repositories/${id}`)
}

export function getFiles(id, params = {}) {
  return api.get(`/api/repositories/${id}/files`, { params })
}

export function getOverview(id, refresh = false) {
  return chatApi.get(`/api/repositories/${id}/overview`, { params: refresh ? { refresh: true } : {} })
}

export function inspectFile(id, path) {
  return api.get(`/api/repositories/${id}/files/inspect`, { params: { path } })
}

export function getSymbols(id, params = {}) {
  return api.get(`/api/repositories/${id}/symbols`, { params })
}

export function investigateRepo(id, question, focusFile = null) {
  return chatApi.post(`/api/repositories/${id}/investigate`, {
    question,
    focus_file: focusFile || undefined,
  })
}

export function getApiRoutes(id, params = {}) {
  return api.get(`/api/repositories/${id}/api-routes`, { params })
}

export function getDependencies(id, params = {}) {
  return api.get(`/api/repositories/${id}/dependencies`, { params })
}

export function generateDocumentation(id, docType, refresh = false) {
  return chatApi.post(`/api/repositories/${id}/documentation/generate`, {
    doc_type: docType,
    refresh,
  })
}

export function getFileContent(id, path, start, end) {
  const params = { path }
  if (start !== undefined && start !== null) params.start_line = start
  if (end !== undefined && end !== null) params.end_line = end
  return api.get(`/api/repositories/${id}/files/content`, { params })
}

export function sendMessage(repoId, conversationId, message) {
  return chatApi.post('/api/chat', {
    repository_id: repoId,
    conversation_id: conversationId || null,
    message,
  })
}

export function getConversations(repoId) {
  return api.get(`/api/repositories/${repoId}/conversations`)
}

export function getMessages(conversationId) {
  return api.get(`/api/conversations/${conversationId}/messages`)
}

export function renameConversation(conversationId, title) {
  return api.patch(`/api/conversations/${conversationId}`, { title })
}

export function deleteConversation(conversationId) {
  return api.delete(`/api/conversations/${conversationId}`)
}

export default api
