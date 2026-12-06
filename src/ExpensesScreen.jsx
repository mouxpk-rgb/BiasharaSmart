import { useEffect, useMemo, useState } from 'react'
import {
  Plus, Search, Pencil, Trash2, X, Wallet,
  CalendarDays, Receipt, TrendingDown,
} from 'lucide-react'
import { supabase } from './lib/supabase'

const categories = [
  'Rent',
  'Transport',
  'Electricity',
  'Water',
  'Salaries',
  'Stock-related costs',
  'Repairs and maintenance',
  'Marketing',
  'Other',
]

const today = () => {
  const date = new Date()
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10)
}

const formatMoney = amount =>
  `KSh ${Number(amount || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`

const formatDate = date =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

function ExpensesScreen({ businessId }) {
  const emptyForm = {
    description: '',
    category: 'Other',
    amount: '',
    expense_date: today(),
  }

  const [expenses, setExpenses] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')

  const loadExpenses = async () => {
    if (!businessId) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('business_id', businessId)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) throw error
      setExpenses(data || [])
    } catch (err) {
      console.error('Expense loading failed:', err)
      setError('Could not load expenses. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadExpenses()
  }, [businessId])

  const filteredExpenses = useMemo(() => {
    const term = search.trim().toLowerCase()

    return expenses.filter(expense => {
      const matchesSearch =
        !term ||
        expense.description.toLowerCase().includes(term) ||
        (expense.category || '').toLowerCase().includes(term)

      const matchesCategory =
        categoryFilter === 'All' ||
        expense.category === categoryFilter

      return matchesSearch && matchesCategory
    })
  }, [expenses, search, categoryFilter])

  const totalExpenses = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  )

  const thisMonthExpenses = expenses
    .filter(expense => expense.expense_date?.slice(0, 7) === today().slice(0, 7))
    .reduce((sum, expense) => sum + Number(expense.amount || 0), 0)

  const openNewExpense = () => {
    setForm({ ...emptyForm, expense_date: today() })
    setEditingId(null)
    setError('')
    setShowForm(true)
  }

  const openEditExpense = expense => {
    setForm({
      description: expense.description || '',
      category: expense.category || 'Other',
      amount: String(expense.amount || ''),
      expense_date: expense.expense_date || today(),
    })
    setEditingId(expense.id)
    setError('')
    setShowForm(true)
  }

  const saveExpense = async event => {
    event.preventDefault()

    const amount = Number(form.amount)

    if (!businessId || !form.description.trim()) {
      setError('Please enter an expense description.')
      return
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid amount greater than zero.')
      return
    }

    if (!form.expense_date) {
      setError('Please select the expense date.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const expenseData = {
        business_id: businessId,
        description: form.description.trim(),
        category: form.category,
        amount,
        expense_date: form.expense_date,
      }

      let savedExpense

      if (editingId) {
        const { data, error } = await supabase
          .from('expenses')
          .update(expenseData)
          .eq('id', editingId)
          .eq('business_id', businessId)
          .select()
          .single()

        if (error) throw error
        savedExpense = data

        setExpenses(current =>
          current.map(expense =>
            expense.id === editingId ? savedExpense : expense
          ).sort((a, b) =>
            b.expense_date.localeCompare(a.expense_date)
          )
        )
      } else {
        const { data, error } = await supabase
          .from('expenses')
          .insert(expenseData)
          .select()
          .single()

        if (error) throw error
        savedExpense = data
        setExpenses(current =>
          [savedExpense, ...current].sort((a, b) =>
            b.expense_date.localeCompare(a.expense_date)
          )
        )
      }

      setShowForm(false)
      setForm(emptyForm)
      setEditingId(null)
    } catch (err) {
      console.error('Expense saving failed:', err)
      setError(err.message || 'Could not save this expense.')
    } finally {
      setSaving(false)
    }
  }

  const deleteExpense = async id => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this expense?'
    )

    if (!confirmed) return

    try {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', id)
        .eq('business_id', businessId)

      if (error) throw error

      setExpenses(current =>
        current.filter(expense => expense.id !== id)
      )
    } catch (err) {
      console.error('Expense deletion failed:', err)
      setError(err.message || 'Could not delete this expense.')
    }
  }

  return (
    <div className="expenses-screen">
      <div className="page-heading">
        <div>
          <span className="eyebrow">BUSINESS FINANCES</span>
          <h2>Expenses</h2>
          <p>Track where your business money goes.</p>
        </div>

        <button className="primary-button" onClick={openNewExpense}>
          <Plus size={18} /> Record expense
        </button>
      </div>

      <section className="inventory-stats">
        <article className="inventory-stat glass-panel">
          <div className="stat-top">
            <span>Total expenses</span>
            <Wallet size={20} />
          </div>
          <h3>{formatMoney(totalExpenses)}</h3>
          <p>All recorded expenses</p>
        </article>

        <article className="inventory-stat glass-panel">
          <div className="stat-top">
            <span>This month</span>
            <CalendarDays size={20} />
          </div>
          <h3>{formatMoney(thisMonthExpenses)}</h3>
          <p>Expenses recorded this month</p>
        </article>

        <article className="inventory-stat glass-panel">
          <div className="stat-top">
            <span>Expense records</span>
            <Receipt size={20} />
          </div>
          <h3>{expenses.length}</h3>
          <p>Recorded business expenses</p>
        </article>
      </section>

      <section className="customers-panel glass-panel">
        <div className="inventory-toolbar">
          <div>
            <h3>Expense records</h3>
            <p>View and manage your business expenses.</p>
          </div>

          <label className="inventory-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search expenses..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </label>
        </div>

        <div className="expenses-filter">
          <label htmlFor="expense-category-filter">Category</label>
          <select
            id="expense-category-filter"
            value={categoryFilter}
            onChange={event => setCategoryFilter(event.target.value)}
          >
            <option value="All">All categories</option>
            {categories.map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>

        {error && !showForm && (
          <p className="customer-error">{error}</p>
        )}

        {loading ? (
          <div className="customers-empty">Loading expenses...</div>
        ) : (
          <div className="customers-table-wrap">
            <table className="customers-table expenses-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredExpenses.map(expense => (
                  <tr key={expense.id}>
                    <td>
                      <div className="customer-name-cell">
                        <span className="customer-avatar expense-avatar">
                          <TrendingDown size={17} />
                        </span>
                        <strong>{expense.description}</strong>
                      </div>
                    </td>
                    <td>
                      <span className="expense-category">
                        {expense.category || 'Other'}
                      </span>
                    </td>
                    <td>{formatDate(expense.expense_date)}</td>
                    <td>
                      <strong className="expense-amount">
                        {formatMoney(expense.amount)}
                      </strong>
                    </td>
                    <td>
                      <div className="inventory-actions">
                        <button
                          onClick={() => openEditExpense(expense)}
                          aria-label={`Edit ${expense.description}`}
                          title="Edit expense"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => deleteExpense(expense.id)}
                          aria-label={`Delete ${expense.description}`}
                          title="Delete expense"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredExpenses.length === 0 && (
                  <tr>
                    <td colSpan="5" className="customers-empty">
                      {search || categoryFilter !== 'All'
                        ? 'No expenses match your filters.'
                        : 'No expenses recorded yet. Add your first expense to get started.'}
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
                <h3>{editingId ? 'Edit expense' : 'Record expense'}</h3>
                <p>Enter the details of this business expense.</p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={saveExpense}>
              <div className="inventory-form-grid">
                <label className="form-field full-width">
                  <span>Description</span>
                  <input
                    type="text"
                    placeholder="e.g. Shop rent"
                    value={form.description}
                    onChange={event =>
                      setForm(current => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                    required
                  />
                </label>

                <label className="form-field">
                  <span>Category</span>
                  <select
                    value={form.category}
                    onChange={event =>
                      setForm(current => ({
                        ...current,
                        category: event.target.value,
                      }))
                    }
                  >
                    {categories.map(category => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  <span>Amount (KSh)</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="0.00"
                    value={form.amount}
                    onChange={event =>
                      setForm(current => ({
                        ...current,
                        amount: event.target.value,
                      }))
                    }
                    required
                  />
                </label>

                <label className="form-field full-width">
                  <span>Expense date</span>
                  <input
                    type="date"
                    value={form.expense_date}
                    onChange={event =>
                      setForm(current => ({
                        ...current,
                        expense_date: event.target.value,
                      }))
                    }
                    required
                  />
                </label>
              </div>

              {error && <p className="customer-error">{error}</p>}

              <div className="inventory-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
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
                      : 'Save expense'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

export default ExpensesScreen
