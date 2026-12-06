import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, Pencil, Trash2, X, Users, UserRound, Wallet, AlertCircle, Receipt } from 'lucide-react'
import { supabase } from './lib/supabase'

function CustomersScreen({ businessId }) {
  const [customers, setCustomers] = useState([])
  const [creditSales, setCreditSales] = useState([])
  const [customerPayments, setCustomerPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [viewingCustomer, setViewingCustomer] = useState(null)
  const [repaymentAmount, setRepaymentAmount] = useState('')
  const [repaymentMethod, setRepaymentMethod] = useState('Cash')
  const [repaymentNote, setRepaymentNote] = useState('')
  const [repaymentSaving, setRepaymentSaving] = useState(false)
  const [creditError, setCreditError] = useState('')

  const emptyForm = { name: '', phone: '', email: '' }
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    async function loadCustomers() {
      if (!businessId) return

      setLoading(true)
      setError('')

      try {
        const [customersResult, salesResult, paymentsResult] =
          await Promise.all([
            supabase
              .from('customers')
              .select('*')
              .eq('business_id', businessId)
              .order('name'),

            supabase
              .from('sales')
              .select('customer_id, total, sold_at, receipt_number')
              .eq('business_id', businessId)
              .eq('payment_method', 'Credit'),

            supabase
              .from('customer_payments')
              .select('id, customer_id, amount, payment_method, note, received_at')
              .eq('business_id', businessId)
              .order('received_at', { ascending: false }),
          ])

        if (customersResult.error) throw customersResult.error
        if (salesResult.error) throw salesResult.error
        if (paymentsResult.error) throw paymentsResult.error

        setCustomers(customersResult.data || [])
        setCreditSales(salesResult.data || [])
        setCustomerPayments(paymentsResult.data || [])
      } catch (error) {
        console.error('Customer financial data loading failed:', error)
        setError('Could not load customer and credit information. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    loadCustomers()
  }, [businessId])

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) return customers

    return customers.filter(customer =>
      customer.name.toLowerCase().includes(term) ||
      (customer.phone || '').toLowerCase().includes(term) ||
      (customer.email || '').toLowerCase().includes(term)
    )
  }, [customers, search])

  const customerBalances = useMemo(() => {
    const balances = {}

    customers.forEach(customer => {
      balances[customer.id] = 0
    })

    creditSales.forEach(sale => {
      if (sale.customer_id) {
        balances[sale.customer_id] =
          (balances[sale.customer_id] || 0) + Number(sale.total || 0)
      }
    })

    customerPayments.forEach(payment => {
      if (payment.customer_id) {
        balances[payment.customer_id] =
          (balances[payment.customer_id] || 0) - Number(payment.amount || 0)
      }
    })

    Object.keys(balances).forEach(customerId => {
      balances[customerId] = Math.max(0, balances[customerId])
    })

    return balances
  }, [customers, creditSales, customerPayments])

  const totalOutstanding = Object.values(customerBalances)
    .reduce((total, balance) => total + balance, 0)

  const customersWithDebt = Object.values(customerBalances)
    .filter(balance => balance > 0).length

  const openNewCustomer = () => {
    setForm(emptyForm)
    setEditingId(null)
    setError('')
    setShowForm(true)
  }

  const openEditCustomer = (customer) => {
    setForm({
      name: customer.name || '',
      phone: customer.phone || '',
      email: customer.email || '',
    })
    setEditingId(customer.id)
    setError('')
    setShowForm(true)
  }

  const saveCustomer = async (event) => {
    event.preventDefault()

    if (!businessId || !form.name.trim()) return

    setSaving(true)
    setError('')

    try {
      const customerData = {
        business_id: businessId,
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
      }

      let savedCustomer

      if (editingId) {
        const { data, error } = await supabase
          .from('customers')
          .update(customerData)
          .eq('id', editingId)
          .eq('business_id', businessId)
          .select()
          .single()

        if (error) throw error
        savedCustomer = data

        setCustomers(current =>
          current.map(customer =>
            customer.id === editingId ? savedCustomer : customer
          ).sort((a, b) => a.name.localeCompare(b.name))
        )
      } else {
        const { data, error } = await supabase
          .from('customers')
          .insert(customerData)
          .select()
          .single()

        if (error) throw error
        savedCustomer = data

        setCustomers(current =>
          [...current, savedCustomer].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
        )
      }

      setShowForm(false)
      setEditingId(null)
      setForm(emptyForm)
    } catch (error) {
      console.error('Customer saving failed:', error)
      setError(error.message || 'The customer could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const deleteCustomer = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this customer?'
    )

    if (!confirmed || !businessId) return

    try {
      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', id)
        .eq('business_id', businessId)

      if (error) throw error

      setCustomers(current =>
        current.filter(customer => customer.id !== id)
      )
    } catch (error) {
      console.error('Customer deletion failed:', error)
      setError(error.message || 'The customer could not be deleted.')
    }
  }

  const recordRepayment = async (event) => {
    event.preventDefault()

    if (!viewingCustomer || !businessId) return

    const amount = Number(repaymentAmount)
    const balance = customerBalances[viewingCustomer.id] || 0

    if (!Number.isFinite(amount) || amount <= 0) {
      setCreditError('Enter a valid repayment amount.')
      return
    }

    if (amount > balance) {
      setCreditError('The repayment cannot exceed the outstanding balance.')
      return
    }

    setRepaymentSaving(true)
    setCreditError('')

    try {
      const { error } = await supabase.rpc('record_customer_repayment', {
        p_business_id: businessId,
        p_customer_id: viewingCustomer.id,
        p_amount: amount,
        p_payment_method: repaymentMethod,
        p_note: repaymentNote.trim() || null,
      })

      if (error) throw error

      const { data, error: refreshError } = await supabase
        .from('customer_payments')
        .select('id, customer_id, amount, payment_method, note, received_at')
        .eq('business_id', businessId)
        .order('received_at', { ascending: false })

      if (refreshError) {
        console.error('Payment history refresh failed:', refreshError)
        setCreditError('Payment was recorded, but history could not refresh. Reopen this page to see the updated balance.')
      } else {
        setCustomerPayments(data || [])
        setRepaymentAmount('')
        setRepaymentNote('')
        setCreditError('')
      }
    } catch (error) {
      console.error('Repayment recording failed:', error)
      setCreditError(error.message || 'Could not record this repayment.')
    } finally {
      setRepaymentSaving(false)
    }
  }

  return (
    <div className="customers-screen">
      <div className="page-heading">
        <div>
          <span className="eyebrow">CUSTOMER MANAGEMENT</span>
          <h2>Customers</h2>
          <p>Build relationships and keep your customer records organised.</p>
        </div>

        <button className="primary-button" onClick={openNewCustomer}>
          <Plus size={18} /> Add customer
        </button>
      </div>

      <section className="inventory-stats">
        <article className="inventory-stat glass-panel">
          <div className="stat-top">
            <span>Total customers</span>
            <Users size={20} />
          </div>
          <h3>{customers.length}</h3>
          <p>Customers in your records</p>
        </article>

        <article className="inventory-stat glass-panel">
          <div className="stat-top">
            <span>Total outstanding credit</span>
            <Wallet size={20} />
          </div>
          <h3>KSh {totalOutstanding.toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}</h3>
          <p>Money customers still owe</p>
        </article>

        <article className="inventory-stat glass-panel">
          <div className="stat-top">
            <span>Customers with debt</span>
            <AlertCircle size={20} />
          </div>
          <h3>{customersWithDebt}</h3>
          <p>Customers with unpaid balances</p>
        </article>
      </section>

      <section className="customers-panel glass-panel">
        <div className="inventory-toolbar">
          <div>
            <h3>Customer directory</h3>
            <p>View and manage your customer information.</p>
          </div>

          <label className="inventory-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search customers..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </label>
        </div>

        {error && !showForm && (
          <p className="customer-error">{error}</p>
        )}

        {loading ? (
          <div className="customers-empty">Loading customers...</div>
        ) : (
          <div className="customers-table-wrap">
            <table className="customers-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone number</th>
                  <th>Email address</th>
                  <th>Outstanding balance</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map(customer => (
                  <tr key={customer.id}>
                    <td>
                      <div className="customer-name-cell">
                        <span className="customer-avatar">
                          <UserRound size={17} />
                        </span>
                        <strong>{customer.name}</strong>
                      </div>
                    </td>
                    <td>{customer.phone || '—'}</td>
                    <td>{customer.email || '—'}</td>
                    <td>
                      <strong className={customerBalances[customer.id] > 0
                        ? 'customer-balance owing'
                        : 'customer-balance'}>
                        KSh {Number(customerBalances[customer.id] || 0).toLocaleString('en-KE', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </strong>
                    </td>
                    <td>
                      <div className="inventory-actions">
                        <button
                          onClick={() => {
                            setViewingCustomer(customer)
                            setCreditError('')
                            setRepaymentAmount('')
                            setRepaymentNote('')
                          }}
                          aria-label={`View credit statement for ${customer.name}`}
                          title="Credit statement"
                        >
                          <Receipt size={16} />
                        </button>
                        <button
                          onClick={() => openEditCustomer(customer)}
                          aria-label={`Edit ${customer.name}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => deleteCustomer(customer.id)}
                          aria-label={`Delete ${customer.name}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan="5" className="customers-empty">
                      {search
                        ? 'No customers match your search.'
                        : 'No customers yet. Add your first customer to get started.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showForm && (
        <div className="inventory-modal-backdrop">
          <section className="inventory-modal glass-panel">
            <div className="inventory-modal-header">
              <div>
                <span className="eyebrow">
                  {editingId ? 'UPDATE CUSTOMER' : 'NEW CUSTOMER'}
                </span>
                <h3>{editingId ? 'Edit customer' : 'Add a customer'}</h3>
              </div>

              <button
                className="icon-button"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={saveCustomer}>
              <label>
                Customer name
                <input
                  required
                  maxLength="100"
                  value={form.name}
                  onChange={event =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder="e.g. Grace Wanjiku"
                />
              </label>

              <label>
                Phone number
                <input
                  type="tel"
                  maxLength="30"
                  value={form.phone}
                  onChange={event =>
                    setForm({ ...form, phone: event.target.value })
                  }
                  placeholder="e.g. 0712 345 678"
                />
              </label>

              <label>
                Email address
                <input
                  type="email"
                  maxLength="150"
                  value={form.email}
                  onChange={event =>
                    setForm({ ...form, email: event.target.value })
                  }
                  placeholder="e.g. customer@example.com"
                />
              </label>

              {error && <p className="customer-error">{error}</p>}

              <div className="inventory-form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Save changes'
                      : 'Add customer'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {viewingCustomer && (
        <div className="inventory-modal-backdrop">
          <section className="inventory-modal glass-panel credit-modal">
            <div className="inventory-modal-header">
              <div>
                <span className="eyebrow">CUSTOMER CREDIT</span>
                <h3>{viewingCustomer.name}</h3>
                <p>{viewingCustomer.phone || 'No phone number recorded'}</p>
              </div>

              <button
                className="icon-button"
                onClick={() => setViewingCustomer(null)}
                aria-label="Close credit statement"
              >
                <X size={19} />
              </button>
            </div>

            <div className="credit-balance-summary">
              <span>Outstanding balance</span>
              <strong>
                KSh {Number(customerBalances[viewingCustomer.id] || 0).toLocaleString('en-KE', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </strong>
            </div>

            <div className="credit-history-section">
              <h4>Credit sales</h4>
              {creditSales.filter(sale => sale.customer_id === viewingCustomer.id).length === 0 ? (
                <p className="customers-empty">No credit sales recorded.</p>
              ) : (
                creditSales
                  .filter(sale => sale.customer_id === viewingCustomer.id)
                  .map((sale, index) => (
                    <div className="credit-history-row" key={`${sale.receipt_number}-${index}`}>
                      <div>
                        <strong>{sale.receipt_number}</strong>
                        <span>{new Date(sale.sold_at).toLocaleString('en-KE')}</span>
                      </div>
                      <strong>
                        KSh {Number(sale.total).toLocaleString('en-KE', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </strong>
                    </div>
                  ))
              )}
            </div>

            <div className="credit-history-section">
              <h4>Repayment history</h4>
              {customerPayments.filter(payment => payment.customer_id === viewingCustomer.id).length === 0 ? (
                <p className="customers-empty">No repayments recorded yet.</p>
              ) : (
                customerPayments
                  .filter(payment => payment.customer_id === viewingCustomer.id)
                  .map(payment => (
                    <div className="credit-history-row" key={payment.id}>
                      <div>
                        <strong>{payment.payment_method} repayment</strong>
                        <span>
                          {new Date(payment.received_at).toLocaleString('en-KE')}
                          {payment.note ? ` · ${payment.note}` : ''}
                        </span>
                      </div>
                      <strong className="credit-payment-amount">
                        − KSh {Number(payment.amount).toLocaleString('en-KE', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </strong>
                    </div>
                  ))
              )}
            </div>

            {(customerBalances[viewingCustomer.id] || 0) > 0 && (
              <form onSubmit={recordRepayment} className="credit-repayment-form">
                <h4>Record a repayment</h4>

                <label>
                  Amount received (KSh)
                  <input
                    type="number"
                    min="0.01"
                    max={customerBalances[viewingCustomer.id]}
                    step="0.01"
                    required
                    value={repaymentAmount}
                    onChange={event => setRepaymentAmount(event.target.value)}
                    placeholder="Enter amount received"
                  />
                </label>

                <label>
                  Payment method
                  <select
                    value={repaymentMethod}
                    onChange={event => setRepaymentMethod(event.target.value)}
                  >
                    <option value="Cash">Cash</option>
                    <option value="M-Pesa">M-Pesa</option>
                    <option value="Card">Card</option>
                    <option value="Other">Other</option>
                  </select>
                </label>

                <label>
                  Note (optional)
                  <input
                    type="text"
                    maxLength="200"
                    value={repaymentNote}
                    onChange={event => setRepaymentNote(event.target.value)}
                    placeholder="e.g. M-Pesa transaction reference"
                  />
                </label>

                {creditError && (
                  <p className="customer-error">{creditError}</p>
                )}

                <div className="inventory-modal-actions">
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={repaymentSaving}
                  >
                    {repaymentSaving ? 'Recording...' : 'Record repayment'}
                  </button>
                </div>
              </form>
            )}

            {(customerBalances[viewingCustomer.id] || 0) === 0 && (
              <p className="credit-settled-message">
                This customer has no outstanding credit.
              </p>
            )}

            {creditError && (customerBalances[viewingCustomer.id] || 0) === 0 && (
              <p className="customer-error">{creditError}</p>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

export default CustomersScreen
