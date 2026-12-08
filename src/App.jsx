
import { useEffect, useRef, useState } from 'react'
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  Receipt,
  ChartNoAxesCombined,
  Settings,
  Search,
  Minus,
  Trash2,
  CreditCard,
  Bell,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  LogOut,
  Menu,
  Wallet,
  TrendingUp,
  AlertTriangle,
  X,
} from 'lucide-react'
import PosScreen from './PosScreen.jsx'
import ProductsScreen from './ProductsScreen.jsx'
import CustomersScreen from './CustomersScreen.jsx'
import ExpensesScreen from './ExpensesScreen.jsx'
import ReportsScreen from './ReportsScreen.jsx'
import SettingsScreen from './SettingsScreen.jsx'
import PlansScreen from './PlansScreen.jsx'
import TeamScreen from './TeamScreen.jsx'
import AuthScreen from './AuthScreen.jsx'
import BusinessSetup from './BusinessSetup.jsx'
import { supabase } from './lib/supabase'
import './App.css'

const navigation = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Sales', icon: ShoppingCart },
  { label: 'Products & Stock', icon: Package },
  { label: 'Customers', icon: Users },
  { label: 'Expenses', icon: Receipt },
  { label: 'Reports', icon: ChartNoAxesCombined },
]

const getDateKey = (date, timeZone = 'Africa/Nairobi') => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  )

  return `${values.year}-${values.month}-${values.day}`
}

const getInitials = (value = '') => {
  const parts = value.trim().split(/[\s._-]+/).filter(Boolean)

  if (parts.length === 0) return 'U'

  return parts.length > 1
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : parts[0].slice(0, 2).toUpperCase()
}

const getDisplayName = (email = '') => {
  const username = email.split('@')[0] || 'Account'
  const firstPart = username.split(/[._-]/)[0]

  return firstPart.charAt(0).toUpperCase() + firstPart.slice(1)
}

const getGreeting = (timeZone = 'Africa/Nairobi') => {
  const hour = Number(
    new Intl.DateTimeFormat('en-KE', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone,
    }).format(new Date())
  )

  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

const money = (amount) =>
  new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(amount)

