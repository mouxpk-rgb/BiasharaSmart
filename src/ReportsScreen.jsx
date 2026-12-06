import { useEffect, useMemo, useState } from 'react'
import {
  TrendingUp,
  ShoppingCart,
  Receipt,
  Wallet,
  Package,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react'
import { supabase } from './lib/supabase'

const today = new Date()
const dateString = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)

function ReportsScreen({ business }) {
  const [startDate, setStartDate] = useState(dateString(monthStart))
  const [endDate, setEndDate] = useState(dateString(today))
  const [sales, setSales] = useState([])
  const [expenses, setExpenses] = useState([])
  const [creditSales, setCreditSales] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const currency = business?.currency_code || 'KES'
  const money = (value) =>
    new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(Number(value) || 0)

  useEffect(() => {
    if (!business?.id || !startDate || !endDate || startDate > endDate) return

    let cancelled = false

    async function loadReports() {
      setLoading(true)
      setError('')

      const start = new Date(`${startDate}T00:00:00`).toISOString()
      const endExclusive = new Date(
        new Date(`${endDate}T00:00:00`).getTime() + 86400000
      ).toISOString()

      const results = await Promise.all([
        supabase
          .from('sales')
          .select(`
            id,
            total,
            payment_method,
            sold_at,
            sale_items (
              product_name,
              quantity,
              line_total,
              unit_cost
            )
          `)
          .eq('business_id', business.id)
          .gte('sold_at', start)
          .lt('sold_at', endExclusive)
          .order('sold_at', { ascending: true }),

        supabase
          .from('expenses')
          .select('id, amount, expense_date, category')
          .eq('business_id', business.id)
          .gte('expense_date', startDate)
          .lte('expense_date', endDate),

        supabase
          .from('sales')
          .select('total')
          .eq('business_id', business.id)
          .eq('payment_method', 'Credit'),

        supabase
          .from('customer_payments')
          .select('amount')
          .eq('business_id', business.id),
      ])

      if (cancelled) return

      const failed = results.find((result) => result.error)

      if (failed) {
        console.error('Reports loading failed:', failed.error)
        setError(failed.error.message || 'Could not load report data.')
      } else {
        setSales(results[0].data || [])
        setExpenses(results[1].data || [])
        setCreditSales(results[2].data || [])
        setPayments(results[3].data || [])
      }

      setLoading(false)
    }

    loadReports()

    return () => {
      cancelled = true
    }
  }, [business?.id, startDate, endDate])

  const report = useMemo(() => {
    const revenue = sales.reduce((sum, sale) => sum + Number(sale.total || 0), 0)
    const expenseTotal = expenses.reduce(
      (sum, expense) => sum + Number(expense.amount || 0),
      0
    )

    let knownCost = 0
    let knownGrossProfit = 0
    let knownItems = 0
    let totalItems = 0

    const products = {}
    const methods = {}

    sales.forEach((sale) => {
      const method = sale.payment_method || 'Other'
      methods[method] = (methods[method] || 0) + Number(sale.total || 0)

      ;(sale.sale_items || []).forEach((item) => {
        const quantity = Number(item.quantity || 0)
        const lineTotal = Number(item.line_total || 0)

        totalItems += 1

        if (item.unit_cost !== null && item.unit_cost !== undefined) {
          const cost = Number(item.unit_cost) * quantity
          knownCost += cost
          knownGrossProfit += lineTotal - cost
          knownItems += 1
        }

        const name = item.product_name || 'Unnamed product'

        if (!products[name]) {
          products[name] = { quantity: 0, revenue: 0 }
        }

        products[name].quantity += quantity
        products[name].revenue += lineTotal
      })
    })

    const outstandingCredit =
      creditSales.reduce((sum, sale) => sum + Number(sale.total || 0), 0) -
      payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)

    return {
      revenue,
      expenseTotal,
      knownCost,
      knownGrossProfit,
      netEstimate: knownGrossProfit - expenseTotal,
      saleCount: sales.length,
      outstandingCredit: Math.max(0, outstandingCredit),
      knownItems,
      totalItems,
      costCoverage: totalItems ? (knownItems / totalItems) * 100 : 100,
      products: Object.entries(products)
        .map(([name, values]) => ({ name, ...values }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5),
      methods: Object.entries(methods).sort((a, b) => b[1] - a[1]),
    }
  }, [sales, expenses, creditSales, payments])

  const statCards = [
    {
      label: 'Sales revenue',
      value: money(report.revenue),
      detail: `${report.saleCount} transactions`,
      icon: ShoppingCart,
      color: 'violet',
    },
    {
      label: 'Recorded expenses',
      value: money(report.expenseTotal),
      detail: `${expenses.length} expense records`,
      icon: Receipt,
      color: 'orange',
    },
    {
      label: 'Verified gross profit',
      value: money(report.knownGrossProfit),
      detail: 'Only items with recorded cost',
      icon: TrendingUp,
      color: 'green',
    },
    {
      label: 'Outstanding customer credit',
      value: money(report.outstandingCredit),
      detail: 'Current unpaid balance',
      icon: Wallet,
      color: 'blue',
    },
  ]

  return (
    <div className="reports-screen">
      <div className="page-heading reports-heading">
        <div>
          <span className="eyebrow">BUSINESS INTELLIGENCE</span>
          <h2>Reports & analytics</h2>
          <p>Understand your sales, costs and business performance.</p>
        </div>
        <button
          className="secondary-button"
          onClick={() => {
            setStartDate(dateString(monthStart))
            setEndDate(dateString(today))
          }}
        >
          <RefreshCw size={16} /> This month
        </button>
      </div>

      <section className="reports-filter glass-panel">
        <div>
          <label htmlFor="report-start">From</label>
          <input
            id="report-start"
            type="date"
            value={startDate}
            max={endDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="report-end">To</label>
          <input
            id="report-end"
            type="date"
            value={endDate}
            min={startDate}
            max={dateString(today)}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </div>
      </section>

      {error && (
        <div className="reports-error">
          <AlertTriangle size={18} />
          <span>Could not load reports: {error}</span>
        </div>
      )}

      {loading ? (
        <div className="reports-loading glass-panel">Loading your business reports...</div>
      ) : (
        <>
          <section className="reports-stats-grid">
            {statCards.map((stat) => {
              const Icon = stat.icon
              return (
                <article className="report-stat-card glass-panel" key={stat.label}>
                  <div className="report-stat-top">
                    <span>{stat.label}</span>
                    <div className={`stat-icon ${stat.color}`}>
                      <Icon size={19} />
                    </div>
                  </div>
                  <h3>{stat.value}</h3>
                  <p>{stat.detail}</p>
                </article>
              )
            })}
          </section>

          <section className="report-profit-panel glass-panel">
            <div className="report-section-heading">
              <div>
                <span className="eyebrow">PROFITABILITY</span>
                <h3>Cost and profit breakdown</h3>
              </div>
              <TrendingUp size={21} />
            </div>

            <div className="profit-breakdown">
              <div><span>Sales revenue</span><strong>{money(report.revenue)}</strong></div>
              <div><span>Known cost of goods sold</span><strong>{money(report.knownCost)}</strong></div>
              <div><span>Verified gross profit</span><strong>{money(report.knownGrossProfit)}</strong></div>
              <div><span>Recorded expenses</span><strong>{money(report.expenseTotal)}</strong></div>
              <div className="profit-total">
                <span>Estimated net profit</span>
                <strong>{money(report.netEstimate)}</strong>
              </div>
            </div>

            <div className="cost-coverage">
              <div className="cost-coverage-heading">
                <span>Product cost coverage</span>
                <strong>{report.costCoverage.toFixed(0)}%</strong>
              </div>
              <div className="cost-coverage-track">
                <span style={{ width: `${report.costCoverage}%` }} />
              </div>
              <p>
                Cost recorded for {report.knownItems} of {report.totalItems} sold product lines.
                {report.knownItems < report.totalItems
                  ? ' Profit figures are incomplete because some older sales have no saved product cost.'
                  : ' All sold product lines in this period have recorded costs.'}
              </p>
            </div>
          </section>

          <div className="reports-lower-grid">
            <section className="report-list-panel glass-panel">
              <div className="report-section-heading">
                <div>
                  <span className="eyebrow">PRODUCT PERFORMANCE</span>
                  <h3>Best-selling products</h3>
                </div>
                <Package size={20} />
              </div>
              {report.products.length ? report.products.map((product, index) => (
                <div className="report-list-row" key={product.name}>
                  <span className="report-rank">{index + 1}</span>
                  <div className="report-row-main">
                    <strong>{product.name}</strong>
                    <span>{money(product.revenue)} revenue</span>
                  </div>
                  <strong>{product.quantity} sold</strong>
                </div>
              )) : <p className="reports-empty">No product sales in this period.</p>}
            </section>

            <section className="report-list-panel glass-panel">
              <div className="report-section-heading">
                <div>
                  <span className="eyebrow">PAYMENT ANALYSIS</span>
                  <h3>Sales by payment method</h3>
                </div>
                <Wallet size={20} />
              </div>
              {report.methods.length ? report.methods.map(([method, amount]) => (
                <div className="report-list-row" key={method}>
                  <div className="report-row-main">
                    <strong>{method}</strong>
                    <span>{report.revenue ? ((amount / report.revenue) * 100).toFixed(1) : 0}% of revenue</span>
                  </div>
                  <strong>{money(amount)}</strong>
                </div>
              )) : <p className="reports-empty">No sales in this period.</p>}
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export default ReportsScreen
