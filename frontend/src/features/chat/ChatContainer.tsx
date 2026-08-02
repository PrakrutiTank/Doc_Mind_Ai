import React, { useState, useEffect, useRef } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter"
import { tomorrow } from "react-syntax-highlighter/dist/esm/styles/prism"
import {
  Send,
  MessageSquare,
  Plus,
  Trash2,
  BookOpen,
  Filter,
  FileText,
  User,
  Sparkles,
  ChevronDown
} from "lucide-react"

import { chatApi, collectionApi, streamChatQuery } from "../../lib/api"
import { cn } from "../../lib/utils"

export default function ChatContainer() {
  const { workspaceId, sessionId } = useParams<{ workspaceId: string; sessionId?: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  
  const [inputMsg, setInputMsg] = useState("")
  const [activeCollectionId, setActiveCollectionId] = useState<string>("all")
  
  // Local state to store current stream message chunks before DB sync completes
  const [streamedMessages, setStreamedMessages] = useState<any[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [activeCitations, setActiveCitations] = useState<any[]>([])

  const chatEndRef = useRef<HTMLDivElement>(null)

  // 1. Fetch Collections for filter dropdown
  const { data: collections = [] } = useQuery({
    queryKey: ["collections", workspaceId],
    queryFn: () => collectionApi.list(workspaceId || ""),
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // 2. Fetch Sessions list (Conversations sidebar history)
  const { data: sessions = [] } = useQuery({
    queryKey: ["chats", workspaceId],
    queryFn: () => chatApi.listSessions(workspaceId || ""),
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // 3. Fetch Session Detail messages
  const { data: sessionDetail, isLoading: isLoadingSession } = useQuery({
    queryKey: ["chat-session", sessionId],
    queryFn: () => chatApi.getSession(sessionId || ""),
    enabled: !!sessionId,
    select: (res) => res.data
  })

  // 4. Create Session Mutation
  const createSessionMutation = useMutation({
    mutationFn: () => chatApi.createSession(workspaceId || "", "New Conversation"),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["chats", workspaceId] })
      navigate(`/workspaces/${workspaceId}/chat/${res.data.id}`)
    }
  })

  // 5. Delete Session Mutation
  const deleteSessionMutation = useMutation({
    mutationFn: (id: string) => chatApi.deleteSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chats", workspaceId] })
      if (sessionId) {
        navigate(`/workspaces/${workspaceId}/chat`)
      }
    }
  })

  // Synchronize dynamic database logs with local state
  useEffect(() => {
    if (sessionDetail && sessionDetail.messages) {
      setStreamedMessages(sessionDetail.messages)
    } else {
      setStreamedMessages([])
    }
    setActiveCitations([])
    setIsStreaming(false)
  }, [sessionDetail, sessionId])

  // Scroll to bottom when new message chunks arrive
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [streamedMessages, isStreaming])

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputMsg.trim() || isStreaming) return

    let currentSessionId = sessionId

    // 1. Create a session on-the-fly if user starts chatting in a blank state
    if (!currentSessionId) {
      try {
        const res = await chatApi.createSession(workspaceId || "", "New Conversation")
        currentSessionId = res.data.id
        queryClient.invalidateQueries({ queryKey: ["chats", workspaceId] })
        // Update URL state silently without reloading query
        window.history.pushState(null, "", `/workspaces/${workspaceId}/chat/${currentSessionId}`)
      } catch (err) {
        alert("Failed to initialize chat thread.")
        return
      }
    }

    const userMessageText = inputMsg
    setInputMsg("")
    setIsStreaming(true)

    // 2. Append User query immediately to local state
    const userMsgPlaceholder = {
      id: "placeholder-user-" + Date.now(),
      role: "user",
      content: userMessageText,
      created_at: new Date().toISOString()
    }

    // 3. Append Assistant stream holder to local state
    const assistantMsgPlaceholder = {
      id: "placeholder-assistant-" + Date.now(),
      role: "assistant",
      content: "",
      citations: [],
      created_at: new Date().toISOString()
    }

    setStreamedMessages((prev) => [...prev, userMsgPlaceholder, assistantMsgPlaceholder])

    // 4. Stream response using custom SSE reader
    let responseText = ""
    let responseCitations: any[] = []

    await streamChatQuery(
      currentSessionId!,
      userMessageText,
      activeCollectionId === "all" ? null : activeCollectionId,
      // onToken Callback: Append token chunks
      (token) => {
        responseText += token
        setStreamedMessages((prev) => {
          const updated = [...prev]
          const lastIdx = updated.length - 1
          if (lastIdx >= 0 && updated[lastIdx].role === "assistant") {
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: responseText
            }
          }
          return updated
        })
      },
      // onCitations Callback: Bind citation objects
      (citations) => {
        responseCitations = citations
        setActiveCitations(citations)
        setStreamedMessages((prev) => {
          const updated = [...prev]
          const lastIdx = updated.length - 1
          if (lastIdx >= 0 && updated[lastIdx].role === "assistant") {
            updated[lastIdx] = {
              ...updated[lastIdx],
              citations: responseCitations
            }
          }
          return updated
        })
      },
      // onError Callback: Capture execution faults
      (err) => {
        console.error("Stream error:", err)
        setIsStreaming(false)
        setStreamedMessages((prev) => {
          const updated = [...prev]
          const lastIdx = updated.length - 1
          if (lastIdx >= 0 && updated[lastIdx].role === "assistant") {
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: responseText + `\n\n[ERROR] Request failed: ${err.message}`
            }
          }
          return updated
        })
      }
    )

    setIsStreaming(false)
    
    // Invalidate queries so that PostgreSQL logs take over local placeholders
    queryClient.invalidateQueries({ queryKey: ["chat-session", currentSessionId] })
    queryClient.invalidateQueries({ queryKey: ["chats", workspaceId] })
  }

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (confirm("Delete this conversation history?")) {
      deleteMutation.mutate(id)
    }
  }

  const deleteMutation = useMutation({
    mutationFn: (id: string) => chatApi.deleteSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chats", workspaceId] })
      if (sessionId) {
        navigate(`/workspaces/${workspaceId}/chat`)
      }
    }
  })

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden text-sm relative">
      {/* Session History Sidebar Pane (Floating glass drawer) */}
      <div className="w-60 border-r border-border bg-black/10 flex flex-col h-full shrink-0">
        <div className="p-4 border-b border-border flex justify-between items-center">
          <span className="font-bold text-white text-xs tracking-wide uppercase">Conversations</span>
          <button
            onClick={() => createSessionMutation.mutate()}
            className="p-1 rounded-md border border-border hover:bg-secondary/40 hover:text-white"
            title="Create new conversation thread"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Sessions list */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.map((s: any) => (
            <Link
              key={s.id}
              to={`/workspaces/${workspaceId}/chat/${s.id}`}
              className={cn(
                "flex items-center justify-between p-2 rounded-lg group text-xs transition-colors hover:bg-secondary/20",
                s.id === sessionId ? "bg-secondary/40 text-primary border border-border/60" : "text-muted-foreground hover:text-white"
              )}
            >
              <div className="flex items-center gap-2 truncate">
                <MessageSquare className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
                <span className="truncate">{s.title}</span>
              </div>
              <button
                onClick={(e) => handleDeleteSession(s.id, e)}
                className="opacity-0 group-hover:opacity-100 hover:text-red-400 p-0.5 rounded transition-all"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </Link>
          ))}
          {sessions.length === 0 && (
            <span className="text-[10px] text-muted-foreground/60 block px-2 py-4 text-center">No chat histories.</span>
          )}
        </div>
      </div>

      {/* Main Chat viewport */}
      <div className="flex-1 flex flex-col h-full bg-[#08080c]/20 relative">
        
        {/* Messages feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {streamedMessages.map((msg: any) => (
            <div
              key={msg.id}
              className={cn(
                "flex items-start gap-4 p-4 rounded-xl border max-w-3xl",
                msg.role === "user"
                  ? "bg-secondary/20 border-border/40 ml-auto flex-row-reverse"
                  : "bg-secondary/5 border-white/5 mr-auto"
              )}
            >
              {/* Profile icon */}
              <div className={cn(
                "w-8 h-8 rounded-full border flex items-center justify-center text-xs shrink-0 font-bold",
                msg.role === "user" 
                  ? "bg-secondary border-border text-white" 
                  : "bg-gradient-to-tr from-primary to-violet-600 border-primary/20 text-white"
              )}>
                {msg.role === "user" ? <User className="w-4 h-4" /> : "AI"}
              </div>

              {/* Message contents */}
              <div className="space-y-3 overflow-x-auto flex-1">
                {msg.role === "user" ? (
                  <span className="text-white text-xs whitespace-pre-wrap">{msg.content}</span>
                ) : (
                  <div className="prose prose-invert prose-xs max-w-none text-white/90 leading-relaxed">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        // Handle custom code blocks formatting
                        code({ node, className, children, ...props }) {
                          const match = /language-(\w+)/.exec(className || "")
                          return match ? (
                            <SyntaxHighlighter
                              style={tomorrow as any}
                              language={match[1]}
                              PreTag="div"
                              className="rounded-lg border border-border"
                            >
                              {String(children).replace(/\n$/, "")}
                            </SyntaxHighlighter>
                          ) : (
                            <code className={cn("bg-secondary/40 border border-border px-1 py-0.5 rounded text-[11px] font-semibold text-primary", className)}>
                              {children}
                            </code>
                          )
                        },
                        // Style markdown tables for excel renders
                        table: ({ children }) => (
                          <div className="overflow-x-auto my-4 border border-border/60 rounded-lg">
                            <table className="w-full text-left text-xs border-collapse divide-y divide-border/40 bg-secondary/5">{children}</table>
                          </div>
                        ),
                        thead: ({ children }) => <thead className="bg-secondary/20 text-muted-foreground font-semibold border-b border-border/60">{children}</thead>,
                        th: ({ children }) => <th className="p-3 font-semibold text-[10px] uppercase tracking-wider">{children}</th>,
                        td: ({ children }) => <td className="p-3 border-t border-border/40 text-muted-foreground">{children}</td>,
                      }}
                    >
                      {msg.content || "Thinking..."}
                    </ReactMarkdown>

                    {/* Citations references */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="border-t border-border/40 pt-3 mt-4 space-y-2">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                          <BookOpen className="w-3.5 h-3.5" />
                          Source Citations
                        </span>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.citations.map((cit: any, idx: number) => (
                            <div
                              key={idx}
                              className="flex items-center gap-1 bg-secondary/30 border border-border text-[10px] px-2 py-0.5 rounded text-primary font-medium"
                              title={`${cit.document_name} - Page ${cit.page}`}
                            >
                              <FileText className="w-3 h-3 text-muted-foreground/60" />
                              <span>{cit.document_name}</span>
                              <span className="text-muted-foreground">p.{cit.page}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Scrolling anchor */}
          <div ref={chatEndRef} />
        </div>

        {/* Action input panel */}
        <div className="p-4 border-t border-border bg-[#08080c]/40">
          <form onSubmit={handleSendMessage} className="max-w-3xl mx-auto flex items-center gap-3 relative">
            
            {/* Folder context filter dropdown */}
            <div className="relative group shrink-0">
              <select
                value={activeCollectionId}
                onChange={(e) => setActiveCollectionId(e.target.value)}
                className="appearance-none bg-secondary/25 border border-border text-muted-foreground hover:text-white px-8 py-2 rounded-lg outline-none cursor-pointer text-xs font-semibold pr-10 transition-colors"
              >
                <option value="all" className="bg-card">All Folders</option>
                {collections.map((col: any) => (
                  <option key={col.id} value={col.id} className="bg-card">
                    {col.name}
                  </option>
                ))}
              </select>
              <Filter className="absolute left-3 top-3 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <ChevronDown className="absolute right-3 top-3.5 w-3 h-3 text-muted-foreground pointer-events-none" />
            </div>

            {/* Message Text area */}
            <input
              type="text"
              placeholder="Ask a question about the workspace documents..."
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              disabled={isStreaming}
              className="flex-1 bg-secondary/15 border border-border text-white placeholder-muted-foreground rounded-lg py-2.5 px-4 outline-none focus:border-primary transition-colors text-xs disabled:opacity-50"
            />

            {/* Send Action */}
            <button
              type="submit"
              disabled={!inputMsg.trim() || isStreaming}
              className="p-2.5 rounded-lg bg-primary hover:bg-primary/95 text-white transition-all active:scale-95 disabled:opacity-40 disabled:scale-100 shrink-0 shadow-lg shadow-primary/10"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
