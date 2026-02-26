import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './Navbar.css'

const Navbar = () => {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        {/* Logo */}
        <Link to={isAdmin ? '/admin' : '/dashboard'} className="navbar-logo">
          <span className="logo-icon">🪑</span>
          <span className="logo-text">Seat<span className="logo-accent">Sync</span></span>
        </Link>

        {/* Nav links */}
        <div className="navbar-links">
          {isAdmin ? (
            <Link to="/admin" className="nav-link">Admin Panel</Link>
          ) : (
            <Link to="/dashboard" className="nav-link">My Bookings</Link>
          )}
        </div>

        {/* User Info */}
        <div className="navbar-user">
          <div className="user-info">
            <div className="user-avatar">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="user-details">
              <span className="user-name">{user?.name}</span>
              <span className={`badge ${isAdmin ? 'badge-purple' : 'badge-blue'}`}>
                {isAdmin ? '👑 Admin' : `Squad ${user?.squad} · Batch ${user?.batch}`}
              </span>
            </div>
          </div>
          <button onClick={handleLogout} className="btn btn-ghost btn-sm logout-btn">
            Sign Out
          </button>
        </div>
      </div>
    </nav>
  )
}

export default Navbar
