import { useState, useEffect, useCallback } from 'react'
import api from '../api/axios'
import { format, isToday, parseISO } from 'date-fns'
import './Admin.css'

const TODAY = format(new Date(), 'yyyy-MM-dd')

const Admin = () => {
  const [selectedDate, setSelectedDate] = useState(TODAY)
  const [stats, setStats]         = useState(null)
  const [perDay, setPerDay]       = useState([])
  const [squadStats, setSquadStats] = useState([])
  const [dayBookings, setDayBookings] = useState([])
  const [loadingStats, setLoadingStats] = useState(true)
  const [loadingDay,   setLoadingDay]   = useState(false)

  // Fetch stats for the selected date + supporting charts
  const fetchStats = useCallback(async (date) => {
    setLoadingStats(true)
    try {
      const [statsRes, perDayRes, squadRes] = await Promise.all([
        api.get(`/admin/stats?date=${date}`),
        api.get('/admin/bookings-per-day'),
        api.get('/admin/squad-stats'),
      ])
      setStats(statsRes.data.stats)
      setPerDay(perDayRes.data.data)
      setSquadStats(squadRes.data.squadStats)
    } catch (err) {
      console.error('Error fetching admin stats', err)
    } finally {
      setLoadingStats(false)
    }
  }, [])

  const fetchDayBookings = useCallback(async (date) => {
    setLoadingDay(true)
    try {
      const { data } = await api.get(`/admin/bookings?date=${date}`)
      setDayBookings(data.bookings)
    } catch (err) {
      console.error('Error fetching day bookings', err)
    } finally {
      setLoadingDay(false)
    }
  }, [])

  useEffect(() => {
    fetchStats(selectedDate)
    fetchDayBookings(selectedDate)
  }, [selectedDate, fetchStats, fetchDayBookings])

  const handleDateChange = (e) => setSelectedDate(e.target.value)

  const handleRefresh = () => {
    fetchStats(selectedDate)
    fetchDayBookings(selectedDate)
  }

  const getUtilClass = (pct) => {
    if (pct >= 90) return 'red'
    if (pct >= 60) return 'orange'
    return 'green'
  }

  const isSelectedToday = selectedDate === TODAY

  if (loadingStats && !stats) {
    return (
      <div className="page" style={{ paddingTop: '84px', textAlign: 'center' }}>
        <div className="spinner"></div>
        <p className="text-secondary mt-2">Loading admin dashboard…</p>
      </div>
    )
  }

  return (
    <div className="page admin-page fade-in" style={{ paddingTop: '84px' }}>

      {/* ── Header with unified date picker ── */}
      <div className="admin-header mb-3">
        <div>
          <h1>👑 Admin Dashboard</h1>
          <p className="text-secondary">Real-time workspace utilization &amp; booking management</p>
        </div>
        <div className="admin-header-controls">
          <div className="date-nav">
            <label className="form-label" htmlFor="admin-date-picker">Viewing date</label>
            <div className="date-nav-row">
              <input
                id="admin-date-picker"
                type="date"
                className="form-input"
                value={selectedDate}
                onChange={handleDateChange}
              />
              {!isSelectedToday && (
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedDate(TODAY)}>
                  Today
                </button>
              )}
            </div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={handleRefresh}>↻ Refresh</button>
        </div>
      </div>

      {/* ── Date heading ── */}
      <h3 className="section-title mb-3">
        {isSelectedToday ? 'Today — ' : ''}
        {format(parseISO(selectedDate), 'EEEE, MMMM d, yyyy')}
        {!isSelectedToday && (
          <span className="badge badge-blue" style={{ marginLeft: '0.75rem', fontSize: '0.7rem' }}>
            Future Date
          </span>
        )}
      </h3>

      {/* ── Stats cards ── */}
      {stats && (
        <>
          <div className="grid-4 mb-3">
            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'rgba(79,142,247,0.15)' }}>🪑</div>
              <div className="stat-value text-blue">{stats.today.total}</div>
              <div className="stat-label">Seats Booked</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'rgba(52,211,153,0.15)' }}>✅</div>
              <div className="stat-value text-green">{stats.today.available}</div>
              <div className="stat-label">Seats Available</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'rgba(167,139,250,0.15)' }}>🔄</div>
              <div className="stat-value" style={{ color: 'var(--accent-purple)' }}>{stats.today.floater}</div>
              <div className="stat-label">Buffer Used</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'rgba(245,158,11,0.15)' }}>📈</div>
              <div className={`stat-value text-${getUtilClass(stats.today.utilizationPercent)}`}>
                {stats.today.utilizationPercent}%
              </div>
              <div className="stat-label">Utilization</div>
            </div>
          </div>

          {/* Utilization bar */}
          <div className="card mb-3">
            <div className="flex justify-between mb-2">
              <h3>Capacity Overview</h3>
              <span className={`badge badge-${getUtilClass(stats.today.utilizationPercent) === 'green' ? 'green' : getUtilClass(stats.today.utilizationPercent) === 'orange' ? 'orange' : 'red'}`}>
                {stats.today.utilizationPercent}% Full
              </span>
            </div>
            <div className="progress-bar" style={{ height: '12px' }}>
              <div
                className={`progress-fill ${getUtilClass(stats.today.utilizationPercent)}`}
                style={{ width: `${stats.today.utilizationPercent}%` }}
              />
            </div>
            <div className="capacity-legend mt-2">
              <div className="legend-item">
                <span className="legend-dot" style={{ background: 'var(--accent-blue)' }}></span>
                Regular: {stats.today.regular}
              </div>
              <div className="legend-item">
                <span className="legend-dot" style={{ background: 'var(--accent-purple)' }}></span>
                Buffer: {stats.today.floater}
              </div>
              <div className="legend-item">
                <span className="legend-dot" style={{ background: 'var(--border-bright)' }}></span>
                Available: {stats.today.available}
              </div>
              <div className="legend-item">
                <span className="legend-dot" style={{ background: 'var(--text-muted)' }}></span>
                Total: 50
              </div>
            </div>
          </div>

          {/* All-time stats */}
          <div className="grid-3 mb-3">
            <div className="stat-card">
              <div className="stat-value">{stats.allTime.totalBookings}</div>
              <div className="stat-label">Total Bookings (All Time)</div>
            </div>
            <div className="stat-card">
              <div className="stat-value text-red">{stats.allTime.totalCancellations}</div>
              <div className="stat-label">Cancellations (All Time)</div>
            </div>
            <div className="stat-card">
              <div className="stat-value text-blue">{stats.allTime.totalEmployees}</div>
              <div className="stat-label">Total Employees</div>
            </div>
          </div>
        </>
      )}

      {/* ── 14-day chart ── */}
      {perDay.length > 0 && (
        <div className="card mb-3">
          <h3 className="mb-2">📊 Bookings — Next 14 Days</h3>
          <div className="perday-grid">
            {perDay.map((d) => (
              <div
                key={d.date}
                className={`perday-col ${d.date === TODAY ? 'today-col' : ''} ${d.date === selectedDate ? 'selected-col' : ''}`}
                onClick={() => setSelectedDate(d.date)}
                style={{ cursor: 'pointer' }}
                title={`${d.date} — ${d.total}/50 booked`}
              >
                <div className="perday-bar-wrap">
                  <div
                    className="perday-bar"
                    style={{ height: `${(d.total / 50) * 100}%`, background: `var(--gradient-brand)` }}
                  />
                </div>
                <div className="perday-pct">{d.utilizationPercent}%</div>
                <div className="perday-date">{format(parseISO(d.date), 'EEE')}</div>
                <div className="perday-num">{format(parseISO(d.date), 'd')}</div>
              </div>
            ))}
          </div>
          <p className="text-muted mt-2" style={{ fontSize: '0.78rem' }}>Click any bar to view that day's stats</p>
        </div>
      )}

      {/* ── Squad stats ── */}
      {squadStats.length > 0 && (
        <div className="card mb-3">
          <h3 className="mb-2">🏢 Squad Activity (Last 30 Days)</h3>
          <div className="squad-table">
            <div className="squad-row squad-row-header">
              <span>Squad</span>
              <span>Batch</span>
              <span>Bookings</span>
              <span>Active Members</span>
              <span>Activity</span>
            </div>
            {squadStats.map((s) => (
              <div key={s.squad} className="squad-row">
                <span className="squad-name">Squad {s.squad}</span>
                <span>
                  <span className={`badge ${s.squad <= 5 ? 'badge-blue' : 'badge-orange'}`}>
                    Batch {s.squad <= 5 ? 1 : 2}
                  </span>
                </span>
                <span style={{ fontWeight: 700 }}>{s.totalBookings}</span>
                <span>{s.uniqueMembers} / 8</span>
                <span>
                  <div className="progress-bar" style={{ width: '100px', display: 'inline-block' }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min((s.totalBookings / (8 * 10)) * 100, 100)}%` }}
                    />
                  </div>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Day bookings table ── */}
      <div className="card">
        <div className="flex justify-between items-center mb-2">
          <h3>
            📋 Bookings for {format(parseISO(selectedDate), 'EEE, MMM d')}
            {dayBookings.length > 0 && (
              <span className="badge badge-blue" style={{ marginLeft: '0.6rem' }}>
                {dayBookings.filter(b => b.status === 'booked').length} booked
              </span>
            )}
          </h3>
        </div>

        {loadingDay ? (
          <div className="spinner"></div>
        ) : dayBookings.length === 0 ? (
          <div className="empty-state" style={{ padding: '1.5rem 0' }}>
            <p className="text-secondary">No bookings found for this date</p>
          </div>
        ) : (
          <div className="admin-bookings-table">
            <div className="admin-row admin-row-header">
              <span>Name</span>
              <span>Email</span>
              <span>Squad</span>
              <span>Seat</span>
              <span>Type</span>
              <span>Status</span>
            </div>
            {dayBookings.map((b) => (
              <div key={b.id} className="admin-row">
                <span style={{ fontWeight: 600 }}>{b.user?.name}</span>
                <span className="text-secondary">{b.user?.email}</span>
                <span>
                  <span className="badge badge-blue">Squad {b.user?.squad}</span>
                </span>
                <span>#{b.seat?.seatNumber}</span>
                <span>
                  <span className={`badge ${b.bookingType === 'floater' ? 'badge-purple' : 'badge-green'}`}>
                    {b.bookingType}
                  </span>
                </span>
                <span>
                  <span className={`badge ${b.status === 'booked' ? 'badge-green' : 'badge-red'}`}>
                    {b.status}
                  </span>
                </span>
              </div>
            ))}
            <div className="admin-summary">
              <span className="text-muted">
                {dayBookings.filter(b => b.status === 'booked').length} booked ·{' '}
                {dayBookings.filter(b => b.status === 'cancelled').length} cancelled
              </span>
            </div>
          </div>
        )}
      </div>

    </div>
  )
}

export default Admin
