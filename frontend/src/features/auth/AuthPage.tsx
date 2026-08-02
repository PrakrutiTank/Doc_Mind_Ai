import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { KeyRound, Mail, User, ShieldAlert, Sparkles } from "lucide-react"

import { authApi } from "../../lib/api"

type AuthMode = "login" | "register" | "forgot"

export default function AuthPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<AuthMode>("login")
  
  // Form states
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [fullName, setFullName] = useState("")
  const [errorMsg, setErrorMsg] = useState("")
  const [successMsg, setSuccessMsg] = useState("")

  // ==========================================
  // Mutations
  // ==========================================

  // Login Mutation
  const loginMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg("")
      setSuccessMsg("")
      const params = new URLSearchParams()
      params.append("username", email)
      params.append("password", password)
      const res = await authApi.login(params)
      return res.data
    },
    onSuccess: (data) => {
      localStorage.setItem("token", data.access_token)
      // Force React Query to refetch user profiles
      queryClient.invalidateQueries({ queryKey: ["me"] })
      navigate("/", { replace: true })
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.detail || "Authentication login failed.")
    },
  })

  // Register Mutation
  const registerMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg("")
      setSuccessMsg("")
      const res = await authApi.register({
        email,
        password,
        full_name: fullName,
      })
      return res.data
    },
    onSuccess: async () => {
      setSuccessMsg("Account registered successfully! Logging you in...")
      // Execute auto-login immediately for onboarding
      try {
        const params = new URLSearchParams()
        params.append("username", email)
        params.append("password", password)
        const res = await authApi.login(params)
        localStorage.setItem("token", res.data.access_token)
        queryClient.invalidateQueries({ queryKey: ["me"] })
        setTimeout(() => {
          navigate("/", { replace: true })
        }, 1500)
      } catch {
        // Fallback to manual login tab
        setMode("login")
      }
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.detail || "Registration signup failed.")
    },
  })

  // Forgot Password Mutation
  const forgotPasswordMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg("")
      setSuccessMsg("")
      const res = await authApi.forgotPassword(email)
      return res.data
    },
    onSuccess: (data) => {
      setSuccessMsg(data.message || "Password recovery instructions have been sent.")
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.detail || "Password recovery request failed.")
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === "login") {
      loginMutation.mutate()
    } else if (mode === "register") {
      if (password.length < 6) {
        setErrorMsg("Password must contain at least 6 characters.")
        return
      }
      registerMutation.mutate()
    } else {
      forgotPasswordMutation.mutate()
    }
  }

  const toggleMode = (newMode: AuthMode) => {
    setMode(newMode)
    setErrorMsg("")
    setSuccessMsg("")
    setPassword("")
  }

  return (
    <div className="w-screen h-screen flex items-center justify-center relative bg-[#06060a] overflow-hidden px-4">
      {/* Decorative cosmic background glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary/10 blur-[100px] animate-pulse-glow" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-violet-600/10 blur-[100px] animate-pulse-glow" />

      {/* Floating auth card */}
      <div className="w-full max-w-md glass-panel p-8 rounded-2xl shadow-glass-thick border border-white/5 relative z-10 flex flex-col items-center">
        {/* Branding header */}
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-primary to-violet-600 flex items-center justify-center font-bold text-white text-xl shadow-lg shadow-primary/20 mb-3">
            D
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            {mode === "login" && "Welcome Back"}
            {mode === "register" && "Create DocMind AI Account"}
            {mode === "forgot" && "Reset Password"}
          </h2>
          <p className="text-muted-foreground text-xs mt-1.5">
            {mode === "login" && "Enter credentials to access your workspaces"}
            {mode === "register" && "Get started with multi-tenant RAG files search"}
            {mode === "forgot" && "Send recovery instructions to your email"}
          </p>
        </div>

        {/* Display Alert Messages */}
        {errorMsg && (
          <div className="w-full bg-red-950/40 border border-red-500/20 text-red-300 p-3 rounded-lg flex items-start gap-2.5 mb-5 text-xs animate-fade-in-up">
            <ShieldAlert className="w-4 h-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="w-full bg-emerald-950/40 border border-emerald-500/20 text-emerald-300 p-3 rounded-lg flex items-start gap-2.5 mb-5 text-xs animate-fade-in-up">
            <Sparkles className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Interactive form */}
        <form onSubmit={handleSubmit} className="w-full space-y-4">
          {mode === "register" && (
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground font-medium">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  required
                  placeholder="e.g. John Doe"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-secondary/20 border border-border rounded-lg py-2.5 pl-10 pr-4 text-white placeholder-muted-foreground outline-none focus:border-primary transition-colors text-sm"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-medium">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
              <input
                type="email"
                required
                placeholder="e.g. john@hospital.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-secondary/20 border border-border rounded-lg py-2.5 pl-10 pr-4 text-white placeholder-muted-foreground outline-none focus:border-primary transition-colors text-sm"
              />
            </div>
          </div>

          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs text-muted-foreground font-medium">Password</label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => toggleMode("forgot")}
                    className="text-[11px] text-primary hover:underline font-medium"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="relative">
                <KeyRound className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-secondary/20 border border-border rounded-lg py-2.5 pl-10 pr-4 text-white placeholder-muted-foreground outline-none focus:border-primary transition-colors text-sm"
                />
              </div>
            </div>
          )}

          {/* Submit Action */}
          <button
            type="submit"
            disabled={
              loginMutation.isPending ||
              registerMutation.isPending ||
              forgotPasswordMutation.isPending
            }
            className="w-full bg-primary hover:bg-primary/95 text-white font-medium py-2.5 rounded-lg text-sm shadow-lg shadow-primary/20 transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {loginMutation.isPending || registerMutation.isPending || forgotPasswordMutation.isPending
              ? "Processing..."
              : mode === "login"
              ? "Sign In"
              : mode === "register"
              ? "Create Account"
              : "Reset Password"}
          </button>
        </form>

        {/* Auth mode toggle footer */}
        <div className="mt-8 border-t border-border/60 pt-4 w-full text-center text-xs text-muted-foreground">
          {mode === "login" ? (
            <>
              Don't have an account?{" "}
              <button onClick={() => toggleMode("register")} className="text-primary hover:underline font-semibold">
                Sign Up
              </button>
            </>
          ) : mode === "register" ? (
            <>
              Already have an account?{" "}
              <button onClick={() => toggleMode("login")} className="text-primary hover:underline font-semibold">
                Sign In
              </button>
            </>
          ) : (
            <button onClick={() => toggleMode("login")} className="text-primary hover:underline font-semibold">
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
