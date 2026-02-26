import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/axios'
import './Auth.css'

const Register = () => {
  const [form, setForm] = useState({ name: '', email: '', password: '', squad: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/register', {
        ...form,
        squad: parseInt(form.squad),
      })
      login(data.user, data.token)
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  const selectedSquad = parseInt(form.squad)
  const inferredBatch = selectedSquad ? (selectedSquad <= 5 ? 1 : 2) : null
  const batchDays = inferredBatch === 1 ? 'Mon, Tue, Wed' : inferredBatch === 2 ? 'Thu, Fri' : null

  return (
    <div className="auth-page">
      <div className="auth-container fade-in">
        <div className="auth-logo">
          <span className="auth-logo-icon">🪑</span>
          <h1>Seat<span style={{ color: 'var(--accent-blue)' }}>Sync</span></h1>
          <p>Create your workspace account</p>
        </div>

        <div className="card auth-card">
          <h2 className="auth-title">Create Account</h2>
          <p className="auth-subtitle">Join your squad's booking system</p>

          {error && <div className="alert alert-error mt-2">{error}</div>}

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label htmlFor="name" className="form-label">Full Name</label>
              <input id="name" type="text" name="name" className="form-input"
                placeholder="John Doe" value={form.name} onChange={handleChange} required />
            </div>

            <div className="form-group">
              <label htmlFor="reg-email" className="form-label">Email</label>
              <input id="reg-email" type="email" name="email" className="form-input"
                placeholder="you@company.com" value={form.email} onChange={handleChange} required />
            </div>

            <div className="form-group">
              <label htmlFor="reg-password" className="form-label">Password</label>
              <input id="reg-password" type="password" name="password" className="form-input"
                placeholder="Min. 6 characters" value={form.password} onChange={handleChange} required minLength={6} />
            </div>

            <div className="form-group">
              <label htmlFor="squad" className="form-label">Squad (1–10)</label>
              <select id="squad" name="squad" className="form-input" value={form.squad} onChange={handleChange} required>
                <option value="">Select your squad</option>
                {[...Array(10)].map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    Squad {i + 1} — {i < 5 ? 'Batch 1 (Mon/Tue/Wed)' : 'Batch 2 (Thu/Fri)'}
                  </option>
                ))}
              </select>
              {batchDays && (
                <div className="alert alert-info" style={{ padding: '0.5rem 0.75rem', fontSize: '0.8rem' }}>
                  📅 Your batch books on: <strong>{batchDays}</strong>
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={loading}>
              {loading ? <><span className="spinner spinner-sm"></span> Creating…</> : 'Create Account'}
            </button>
          </form>

          <p className="auth-footer">
            Already have an account?{' '}
            <Link to="/login" className="auth-link">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Register
