
import { useEffect, useState } from 'react'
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
  MoreHorizontal,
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

const transactions = [
  { id: 'INV-2048', customer: 'Grace Wanjiku', date: 'Today, 10:42 AM', amount: 2450, status: 'Paid', initials: 'GW', color: 'purple' },
  { id: 'INV-2047', customer: 'David Mwangi', date: 'Today, 10:18 AM', amount: 1800, status: 'Paid', initials: 'DM', color: 'blue' },
  { id: 'INV-2046', customer: 'Mary Achieng', date: 'Today, 9:56 AM', amount: 3200, status: 'Credit', initials: 'MA', color: 'pink' },
  { id: 'INV-2045', customer: 'John Kamau', date: 'Today, 9:21 AM', amount: 950, status: 'Paid', initials: 'JK', color: 'green' },
]

const products = [
  { name: 'Cooking Oil 1L', category: 'Household', stock: 4, level: 'critical' },
  { name: 'Sugar 2kg', category: 'Groceries', stock: 8, level: 'low' },
  { name: 'Rice 5kg', category: 'Groceries', stock: 6, level: 'low' },
  { name: 'Unga 2kg', category: 'Groceries', stock: 3, level: 'critical' },
]

const money = (amount) =>
  new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(amount)

function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [inventoryProducts, setInventoryProducts] = useState([])
  const [sales, setSales] = useState([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)

  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [business, setBusiness] = useState(null)
  const [businessLoading, setBusinessLoading] = useState(false)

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
        setBusinessLoading(false)
        return
      }

      setBusinessLoading(true)

      const { data, error } = await supabase
        .from('businesses')
        .select('*')
        .eq('owner_id', session.user.id)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle()

      if (cancelled) return

      if (error) {
        console.error('Business loading failed:', error.message)
      }

      setBusiness(data ?? null)
      setBusinessLoading(false)
    }

    loadBusiness()

    return () => {
      cancelled = true
    }
  }, [session])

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

  if (!session) {
    return <AuthScreen />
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

  if (!business) {
    return (
      <BusinessSetup
        session={session}
        onBusinessCreated={setBusiness}
      />
    )
  }

  return (
    <main className="app-shell">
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
          <div className="business-avatar">K</div>
          <div className="business-info">
            <strong>{business.name}</strong>
            <span>{business.business_type || "Business workspace"}</span>
          </div>
          <MoreHorizontal size={20} />
        </div>

        <p className="nav-heading">WORKSPACE</p>
        <nav className="navigation">
          {navigation.map((item) => {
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
                {item.label === 'Products & Stock' && <span className="nav-count">4</span>}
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
            <div className="profile-avatar">S</div>
            <div className="profile-info">
              <strong>Shop Admin</strong>
              <span>Administrator</span>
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
              <h2>{activePage === 'Dashboard' ? 'Good afternoon, Admin' : activePage}</h2>
              <p className="welcome-text">Here's what's happening with your business today.</p>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="search-box glass-panel">
              <Search size={18} />
              <input type="search" placeholder="Search anything..." />
              <kbd>⌘ K</kbd>
            </label>
            <div className="notification-wrap">
              <button
                className="icon-button glass-panel notification-button"
                onClick={() => setShowNotifications(!showNotifications)}
                aria-label="Notifications"
              >
                <Bell size={19} />
                <span className="notification-dot" />
              </button>
              {showNotifications && (
                <div className="notification-popover glass-panel">
                  <strong>Notifications</strong>
                  <p><AlertTriangle size={15} /> 4 products are running low on stock.</p>
                  <p><Wallet size={15} /> You have a customer credit to follow up.</p>
                </div>
              )}
            </div>
            <div className="topbar-avatar">S</div>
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
              <h3>{money(28450)}</h3>
              <div className="stat-footer">
                <span className="trend positive"><ArrowUpRight size={15} /> 12.8%</span>
                <span>vs yesterday</span>
              </div>
              <div className="mini-bars">
                {[30, 48, 38, 65, 45, 75, 58, 90, 68, 100, 72, 85].map((height, i) =>
                  <span key={i} style={{ height: `${height}%` }} />
                )}
              </div>
            </article>

            <article className="stat-card glass-panel">
              <div className="stat-top">
                <span>Gross profit</span>
                <div className="stat-icon green"><TrendingUp size={19} /></div>
              </div>
              <h3>{money(8650)}</h3>
              <div className="stat-footer">
                <span className="trend positive"><ArrowUpRight size={15} /> 8.2%</span>
                <span>vs yesterday</span>
              </div>
              <div className="mini-bars green-bars">
                {[42, 58, 35, 70, 55, 85, 62, 92, 74, 100, 80, 90].map((height, i) =>
                  <span key={i} style={{ height: `${height}%` }} />
                )}
              </div>
            </article>

            <article className="stat-card glass-panel">
              <div className="stat-top">
                <span>Expenses</span>
                <div className="stat-icon orange"><Wallet size={19} /></div>
              </div>
              <h3>{money(4250)}</h3>
              <div className="stat-footer">
                <span className="trend negative"><ArrowDownRight size={15} /> 3.4%</span>
                <span>vs yesterday</span>
              </div>
              <div className="mini-bars orange-bars">
                {[75, 55, 82, 48, 65, 38, 72, 52, 88, 62, 45, 58].map((height, i) =>
                  <span key={i} style={{ height: `${height}%` }} />
                )}
              </div>
            </article>

            <article className="stat-card glass-panel">
              <div className="stat-top">
                <span>Transactions</span>
                <div className="stat-icon blue"><Receipt size={19} /></div>
              </div>
              <h3>48</h3>
              <div className="stat-footer">
                <span className="trend positive"><ArrowUpRight size={15} /> 6.5%</span>
                <span>vs yesterday</span>
              </div>
              <div className="mini-bars blue-bars">
                {[35, 52, 42, 68, 48, 78, 60, 88, 70, 100, 82, 92].map((height, i) =>
                  <span key={i} style={{ height: `${height}%` }} />
                )}
              </div>
            </article>
          </section>

          <section className="middle-grid">
            <article className="chart-card glass-panel">
              <div className="card-heading">
                <div>
                  <h3>Sales performance</h3>
                  <p>Your sales activity throughout the week</p>
                </div>
                <select aria-label="Sales period" defaultValue="This week">
                  <option>This week</option>
                  <option>This month</option>
                  <option>This year</option>
                </select>
              </div>
              <div className="chart-summary">
                <strong>{money(156800)}</strong>
                <span className="trend positive"><ArrowUpRight size={15} /> 14.6%</span>
                <span className="chart-period">compared to last week</span>
              </div>
              <div className="chart">
                <div className="chart-y-labels">
                  <span>40k</span><span>30k</span><span>20k</span><span>10k</span><span>0</span>
                </div>
                <div className="chart-plot">
                  <div className="chart-grid-lines"><i /><i /><i /><i /><i /></div>
                  <svg viewBox="0 0 700 190" preserveAspectRatio="none" role="img" aria-label="Illustrative weekly sales chart">
                    <defs>
                      <linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="#8b7cf6" stopOpacity=".3" />
                        <stop offset="100%" stopColor="#8b7cf6" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d="M0 145 C40 130 55 135 100 112 S165 125 200 95 S260 105 300 82 S365 110 400 75 S465 85 500 58 S565 82 600 42 S665 55 700 22 L700 190 L0 190 Z" fill="url(#salesFill)" />
                    <path d="M0 145 C40 130 55 135 100 112 S165 125 200 95 S260 105 300 82 S365 110 400 75 S465 85 500 58 S565 82 600 42 S665 55 700 22" fill="none" stroke="#7967e9" strokeWidth="3" strokeLinecap="round" />
                    <circle cx="600" cy="42" r="5" fill="#fff" stroke="#7967e9" strokeWidth="3" />
                  </svg>
                  <div className="chart-x-labels">
                    <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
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
                <MoreHorizontal size={20} />
              </div>
              <div className="insight-item">
                <div className="insight-icon purple"><ShoppingCart size={18} /></div>
                <div><strong>Average sale</strong><span>Per transaction</span></div>
                <b>{money(593)}</b>
              </div>
              <div className="insight-item">
                <div className="insight-icon blue"><Users size={18} /></div>
                <div><strong>Customer debt</strong><span>Outstanding credit</span></div>
                <b>{money(12400)}</b>
              </div>
              <div className="insight-item">
                <div className="insight-icon green"><Package size={18} /></div>
                <div><strong>Products</strong><span>Active items</span></div>
                <b>126</b>
              </div>
              <div className="insight-tip">
                <TrendingUp size={17} />
                <p>Your sales are trending upward this week. Keep it going!</p>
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
                    <tr><th>Customer</th><th>Invoice</th><th>Amount</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {transactions.map((transaction) => (
                      <tr key={transaction.id}>
                        <td>
                          <div className="customer-cell">
                            <div className={`customer-avatar ${transaction.color}`}>{transaction.initials}</div>
                            <strong>{transaction.customer}</strong>
                          </div>
                        </td>
                        <td className="muted-cell">{transaction.id}</td>
                        <td className="amount-cell">{money(transaction.amount)}</td>
                        <td><span className={`status-pill ${transaction.status.toLowerCase()}`}>{transaction.status}</span></td>
                      </tr>
                    ))}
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
                <span className="alert-count">4 items</span>
              </div>
              <div className="stock-list">
                {products.map((product) => (
                  <div className="stock-item" key={product.name}>
                    <div className="product-icon"><Package size={18} /></div>
                    <div className="product-info"><strong>{product.name}</strong><span>{product.category}</span></div>
                    <div className={`stock-quantity ${product.level}`}>{product.stock} left</div>
                  </div>
                ))}
              </div>
              <button className="text-button stock-action" onClick={() => setActivePage('Products & Stock')}>
                Manage inventory <ArrowUpRight size={15} />
              </button>
            </article>
          </section>

          <footer className="dashboard-footer">
            <span>© 2026 BiasharaSmart</span>
            <span>Making business simpler, every day.</span>
            <span className="demo-label">DEMO DATA</span>
          </footer>
            </>
          )}
        </div>
      </section>
    </main>
  )
}

export default App
