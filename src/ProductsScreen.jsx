
import { useState } from 'react'
import {
  Plus,
  Search,
  Package,
  AlertTriangle,
  TrendingUp,
  Boxes,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'

const money = (amount) =>
  new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(amount)

function ProductsScreen({ products, setProducts }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({
    name: '',
    category: 'Groceries',
    buyingPrice: '',
    sellingPrice: '',
    stock: '',
    lowStock: '5',
  })

  const categories = ['All', ...new Set(products.map((product) => product.category))]
  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.name.toLowerCase().includes(search.toLowerCase())
    const matchesCategory = category === 'All' || product.category === category
    return matchesSearch && matchesCategory
  })

  const lowStockCount = products.filter((product) => product.stock <= product.lowStock).length
  const totalUnits = products.reduce((sum, product) => sum + product.stock, 0)
  const stockValue = products.reduce((sum, product) => sum + product.buyingPrice * product.stock, 0)

  const openNewProduct = () => {
    setEditingId(null)
    setForm({ name: '', category: 'Groceries', buyingPrice: '', sellingPrice: '', stock: '', lowStock: '5' })
    setShowForm(true)
  }

  const openEditProduct = (product) => {
    setEditingId(product.id)
    setForm({
      name: product.name,
      category: product.category,
      buyingPrice: String(product.buyingPrice),
      sellingPrice: String(product.sellingPrice),
      stock: String(product.stock),
      lowStock: String(product.lowStock),
    })
    setShowForm(true)
  }

  const saveProduct = (event) => {
    event.preventDefault()

    const newProduct = {
      id: editingId ?? Date.now(),
      name: form.name.trim(),
      category: form.category,
      buyingPrice: Number(form.buyingPrice),
      sellingPrice: Number(form.sellingPrice),
      stock: Number(form.stock),
      lowStock: Number(form.lowStock),
    }

    if (!newProduct.name || newProduct.buyingPrice < 0 || newProduct.sellingPrice < 0 || newProduct.stock < 0 || newProduct.lowStock < 0) {
      alert('Please enter valid product details.')
      return
    }

    if (editingId !== null) {
      setProducts((current) => current.map((product) => product.id === editingId ? newProduct : product))
    } else {
      setProducts((current) => [...current, newProduct])
    }

    setShowForm(false)
  }

  const deleteProduct = (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      setProducts((current) => current.filter((product) => product.id !== id))
    }
  }

  return (
    <div className="products-screen">
      <div className="page-heading">
        <div>
          <span className="eyebrow">INVENTORY MANAGEMENT</span>
          <h2>Products & Stock</h2>
          <p>Manage your products, prices and stock levels.</p>
        </div>
        <button className="primary-button" onClick={openNewProduct}>
          <Plus size={18} /> Add product
        </button>
      </div>

      <section className="inventory-stats">
        <article className="inventory-stat glass-panel">
          <div className="stat-top"><span>Total products</span><Package size={20} /></div>
          <h3>{products.length}</h3>
          <p>Products in your catalogue</p>
        </article>
        <article className="inventory-stat glass-panel">
          <div className="stat-top"><span>Total stock units</span><Boxes size={20} /></div>
          <h3>{totalUnits.toLocaleString()}</h3>
          <p>Units currently available</p>
        </article>
        <article className="inventory-stat glass-panel">
          <div className="stat-top"><span>Stock value</span><TrendingUp size={20} /></div>
          <h3>{money(stockValue)}</h3>
          <p>Based on buying prices</p>
        </article>
        <article className="inventory-stat glass-panel">
          <div className="stat-top"><span>Low stock items</span><AlertTriangle size={20} /></div>
          <h3>{lowStockCount}</h3>
          <p>Products needing attention</p>
        </article>
      </section>

      <section className="inventory-panel glass-panel">
        <div className="inventory-toolbar">
          <div>
            <h3>Product catalogue</h3>
            <p>View and manage your shop inventory.</p>
          </div>
          <label className="inventory-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search products..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>

        <div className="category-filters">
          {categories.map((item) => (
            <button
              key={item}
              className={`category-filter ${category === item ? 'active' : ''}`}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="inventory-table-wrap">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Buying price</th>
                <th>Selling price</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => {
                const isLow = product.stock <= product.lowStock
                return (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{product.category}</td>
                    <td>{money(product.buyingPrice)}</td>
                    <td>{money(product.sellingPrice)}</td>
                    <td><strong>{product.stock}</strong> units</td>
                    <td>
                      <span className={`stock-status ${isLow ? 'low' : 'healthy'}`}>
                        {isLow ? 'Low stock' : 'In stock'}
                      </span>
                    </td>
                    <td>
                      <div className="inventory-actions">
                        <button onClick={() => openEditProduct(product)} aria-label={`Edit ${product.name}`}><Pencil size={16} /></button>
                        <button onClick={() => deleteProduct(product.id)} aria-label={`Delete ${product.name}`}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {filteredProducts.length === 0 && (
                <tr><td colSpan="7" className="empty-inventory">No products found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div className="inventory-modal-backdrop">
          <section className="inventory-modal glass-panel">
            <div className="inventory-modal-header">
              <div>
                <span className="eyebrow">{editingId ? 'UPDATE ITEM' : 'NEW ITEM'}</span>
                <h3>{editingId ? 'Edit product' : 'Add a product'}</h3>
              </div>
              <button className="icon-button" onClick={() => setShowForm(false)} aria-label="Close form"><X size={19} /></button>
            </div>

            <form onSubmit={saveProduct}>
              <label>Product name
                <input required maxLength="80" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Wheat flour 2kg" />
              </label>
              <label>Category
                <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                  {['Groceries', 'Dairy', 'Bakery', 'Household', 'Beverages', 'Other'].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <div className="inventory-form-grid">
                <label>Buying price (KSh)
                  <input required type="number" min="0" step="0.01" value={form.buyingPrice} onChange={(event) => setForm({ ...form, buyingPrice: event.target.value })} />
                </label>
                <label>Selling price (KSh)
                  <input required type="number" min="0" step="0.01" value={form.sellingPrice} onChange={(event) => setForm({ ...form, sellingPrice: event.target.value })} />
                </label>
                <label>Current stock
                  <input required type="number" min="0" step="1" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} />
                </label>
                <label>Low stock alert at
                  <input required type="number" min="0" step="1" value={form.lowStock} onChange={(event) => setForm({ ...form, lowStock: event.target.value })} />
                </label>
              </div>
              <div className="inventory-modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="primary-button">{editingId ? 'Save changes' : 'Add product'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

export default ProductsScreen
