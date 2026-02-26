import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import api from '../api/axios'
import { format, addDays, startOfWeek, isSameDay, isWeekend, isPast } from 'date-fns'
import Toast from '../components/Toast'
import './Dashboard.css'

const Dashboard = () => {
  const { user } = useAuth()
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [availability, setAvailability] = useState(null)
  const [myBookings, setMyBookings] = useState([])
  const [loadingAvail, setLoadingAvail] = useState(false)
  const [loadingBook, setLoadingBook] = useState(false)
  const [toasts, setToasts] = useState([])
  const [calendarStart, setCalendarStart] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }))

  const showMessage = (text, type = 'success') => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, text, type }])
  }

  const removeToast = (id) => setToasts(prev => prev.filter(t => t.id !== id))

  const fetchAvailability = useCallback(async (date) => {
    if (isWeekend(date)) {
      setAvailability({ isWeekend: true })
      return
    }
    setLoadingAvail(true)
    try {
      const dateStr = format(date, 'yyyy-MM-dd')
      const { data } = await api.get(`/seats/availability?date=${dateStr}`)
      setAvailability(data)
    } catch (err) {
      setAvailability(null)
    } finally {
      setLoadingAvail(false)
    }
  }, [])

  const fetchMyBookings = useCallback(async () => {
    try {
      const { data } = await api.get('/bookings/upcoming')
      setMyBookings(data.bookings)
    } catch (err) {
      console.error('Failed to fetch bookings', err)
    }
  }, [])

  useEffect(() => {
    fetchAvailability(selectedDate)
    fetchMyBookings()
  }, [selectedDate, fetchAvailability, fetchMyBookings])

  const handleBook = async (bookingType) => {
    setLoadingBook(true)
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd')
      const { data } = await api.post('/bookings', { date: dateStr, bookingType })
      showMessage(`✅ Seat #${data.booking.seat.seatNumber} booked for ${format(selectedDate, 'EEE, MMM d')}!`)
      fetchAvailability(selectedDate)
      fetchMyBookings()
    } catch (err) {
      showMessage(err.response?.data?.message || 'Booking failed', 'error')
    } finally {
      setLoadingBook(false)
    }
  }

  const handleCancel = async (bookingId) => {
    if (!window.confirm('Cancel this booking?')) return
    try {
      await api.delete(`/bookings/${bookingId}`)
      showMessage('Booking cancelled. Seat is now a buffer slot.', 'success')
      fetchMyBookings()
      fetchAvailability(selectedDate)
    } catch (err) {
      showMessage(err.response?.data?.message || 'Cancel failed', 'error')
    }
  }

  const todayBooking = myBookings.find(b =>
    isSameDay(new Date(b.date), selectedDate)
  )

  // Build 2-week calendar grid
  const calendarDays = []
  for (let i = 0; i < 14; i++) {
    calendarDays.push(addDays(calendarStart, i))
  }

  const isDateBooked = (date) =>
    myBookings.some(b => isSameDay(new Date(b.date), date))

  const utilizationColor = (pct) => {
    if (pct >= 90) return 'red'
    if (pct >= 70) return 'orange'
    return 'green'
  }

  const now = new Date()
  const isAfter3PM = now.getHours() >= 10

  return (
    <>
      {/* Toast MUST live outside .fade-in — CSS transform on an ancestor breaks position:fixed */}
      <div className="toast-container">
        {toasts.map(t => (
          <Toast key={t.id} message={t.text} type={t.type} onClose={() => removeToast(t.id)} />
        ))}
      </div>

      <div className="page dashboard fade-in" style={{ paddingTop: '84px' }}>
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h1>My Workspace</h1>
          <p className="text-secondary">
            Squad {user?.squad} · Batch {user?.batch} ·{' '}
            {user?.batch === 1 ? 'Books Mon / Tue / Wed' : 'Books Thu / Fri'}
          </p>
        </div>
        <div className="header-badges">
          <span className="badge badge-blue">🏢 Squad {user?.squad}</span>
          <span className={`badge ${user?.batch === 1 ? 'badge-green' : 'badge-orange'}`}>
            Batch {user?.batch}
          </span>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* === LEFT: Calendar === */}
        <div className="left-panel">
          <div className="card">
            <div className="panel-header">
              <h3>📅 Calendar</h3>
              <div className="calendar-nav">
                <button className="btn btn-ghost btn-sm" onClick={() => setCalendarStart(s => addDays(s, -7))} title="Previous week">‹</button>
                <span className="text-muted" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                  {format(calendarStart, 'MMM d')} – {format(addDays(calendarStart, 13), 'MMM d, yyyy')}
                </span>
                <button className="btn btn-ghost btn-sm" onClick={() => setCalendarStart(s => addDays(s, 7))} title="Next week">›</button>
              </div>
            </div>

            <div className="calendar-weekdays">
              {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => (
                <span key={d} className="weekday-label">{d}</span>
              ))}
            </div>

            <div className="calendar-grid">
              {calendarDays.map((day, i) => {
                const weekend = isWeekend(day)
                const past = isPast(day) && !isSameDay(day, new Date())
                const selected = isSameDay(day, selectedDate)
                const booked = isDateBooked(day)
                const today = isSameDay(day, new Date())

                return (
                  <button
                    key={i}
                    className={`cal-day ${selected ? 'selected' : ''} ${weekend ? 'weekend' : ''} ${past ? 'past' : ''} ${booked ? 'booked' : ''} ${today ? 'today' : ''}`}
                    onClick={() => !weekend && !past && setSelectedDate(day)}
                    disabled={weekend || past}
                  >
                    <span className="cal-day-num">{format(day, 'd')}</span>
                    {booked && <span className="cal-dot" title="You have a booking"></span>}
                    {today && <span className="cal-today-label">Today</span>}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Seat Availability for selected date */}
          <div className="card mt-2">
            <h3>📊 {format(selectedDate, 'EEEE, MMM d')}</h3>

            {loadingAvail ? (
              <div className="spinner"></div>
            ) : availability?.isWeekend ? (
              <div className="alert alert-warning mt-2">
                🚫 Weekend — bookings not allowed
              </div>
            ) : availability ? (
              <div className="avail-section mt-2">
                {/* Utilization bar */}
                <div className="util-bar-wrap">
                  <div className="flex justify-between mb-1">
                    <span className="text-muted">Utilization</span>
                    <span className={`text-${utilizationColor(availability.utilizationPercent)} bold`}>
                      {availability.utilizationPercent}%
                    </span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className={`progress-fill ${utilizationColor(availability.utilizationPercent)}`}
                      style={{ width: `${availability.utilizationPercent}%` }}
                    />
                  </div>
                  <p className="text-muted mt-1">{availability.totalBooked} / 50 seats booked</p>
                </div>

                {/* Seat type breakdown */}
                <div className="seat-breakdown grid-2 mt-2">
                  <div className="seat-type-card">
                    <div className="seat-type-icon">🪑</div>
                    <div className="seat-count">{availability.regular?.available}</div>
                    <div className="seat-type-label">Regular Available</div>
                    <div className="text-muted">{availability.regular?.booked} booked</div>
                  </div>
                  <div className="seat-type-card">
                    <div className="seat-type-icon">🔄</div>
                    <div className="seat-count" style={{ color: isAfter3PM ? 'var(--accent-green)' : 'var(--text-muted)' }}>
                      {isAfter3PM ? availability.buffer?.available : '—'}
                    </div>
                    <div className="seat-type-label">Buffer Available</div>
                    <div className="text-muted">{isAfter3PM ? 'Bookable now' : 'Opens at 10 AM'}</div>
                  </div>
                </div>

                {/* Book Actions */}
                {!todayBooking ? (
                  <div className="book-actions mt-2">
                    {availability.availableTotal > 0 ? (
                      <>
                        <button
                          className="btn btn-success btn-full"
                          onClick={() => handleBook('regular')}
                          disabled={loadingBook || availability.regular?.available === 0}
                        >
                          {loadingBook ? <span className="spinner spinner-sm" /> : '🪑'} Book Regular Seat
                        </button>
                        {isAfter3PM && availability.buffer?.available > 0 && (
                          <button
                            className="btn btn-primary btn-full mt-1"
                            onClick={() => handleBook('floater')}
                            disabled={loadingBook}
                          >
                            {loadingBook ? <span className="spinner spinner-sm" /> : '🔄'} Book Buffer Seat
                          </button>
                        )}
                        {!isAfter3PM && (
                          <p className="text-muted text-center mt-1" style={{ fontSize: '0.8rem' }}>
                            🕒 Buffer seats available after 10:00 AM (up to 7 days ahead)
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="alert alert-error">
                        🔴 No seats available — {format(selectedDate, 'MMM d')} is fully booked
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="already-booked mt-2">
                    <div className="alert alert-success">
                      ✅ You have Seat #{todayBooking.seat.seatNumber} booked on this day
                    </div>
                    <button
                      className="btn btn-danger btn-full btn-sm mt-1"
                      onClick={() => handleCancel(todayBooking.id)}
                    >
                      Cancel Booking
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="alert alert-info mt-2">Select a date to view availability</div>
            )}
          </div>
        </div>

        {/* === RIGHT: Upcoming Bookings === */}
        <div className="right-panel">
          <div className="card">
            <div className="panel-header">
              <h3>📋 Upcoming Bookings</h3>
              <span className="badge badge-blue">{myBookings.length}</span>
            </div>

            {myBookings.length === 0 ? (
              <div className="empty-state mt-2">
                <p>📭 No upcoming bookings</p>
                <p className="text-muted">Select a date on the calendar to book your seat</p>
              </div>
            ) : (
              <div className="bookings-list mt-2">
                {myBookings.map((b) => (
                  <div key={b.id} className="booking-item">
                    <div className="booking-main">
                      <div className="booking-date">
                        <span className="date-day">{format(new Date(b.date), 'EEE')}</span>
                        <span className="date-num">{format(new Date(b.date), 'd')}</span>
                        <span className="date-mon">{format(new Date(b.date), 'MMM')}</span>
                      </div>
                      <div className="booking-info">
                        <div className="flex items-center gap-1">
                          <span className="booking-seat">Seat #{b.seat.seatNumber}</span>
                          <span className={`badge ${b.bookingType === 'floater' ? 'badge-purple' : 'badge-green'} badge-xs`}>
                            {b.bookingType}
                          </span>
                        </div>
                        <span className="text-muted">{format(new Date(b.date), 'EEEE, MMMM d')}</span>
                      </div>
                    </div>
                    <button
                      className="btn btn-ghost btn-sm cancel-btn"
                      onClick={() => handleCancel(b.id)}
                      title="Cancel booking"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Stats */}
          <div className="card mt-2">
            <h3>📈 My Stats</h3>
            <div className="my-stats mt-2">
              <div className="mini-stat">
                <span className="mini-stat-value">{myBookings.length}</span>
                <span className="mini-stat-label">Upcoming</span>
              </div>
              <div className="mini-stat">
                <span className="mini-stat-value">{myBookings.filter(b => b.bookingType === 'regular').length}</span>
                <span className="mini-stat-label">Regular</span>
              </div>
              <div className="mini-stat">
                <span className="mini-stat-value">{myBookings.filter(b => b.bookingType === 'floater').length}</span>
                <span className="mini-stat-label">Buffer</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  )
}

export default Dashboard
