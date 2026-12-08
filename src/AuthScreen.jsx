import { useState } from 'react'
import { supabase } from './lib/supabase'
import { Store, Mail, Lock, User, ArrowRight } from 'lucide-react'

function AuthScreen({ invitationToken = null }) {
  const [isSignUp, setIsSignUp] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { full_name: fullName },
            ...(invitationToken
              ? { emailRedirectTo: window.location.href }
              : {}),
          },
        })

        if (error) throw error

        if (data.session) {
          setMessage('Account created successfully.')
        } else {
          setMessage('Account created. Check your email for a confirmation link before logging in.')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        })

        if (error) throw error
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-screen auth-layout">
      <div className="shop-photo-collage">
        <img
          src="/images/biasharasmart-login-collage.webp"
          alt="People working in different small businesses"
        />
        <div className="collage-overlay">
          <span>BUILT FOR YOUR BUSINESS</span>
          <h2>Every business.<br />One smarter way to grow.</h2>
          <p>Manage sales, stock and customers with BiasharaSmart.</p>
        </div>
      </div>
      <section className="auth-card glass-panel">
        <div className="auth-brand-icon">
          <Store size={30} />
        </div>

        <h1>BiasharaSmart</h1>
        <p className="auth-subtitle">
          {invitationToken
            ? 'You have been invited to join a business. Sign in or create an account using the invited email address.'
            : isSignUp
              ? 'Create your account and grow your business.'
              : 'Welcome back. Sign in to manage your business.'}
        </p>

        <form onSubmit={handleSubmit}>
          {isSignUp && (
            <label className="auth-field">
              <span>Full name</span>
              <div className="auth-input-wrap">
                <User size={18} />
                <input
                  type="text"
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  required
                />
              </div>
            </label>
          )}

          <label className="auth-field">
            <span>Email address</span>
            <div className="auth-input-wrap">
              <Mail size={18} />
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
          </label>

          <label className="auth-field">
            <span>Password</span>
            <div className="auth-input-wrap">
              <Lock size={18} />
              <input
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={6}
                required
              />
            </div>
          </label>

          {error && <p className="auth-error">{error}</p>}
          {message && <p className="auth-message">{message}</p>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading
              ? 'Please wait...'
              : isSignUp
                ? 'Create account'
                : 'Sign in'}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <p className="auth-switch">
          {isSignUp ? 'Already have an account?' : "Don't have an account?"}
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp)
              setError('')
              setMessage('')
            }}
          >
            {isSignUp ? 'Sign in' : 'Create account'}
          </button>
        </p>

        <p className="auth-footer">© 2026 BiasharaSmart</p>
      </section>
    </main>
  )
}

export default AuthScreen
