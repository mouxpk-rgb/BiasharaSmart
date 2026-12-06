import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, Pencil, Trash2, X, Users, UserRound } from 'lucide-react'
import { supabase } from './lib/supabase'

function CustomersScreen({ businessId }) {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')

  const emptyForm = { name: '', phone: '', email: '' }
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    async function loadCustomers() {
      if (!businessId) return

      setLoading(true)
      setError('')

      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('business_id', businessId)
        .order('name')

      if (error) {
        console.error('Customer loading failed:', error)
        setError('Could not load customers. Please try again.')
      } else {
        setCustomers(data || [])
      }

      setLoading(false)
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
                      <div className="inventory-actions">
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
                    <td colSpan="4" className="customers-empty">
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
    </div>
  )
}

export default CustomersScreen