function App() {
  const invitationRoute = window.location.pathname === '/accept-invitation'
  const invitationToken = invitationRoute
    ? new URLSearchParams(window.location.search).get('token')
    : null

  const [invitationState, setInvitationState] = useState(() =>
    invitationRoute
      ? (invitationToken ? 'waiting' : 'error')
      : 'none'
  )
  const [invitationError, setInvitationError] = useState('')
  const invitationAttempted = useRef(null)

  const [activePage, setActivePage] = useState('Dashboard')
  const [inventoryProducts, setInventoryProducts] = useState([])
  const [sales, setSales] = useState([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [globalSearch, setGlobalSearch] = useState('')
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('biasharasmart-theme') === 'dark'
        ? 'dark'
        : 'light'
    } catch {
      return 'light'
    }
  })

  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [business, setBusiness] = useState(null)
  const [businessRole, setBusinessRole] = useState(null)
  const [businessLoading, setBusinessLoading] = useState(false)
  const [businessAccessError, setBusinessAccessError] = useState('')
  const [dashboardExpenses, setDashboardExpenses] = useState([])
  const [dashboardCreditSales, setDashboardCreditSales] = useState([])
  const [dashboardPayments, setDashboardPayments] = useState([])
  const [dashboardDataLoading, setDashboardDataLoading] = useState(false)
  const [dashboardChartPeriod, setDashboardChartPeriod] = useState('This week')

  useEffect(() => {
    try {
      localStorage.setItem('biasharasmart-theme', theme)
    } catch {
      // Theme still works for the current session if storage is unavailable.
    }

    document.documentElement.dataset.theme = theme
    document.body.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error(error.message)
      setSession(data?.session ?? null)
      setAuthLoading(false)
    })

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, newSession) => {
        setSession(newSession)
      })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadBusiness() {
      if (!session?.user?.id) {
        setBusiness(null)
        setBusinessRole(null)
        setBusinessAccessError('')
        setBusinessLoading(false)
        return
      }

      setBusinessLoading(true)
      setBusinessAccessError('')

      try {
        const { data: membership, error: membershipError } = await supabase
          .from('business_members')
          .select('business_id, role, business:businesses(*)')
          .eq('user_id', session.user.id)
          .limit(1)
          .maybeSingle()

        if (membershipError) throw membershipError

        if (membership?.business) {
          if (cancelled) return

          setBusiness(membership.business)
          setBusinessRole(membership.role)
        } else {
          // Fallback for an owner whose membership record is missing.
          const { data: ownedBusiness, error: ownerError } = await supabase
            .from('businesses')
            .select('*')
            .eq('owner_id', session.user.id)
            .order('created_at', { ascending: true })
            .limit(1)
            .maybeSingle()

          if (ownerError) throw ownerError
          if (cancelled) return

          setBusiness(ownedBusiness ?? null)
          setBusinessRole(ownedBusiness ? 'owner' : null)
        }
      } catch (error) {
        console.error('Business access loading failed:', error.message)

        if (!cancelled) {
          setBusiness(null)
          setBusinessRole(null)
          setBusinessAccessError(error.message || 'Unable to load business access.')
        }
      } finally {
        if (!cancelled) setBusinessLoading(false)
      }
    }

    loadBusiness()

    return () => {
      cancelled = true
    }
  }, [session])

  useEffect(() => {
    if (!invitationRoute || !invitationToken || !session?.user?.id) {
      return
    }

    const attemptKey = `${session.user.id}:${invitationToken}`

    if (invitationAttempted.current === attemptKey) {
      return
    }

    invitationAttempted.current = attemptKey
    setInvitationState('processing')
    setInvitationError('')

    async function acceptInvitation() {
      try {
        const { error } = await supabase.rpc(
          'accept_business_invitation',
          { p_token: invitationToken }
        )

        if (error) throw error

        setInvitationState('success')
        window.location.replace('/')
      } catch (error) {
        console.error('Invitation acceptance failed:', error.message)
        setInvitationError(
          error.message || 'We could not accept this invitation.'
        )
        setInvitationState('error')
      }
    }

    acceptInvitation()
  }, [invitationRoute, invitationToken, session])

  useEffect(() => {
    let cancelled = false

    async function loadProducts() {
      if (!business?.id) {
        setInventoryProducts([])
        return
      }

      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('business_id', business.id)
        .eq('is_active', true)
        .order('name')

      if (cancelled) return

      if (error) {
        console.error('Product loading failed:', error.message)
        return
      }

      setInventoryProducts(data.map((product) => ({
        id: product.id,
        name: product.name,
        category: product.category || 'Other',
        buyingPrice: Number(product.buying_price),
        sellingPrice: Number(product.selling_price),
        stock: Number(product.stock),
        lowStock: Number(product.low_stock),
      })))
    }

    loadProducts()

    return () => {
      cancelled = true
    }
  }, [business?.id])

  useEffect(() => {
    let cancelled = false

    async function loadSales() {
      if (!business?.id) {
        setSales([])
        return
      }

      const { data, error } = await supabase
        .from('sales')
        .select(`
          id,
          receipt_number,
          sold_at,
          payment_method,
          total,
          sale_items (
            id,
            product_id,
            product_name,
            unit_price,
            unit_cost,
            quantity,
            line_total
          )
        `)
        .eq('business_id', business.id)
        .order('sold_at', { ascending: false })

      if (cancelled) return

      if (error) {
        console.error('Sales loading failed:', error.message)
        return
      }

      setSales(data.map((sale) => ({
        id: sale.id,
        receiptNumber: sale.receipt_number,
        date: sale.sold_at,
        paymentMethod: sale.payment_method,
        total: Number(sale.total),
        items: (sale.sale_items || []).map((item) => ({
          id: item.product_id || item.id,
          name: item.product_name,
          price: Number(item.unit_price),
          cost: item.unit_cost === null ? null : Number(item.unit_cost),
          quantity: Number(item.quantity),
          lineTotal: Number(item.line_total),
        })),
      })))
    }

    loadSales()

    return () => {
      cancelled = true
    }
  }, [business?.id])

  useEffect(() => {
    let cancelled = false

    async function loadDashboardFinancialData() {
      if (!business?.id) {
        setDashboardExpenses([])
        setDashboardCreditSales([])
        setDashboardPayments([])
        return
      }

      setDashboardDataLoading(true)

      const today = getDateKey(
        new Date(),
        business.timezone || 'Africa/Nairobi'
      )

      const [expensesResult, creditSalesResult, paymentsResult] =
        await Promise.all([
          supabase
            .from('expenses')
            .select('id, amount, expense_date')
            .eq('business_id', business.id)
            .eq('expense_date', today),

          supabase
            .from('sales')
            .select('id, total')
            .eq('business_id', business.id)
            .eq('payment_method', 'Credit'),

          supabase
            .from('customer_payments')
            .select('id, amount')
            .eq('business_id', business.id),
        ])

      if (cancelled) return

      if (expensesResult.error) {
        console.error('Dashboard expenses loading failed:', expensesResult.error.message)
      } else {
        setDashboardExpenses(expensesResult.data || [])
      }

      if (creditSalesResult.error) {
        console.error('Dashboard credit sales loading failed:', creditSalesResult.error.message)
      } else {
        setDashboardCreditSales(creditSalesResult.data || [])
      }

      if (paymentsResult.error) {
        console.error('Dashboard customer payments loading failed:', paymentsResult.error.message)
      } else {
        setDashboardPayments(paymentsResult.data || [])
      }

      setDashboardDataLoading(false)
    }

    loadDashboardFinancialData()

    return () => {
      cancelled = true
    }
  }, [business?.id])

  const businessTimezone = business?.timezone || 'Africa/Nairobi'
  const todayKey = getDateKey(new Date(), businessTimezone)

  const todaysSales = sales.filter(
    (sale) => sale.date &&
      getDateKey(new Date(sale.date), businessTimezone) === todayKey
  )

  const todayRevenue = todaysSales.reduce(
    (total, sale) => total + sale.total,
    0
  )

  const todayTransactions = todaysSales.length

  const todayVerifiedGrossProfit = todaysSales.reduce(
    (total, sale) => total + sale.items.reduce(
      (itemTotal, item) => itemTotal + (
        item.cost === null
          ? 0
          : item.lineTotal - item.cost * item.quantity
      ),
      0
    ),
    0
  )

  const todayCostCoverage = (() => {
    const items = todaysSales.flatMap((sale) => sale.items)
    const knownCostItems = items.filter((item) => item.cost !== null)
    const totalValue = items.reduce((sum, item) => sum + item.lineTotal, 0)
    const knownValue = knownCostItems.reduce((sum, item) => sum + item.lineTotal, 0)

    return totalValue > 0 ? (knownValue / totalValue) * 100 : 100
  })()

  const todayExpenses = dashboardExpenses.reduce(
    (total, expense) => total + Number(expense.amount),
    0
  )

  const outstandingCustomerCredit = Math.max(
    0,
    dashboardCreditSales.reduce((total, sale) => total + Number(sale.total), 0) -
    dashboardPayments.reduce((total, payment) => total + Number(payment.amount), 0)
  )

  const averageSale = todayTransactions > 0
    ? todayRevenue / todayTransactions
    : 0

  const lowStockProducts = inventoryProducts.filter(
    (product) => product.stock <= product.lowStock
  )

  const recentSales = sales.slice(0, 5)

  const searchQuery = globalSearch.trim().toLowerCase()

  const globalSearchResults = searchQuery
    ? [
        ...inventoryProducts
          .filter((product) =>
            [product.name, product.category]
              .some((value) => String(value || '').toLowerCase().includes(searchQuery))
          )
          .slice(0, 5)
          .map((product) => ({
            id: `product-${product.id}`,
            title: product.name,
            detail: `Product · ${product.stock} in stock`,
            page: 'Products & Stock',
          })),
        ...sales
          .filter((sale) =>
            [sale.receiptNumber, sale.paymentMethod, ...sale.items.map((item) => item.name)]
              .some((value) => String(value || '').toLowerCase().includes(searchQuery))
          )
          .slice(0, 5)
          .map((sale) => ({
            id: `sale-${sale.id}`,
            title: sale.receiptNumber || 'Sale',
            detail: `Sale · ${money(sale.total)}`,
            page: 'Sales',
          })),
      ].slice(0, 8)
    : []

  // Build sales chart buckets using the business calendar.
  const chartTodayKey = getDateKey(new Date(), businessTimezone)
  const [chartYear, chartMonthNumber, chartDay] = chartTodayKey
    .split('-')
    .map(Number)
  const chartMonth = chartMonthNumber - 1
  const chartWeekday = (
    new Date(Date.UTC(chartYear, chartMonth, chartDay)).getUTCDay() + 6
  ) % 7

  let chartBuckets = []

  if (dashboardChartPeriod === 'This week') {
    const monday = new Date(
      Date.UTC(chartYear, chartMonth, chartDay - chartWeekday)
    )

    chartBuckets = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday)
      date.setUTCDate(monday.getUTCDate() + index)

      return {
        label: date.toLocaleDateString('en-KE', {
          weekday: 'short',
          timeZone: 'UTC',
        }),
        key: date.toISOString().slice(0, 10),
        total: 0,
      }
    })
  } else if (dashboardChartPeriod === 'This month') {
    chartBuckets = Array.from({ length: 5 }, (_, index) => ({
      label: `Week ${index + 1}`,
      bucket: index,
      total: 0,
    }))
  } else {
    chartBuckets = Array.from({ length: 12 }, (_, index) => ({
      label: new Date(Date.UTC(chartYear, index, 1)).toLocaleDateString('en-KE', {
        month: 'short',
        timeZone: 'UTC',
      }),
      bucket: index,
      total: 0,
    }))
  }

  sales.forEach((sale) => {
    if (!sale.date) return

    const saleDate = new Date(sale.date)
    if (Number.isNaN(saleDate.getTime())) return

    const saleKey = getDateKey(saleDate, businessTimezone)
    const [saleYear, saleMonthNumber, saleDay] = saleKey
      .split('-')
      .map(Number)

    if (dashboardChartPeriod === 'This week') {
      const bucket = chartBuckets.find((item) => item.key === saleKey)
      if (bucket) bucket.total += sale.total
    } else if (dashboardChartPeriod === 'This month') {
      if (saleYear === chartYear && saleMonthNumber === chartMonthNumber) {
        const weekIndex = Math.min(4, Math.floor((saleDay - 1) / 7))
        chartBuckets[weekIndex].total += sale.total
      }
    } else if (saleYear === chartYear) {
      chartBuckets[saleMonthNumber - 1].total += sale.total
    }
  })

  const chartTotal = chartBuckets.reduce((sum, bucket) => sum + bucket.total, 0)
  const chartHighest = Math.max(...chartBuckets.map((bucket) => bucket.total), 0)
  const chartScale = Math.max(4, Math.ceil(chartHighest / 4) * 4)

  const chartPoints = chartBuckets.map((bucket, index) => ({
    x: chartBuckets.length === 1
      ? 350
      : (index / (chartBuckets.length - 1)) * 700,
    y: 170 - (bucket.total / chartScale) * 150,
  }))

  const chartLinePath = chartPoints
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ')

  const chartFillPath = chartLinePath
    ? `${chartLinePath} L 700 190 L 0 190 Z`
    : ''

  const chartAxisLabels = [4, 3, 2, 1, 0].map((step) =>
    new Intl.NumberFormat('en-KE', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format((chartScale / 4) * step)
  )

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Sign out failed:', error.message)
    }
  }



  if (authLoading) {
    return (
      <main className="auth-screen">
        <section className="auth-card glass-panel">
          <h1>BiasharaSmart</h1>
          <p className="auth-subtitle">Checking your account...</p>
        </section>
      </main>
    )
  }

  if (invitationRoute && !invitationToken) {
    return (
      <main className="auth-screen">
        <section className="auth-card glass-panel">
          <h1>BiasharaSmart</h1>
          <p className="auth-subtitle">
            This invitation link is incomplete or invalid. Please ask the business owner to send you a new invitation.
          </p>
        </section>
      </main>
    )
  }

  if (!session) {
    return <AuthScreen invitationToken={invitationRoute ? invitationToken : null} />
  }

  if (invitationRoute && invitationToken) {
    return (
      <main className="auth-screen">
        <section className="auth-card glass-panel">
          <h1>BiasharaSmart</h1>
          <p className="auth-subtitle">
            {invitationState === 'error'
              ? 'We could not accept this invitation.'
              : 'Validating your invitation and preparing your business workspace...'}
          </p>

          {invitationState === 'error' && (
            <>
              <p className="auth-error">{invitationError}</p>
              <button
                className="auth-submit"
                type="button"
                onClick={handleSignOut}
              >
                Sign out and use another account
              </button>
            </>
          )}
        </section>
      </main>
    )
  }

  if (businessLoading) {
    return (
      <main className="auth-screen">
        <section className="auth-card glass-panel">
          <h1>BiasharaSmart</h1>
          <p className="auth-subtitle">Preparing your business workspace...</p>
        </section>
      </main>
    )
  }

  if (businessAccessError) {
    return (
      <main className="auth-screen">
        <section className="auth-card glass-panel">
          <h1>BiasharaSmart</h1>
          <p className="auth-subtitle">
            We couldn't load your business workspace. Please refresh the page and try again.
          </p>
        </section>
      </main>
    )
  }

  if (!business) {
    return (
      <BusinessSetup
        session={session}
        onBusinessCreated={(createdBusiness) => {
          setBusiness(createdBusiness)
          setBusinessRole('owner')
        }}
      />
    )
  }

  return (
    <main className={`app-shell ${theme === 'dark' ? 'dark-mode' : ''}`} data-theme={theme}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="ambient ambient-three" />

      <aside className={`sidebar glass-panel ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">B</div>
          <div>
            <h1>Biashara<span>Smart</span></h1>
            <p>BUSINESS MANAGEMENT</p>
          </div>
          <button className="mobile-close icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <X size={19} />
          </button>
        </div>

        <div className="business-switcher">
          <div className="business-avatar">{getInitials(business.name)}</div>
          <div className="business-info">
            <strong>{business.name}</strong>
            <span>{business.business_type || "Business workspace"}</span>
          </div>
        </div>

        <p className="nav-heading">WORKSPACE</p>
        <nav className="navigation">
          {navigation
            .filter((item) =>
              item.label !== 'Employees & Team' ||
              businessRole === 'owner' ||
              businessRole === 'admin'
            )
            .concat(
              businessRole === 'owner' || businessRole === 'admin'
                ? [{ label: 'Employees & Team', icon: Users }]
                : []
            )
            .map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                className={`nav-link ${activePage === item.label ? 'active' : ''}`}
                onClick={() => {
                  setActivePage(item.label)
                  setMenuOpen(false)
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.label === 'Products & Stock' && lowStockProducts.length > 0 && <span className="nav-count">{lowStockProducts.length}</span>}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon"><TrendingUp size={18} /></div>
            <strong>Grow your business</strong>
            <p>Unlock more insights and powerful tools.</p>
            <button onClick={() => setActivePage('Plans')}>Explore plans <ArrowUpRight size={15} /></button>
          </div>
          <button className="nav-link settings-link" onClick={() => setActivePage('Settings')}>
            <Settings size={19} />
            <span>Settings</span>
          </button>
          <div className="profile">
            <div className="profile-avatar">{getInitials(session?.user?.email)}</div>
            <div className="profile-info">
              <strong>{getDisplayName(session?.user?.email)}</strong>
              <span>Business owner</span>
            </div>
            <button
              className="icon-button"
              onClick={handleSignOut}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={19} />
            </button>
          </div>
        </div>
      </aside>

      {menuOpen && <button className="mobile-overlay" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu icon-button" onClick={() => setMenuOpen(true)} aria-label="Open menu">
              <Menu size={21} />
            </button>
            <div>
              <p className="breadcrumb">Workspace <span>/</span> {activePage}</p>
              <h2>{activePage === 'Dashboard' ? `${getGreeting(business.timezone)}${getDisplayName(session?.user?.email) ? `, ${getDisplayName(session?.user?.email)}` : ''}` : activePage}</h2>
              <p className="welcome-text">Here's what's happening with your business today.</p>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="global-search-wrap">
              <label className="search-box glass-panel">
                <Search size={18} />
                <input
                  type="search"
                  placeholder="Search products or sales..."
                  value={globalSearch}
                  onChange={(event) => {
                    setGlobalSearch(event.target.value)
                    setShowSearchResults(true)
                  }}
                  onFocus={() => setShowSearchResults(true)}
                />
              </label>

              {showSearchResults && searchQuery && (
                <div className="global-search-results glass-panel">
                  {globalSearchResults.length > 0 ? (
                    globalSearchResults.map((result) => (
                      <button
                        key={result.id}
                        className="global-search-result"
                        onClick={() => {
                          setActivePage(result.page)
                          setGlobalSearch('')
                          setShowSearchResults(false)
                          setMenuOpen(false)
                        }}
                      >
                        <span className="global-search-result-icon">
                          {result.page === 'Sales'
                            ? <Receipt size={16} />
                            : <Package size={16} />}
                        </span>
                        <span className="global-search-result-text">
                          <strong>{result.title}</strong>
                          <small>{result.detail}</small>
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="global-search-empty">No matching products or sales found.</p>
                  )}
                </div>
              )}
            </div>
            <div className="notification-wrap">
              <button
                className="icon-button glass-panel notification-button"
                onClick={() => setShowNotifications(!showNotifications)}
                aria-label="Notifications"
              >
                <Bell size={19} />
                {!dashboardDataLoading && (
                  lowStockProducts.length > 0 || outstandingCustomerCredit > 0
                ) && <span className="notification-dot" />}
              </button>
              {showNotifications && (
                <div className="notification-popover glass-panel">
                  <strong>Notifications</strong>
                  {dashboardDataLoading ? (
                    <>
                      <p><AlertTriangle size={15} /> Checking stock alerts...</p>
                      <p><Wallet size={15} /> Checking customer credit...</p>
                    </>
                  ) : (
                    <>
                      <p>
                        <AlertTriangle size={15} />
                        {lowStockProducts.length > 0
                          ? `${lowStockProducts.length} products are running low on stock.`
                          : 'No products are running low on stock.'}
                      </p>
                      <p>
                        <Wallet size={15} />
                        {outstandingCustomerCredit > 0
                          ? `${money(outstandingCustomerCredit)} in customer credit needs follow-up.`
                          : 'No outstanding customer credit.'}
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
            <div className="topbar-avatar">{getInitials(session?.user?.email)}</div>
          </div>
        </header>

        <div className="dashboard-content">
          {activePage === 'Sales' || activePage === 'New sale' ? (
            <PosScreen products={inventoryProducts} setProducts={setInventoryProducts} sales={sales} setSales={setSales} businessId={business.id} />
          ) : activePage === 'Products & Stock' ? (
            <ProductsScreen products={inventoryProducts} setProducts={setInventoryProducts} businessId={business.id} />
          ) : activePage === 'Customers' ? (
            <CustomersScreen businessId={business.id} />
          ) : activePage === 'Expenses' ? (
            <ExpensesScreen businessId={business.id} />
          ) : activePage === 'Reports' ? (
            <ReportsScreen business={business} />
          ) : activePage === 'Employees & Team' ? (
            <TeamScreen business={business} businessRole={businessRole} />
          ) : activePage === 'Settings' ? (
            <SettingsScreen
              business={business}
              onBusinessUpdated={setBusiness}
              theme={theme}
              setTheme={setTheme}
            />
          ) : activePage === 'Plans' ? (
            <PlansScreen />
          ) : (
            <>
          <div className="page-heading">
            <div>
              <span className="eyebrow">OVERVIEW</span>
              <h2>Business overview</h2>
              <p>Monitor your shop's performance at a glance.</p>
            </div>
            <button className="primary-button" onClick={() => setActivePage('New sale')}>
              <Plus size={18} /> New sale
            </button>
          </div>

          <section className="stats-grid">
            <article className="stat-card glass-panel">
              <div className="stat-top">
                <span>Total sales</span>
                <div className="stat-icon violet"><ShoppingCart size={19} /></div>
              </div>
              <h3>{dashboardDataLoading ? 'Loading…' : money(todayRevenue)}</h3>
              <div className="stat-footer">
                <span className="trend">Today</span>
                <span>Recorded sales</span>
              </div>

            </article>

            <article className="stat-card glass-panel">
              <div className="stat-top">
                <span>Gross profit</span>
                <div className="stat-icon green"><TrendingUp size={19} /></div>
              </div>
              <h3>{dashboardDataLoading ? 'Loading…' : money(todayVerifiedGrossProfit)}</h3>
              <div className="stat-footer">
                <span className="trend">{Math.round(todayCostCoverage)}% cost coverage</span>
                <span>Verified costs only</span>
              </div>

            </article>

            <article className="stat-card glass-panel">
              <div className="stat-top">
                <span>Expenses</span>
                <div className="stat-icon orange"><Wallet size={19} /></div>
              </div>
              <h3>{dashboardDataLoading ? 'Loading…' : money(todayExpenses)}</h3>
              <div className="stat-footer">
                <span className="trend">Today</span>
                <span>Recorded expenses</span>
              </div>

            </article>

            <article className="stat-card glass-panel">
              <div className="stat-top">
                <span>Transactions</span>
                <div className="stat-icon blue"><Receipt size={19} /></div>
              </div>
              <h3>{dashboardDataLoading ? '…' : todayTransactions}</h3>
              <div className="stat-footer">
                <span className="trend">Today</span>
                <span>Completed sales</span>
              </div>

            </article>
          </section>

          <section className="middle-grid">
            <article className="chart-card glass-panel">
              <div className="card-heading">
                <div>
                  <h3>Sales performance</h3>
                  <p>
                    {dashboardChartPeriod === 'This week'
                      ? 'Daily sales for this week'
                      : dashboardChartPeriod === 'This month'
                        ? 'Weekly sales for this month'
                        : 'Monthly sales for this year'}
                  </p>
                </div>
                <select
                  aria-label="Sales period"
                  value={dashboardChartPeriod}
                  onChange={(event) => setDashboardChartPeriod(event.target.value)}
                >
                  <option>This week</option>
                  <option>This month</option>
                  <option>This year</option>
                </select>
              </div>
              <div className="chart-summary">
                <strong>{money(chartTotal)}</strong>
                <span className="chart-period">
                  {dashboardChartPeriod} · Recorded sales
                </span>
              </div>
              <div className="chart">
                <div className="chart-y-labels">
                  {chartAxisLabels.map((label, index) => (
                    <span key={index}>{label}</span>
                  ))}
                </div>
                <div className="chart-plot">
                  <div className="chart-grid-lines"><i /><i /><i /><i /><i /></div>
                  <svg viewBox="0 0 700 190" preserveAspectRatio="none" role="img" aria-label={`Sales performance for ${dashboardChartPeriod}`}>
                    <defs>
                      <linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="#8b7cf6" stopOpacity=".3" />
                        <stop offset="100%" stopColor="#8b7cf6" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {chartFillPath && (
                      <path d={chartFillPath} fill="url(#salesFill)" />
                    )}
                    {chartLinePath && (
                      <path
                        d={chartLinePath}
                        fill="none"
                        stroke="#7967e9"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {chartPoints.length > 0 && (
                      <circle
                        cx={chartPoints[chartPoints.length - 1].x}
                        cy={chartPoints[chartPoints.length - 1].y}
                        r="5"
                        fill="#fff"
                        stroke="#7967e9"
                        strokeWidth="3"
                      />
                    )}
                  </svg>
                  <div className="chart-x-labels">
                    {chartBuckets.map((bucket) => (
                      <span key={bucket.label}>{bucket.label}</span>
                    ))}
                  </div>
                </div>
              </div>
            </article>

            <article className="quick-card glass-panel">
              <div className="card-heading">
                <div>
                  <h3>Quick insights</h3>
                  <p>A little about your shop</p>
                </div>
              </div>
              <div className="insight-item">
                <div className="insight-icon purple"><ShoppingCart size={18} /></div>
                <div><strong>Average sale</strong><span>Per transaction</span></div>
                <b>{money(averageSale)}</b>
              </div>
              <div className="insight-item">
                <div className="insight-icon blue"><Users size={18} /></div>
                <div><strong>Customer debt</strong><span>Outstanding credit</span></div>
                <b>{dashboardDataLoading ? 'Loading…' : money(outstandingCustomerCredit)}</b>
              </div>
              <div className="insight-item">
                <div className="insight-icon green"><Package size={18} /></div>
                <div><strong>Products</strong><span>Active items</span></div>
                <b>{inventoryProducts.length}</b>
              </div>
              <div className="insight-tip">
                <TrendingUp size={17} />
                <p>
                  {todayTransactions > 0
                    ? `You have recorded ${todayTransactions} sales today, with ${money(todayRevenue)} in revenue.`
                    : 'No sales have been recorded today yet. Your sales activity will appear here.'}
                </p>
              </div>
            </article>
          </section>

          <section className="bottom-grid">
            <article className="table-card glass-panel">
              <div className="card-heading">
                <div>
                  <h3>Recent transactions</h3>
                  <p>Your latest sales activity</p>
                </div>
                <button className="text-button" onClick={() => setActivePage('Sales')}>View all <ArrowUpRight size={15} /></button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Sale</th><th>Receipt</th><th>Amount</th><th>Payment</th></tr>
                  </thead>
                  <tbody>
                    {recentSales.length > 0 ? (
                      recentSales.map((sale) => (
                        <tr key={sale.id}>
                          <td>
                            <div className="customer-cell">
                              <strong>Sale recorded</strong>
                              <span className="muted-cell">
                                {new Date(sale.date).toLocaleString('en-KE', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  timeZone: businessTimezone,
                                })}
                              </span>
                            </div>
                          </td>
                          <td className="muted-cell">{sale.receiptNumber}</td>
                          <td className="amount-cell">{money(sale.total)}</td>
                          <td><span className="status-pill">{sale.paymentMethod}</span></td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4" className="muted-cell">No sales recorded yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="stock-card glass-panel">
              <div className="card-heading">
                <div>
                  <h3>Low stock alerts</h3>
                  <p>Items that need restocking</p>
                </div>
                <span className="alert-count">{lowStockProducts.length} items</span>
              </div>
              <div className="stock-list">
                {lowStockProducts.length > 0 ? (
                  lowStockProducts.map((product) => {
                    const stockLevel =
                      product.stock === 0 ||
                      product.stock <= Math.max(1, product.lowStock / 2)
                        ? 'critical'
                        : 'low'

                    return (
                      <div className="stock-item" key={product.id}>
                        <div className="product-icon"><Package size={18} /></div>
                        <div className="product-info">
                          <strong>{product.name}</strong>
                          <span>{product.category}</span>
                        </div>
                        <div className={`stock-quantity ${stockLevel}`}>
                          {product.stock} left
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <p className="muted-cell">No low-stock products. Your inventory is looking good.</p>
                )}
              </div>
              <button className="text-button stock-action" onClick={() => setActivePage('Products & Stock')}>
                Manage inventory <ArrowUpRight size={15} />
              </button>
            </article>
          </section>

          <footer className="dashboard-footer">
            <span>© 2026 BiasharaSmart</span>
            <span>Making business simpler, every day.</span>
            <span className="demo-label">LIVE DATA</span>
          </footer>
            </>
          )}
        </div>
      </section>
    </main>
  )
}

export default App
