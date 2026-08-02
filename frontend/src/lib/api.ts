import axios from "axios"

// Base URL points to /api to utilize the Vite development proxy configurations
const API_BASE_URL = "/api/v1"

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
})

// Request Interceptor: Inject JWT token into authorization header if present
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token")
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response Interceptor: Catch 401 errors to clear session
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem("token")
      // Check if not already on the auth page to avoid redirect loops
      if (!window.location.pathname.startsWith("/auth")) {
        window.location.href = "/auth"
      }
    }
    return Promise.reject(error)
  }
)

// ==========================================
// API Helper Modules
// ==========================================

export const authApi = {
  register: (data: any) => api.post("/auth/register", data),
  login: (formData: URLSearchParams) =>
    api.post("/auth/login/access-token", formData, {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
    }),
  getMe: () => api.get("/auth/me"),
  updateMe: (data: any) => api.put("/auth/me", data),
  forgotPassword: (email: string) => api.post(`/auth/forgot-password?email=${encodeURIComponent(email)}`),
}

export const workspaceApi = {
  listAll: () => api.get("/workspaces"),
  list: (orgId: string) => api.get(`/organizations/${orgId}/workspaces`),
  create: (orgId: string, data: any) => api.post(`/organizations/${orgId}/workspaces`, data),
  get: (id: string) => api.get(`/workspaces/${id}`),
  update: (id: string, data: any) => api.put(`/workspaces/${id}`, data),
  delete: (id: string) => api.delete(`/workspaces/${id}`),
  
  // Settings endpoints mapped inside workspace scope
  getSettings: (id: string) => api.get(`/workspaces/${id}/settings`),
  updateSettings: (id: string, data: any) => api.put(`/workspaces/${id}/settings`, data),
}

export const collectionApi = {
  list: (workspaceId: string) => api.get(`/workspaces/${workspaceId}/collections`),
  create: (workspaceId: string, data: any) => api.post(`/workspaces/${workspaceId}/collections`, data),
  update: (id: string, data: any) => api.put(`/collections/${id}`, data),
  delete: (id: string) => api.delete(`/collections/${id}`),
}

export const documentApi = {
  listByWorkspace: (workspaceId: string) => api.get(`/workspaces/${workspaceId}/documents`),
  listByCollection: (collectionId: string) => api.get(`/collections/${collectionId}/documents`),
  get: (id: string) => api.get(`/documents/${id}`),
  delete: (id: string) => api.delete(`/documents/${id}`),
  listVersions: (id: string) => api.get(`/documents/${id}/versions`),
  downloadUrl: (id: string) => `${API_BASE_URL}/documents/${id}/download`,
  
  upload: (collectionId: string, file: File, ocrEnabled: boolean) => {
    const formData = new FormData()
    formData.append("file", file)
    formData.append("ocr_enabled", String(ocrEnabled))
    return api.post(`/collections/${collectionId}/upload`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    })
  },
}

export const chatApi = {
  listSessions: (workspaceId: string) => api.get(`/workspaces/${workspaceId}/sessions`),
  createSession: (workspaceId: string, title?: string) =>
    api.post(`/workspaces/${workspaceId}/sessions`, { workspace_id: workspaceId, title }),
  getSession: (id: string) => api.get(`/sessions/${id}`),
  updateSession: (id: string, title: string) => api.put(`/sessions/${id}`, { title }),
  deleteSession: (id: string) => api.delete(`/sessions/${id}`),
}

export const aiApi = {
  summarize: (docId: string) => api.post(`/ai/documents/${docId}/summarize`),
  keyPoints: (docId: string) => api.post(`/ai/documents/${docId}/key-points`),
  flashcards: (docId: string) => api.post(`/ai/documents/${docId}/flashcards`),
  quiz: (docId: string) => api.post(`/ai/documents/${docId}/quiz`),
  faqs: (docId: string) => api.post(`/ai/documents/${docId}/faqs`),
  meetingNotes: (docId: string) => api.post(`/ai/documents/${docId}/meeting-notes`),
  explain: (docId: string, paragraph: string) => api.post(`/ai/documents/${docId}/explain`, { paragraph }),
  translate: (docId: string, targetLanguage: string) =>
    api.post(`/ai/documents/${docId}/translate`, { target_language: targetLanguage }),
  compare: (docId: string, targetDocId: string) => api.post(`/ai/documents/${docId}/compare/${targetDocId}`),
  similar: (docId: string, workspaceId: string) => api.get(`/ai/documents/${docId}/similar?workspace_id=${workspaceId}`),
}

export const adminApi = {
  getStats: () => api.get("/admin/dashboard/stats"),
  listUsers: () => api.get("/admin/users"),
  listOrgs: () => api.get("/admin/organizations"),
  listRecentUploads: () => api.get("/admin/recent-uploads"),
}

// ==========================================
// Fetch based Server-Sent Events (SSE) stream reader
// ==========================================

export async function streamChatQuery(
  sessionId: string,
  message: string,
  collectionId: string | null,
  onToken: (token: string) => void,
  onCitations: (citations: any[]) => void,
  onError: (err: any) => void
): Promise<void> {
  const token = localStorage.getItem("token")
  
  try {
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/query`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token || ""}`,
      },
      body: JSON.stringify({ message, collection_id: collectionId }),
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(errText || "RAG pipeline stream request failed.")
    }

    const reader = response.body?.getReader()
    if (!reader) {
      throw new Error("Response body is not readable.")
    }

    const decoder = new TextDecoder("utf-8")
    let buffer = ""

    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      
      // Split stream lines
      const lines = buffer.split("\n")
      // Save last unfinished block
      buffer = lines.pop() || ""

      for (const line of lines) {
        if (!line.trim()) continue

        // Check if metadata citations token
        if (line.startsWith("[CITATIONS]")) {
          try {
            const citationsJson = line.replace("[CITATIONS]", "")
            const citations = JSON.parse(citationsJson)
            onCitations(citations)
          } catch (e) {
            console.error("Failed to parse citations token metadata:", e)
          }
        } else if (line.startsWith("[ERROR]")) {
          onError(new Error(line.replace("[ERROR]", "")))
        } else {
          // Standard text token chunk
          onToken(line)
        }
      }
    }
  } catch (error) {
    onError(error)
  }
}
