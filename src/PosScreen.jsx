
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import {
  Plus,
  Minus,
  Trash2,
  Search,
  ShoppingCart,
  CreditCard,
} from 'lucide-react'

const money = (amount) =>
  new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(amount)

 
function PosScreen({ products, setProducts, sales, setSales, businessId }) {
  const [cart, setCart] = useState([])
  const [search, setSearch] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [customers, setCustomers] = useState([])
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [saving, setSaving] = useState(false)
  const [saleError, setSaleError] = useState('')
  const [showReceipt, setShowReceipt] = useState(false)
  const lastSale = showReceipt ? sales[sales.length - 1] ?? null : null

  useEffect(() => {
    const loadCustomers = async () => {
      if (!businessId) return

      const { data, error } = await supabase
        .from('customers')
        .select('id, name, phone')
        .eq('business_id', businessId)
        .order('name')

      if (error) {
        console.error('Customers loading failed:', error.message)
        return
      }

      setCustomers(data || [])
    }

    loadCustomers()
  }, [businessId])

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(search.toLowerCase())
  )

  const addToCart = (product) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id)

      if (existing) {
        if (existing.quantity >= product.stock) return current

        return current.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      }

      return [...current, { ...product, quantity: 1 }]
    })
  }

  const changeQuantity = (id, amount) => {
    setCart((current) =>
      current
        .map((item) =>
          item.id === id
            ? { ...item, quantity: item.quantity + amount }
            : item
        )
        .filter((item) => item.quantity > 0)
    )
  }

  const removeItem = (id) => {
    setCart((current) => current.filter((item) => item.id !== id))
  }

  const total = cart.reduce(
    (sum, item) => sum + item.sellingPrice * item.quantity,
    0
  )

  const recordSale = async () => {
    if (cart.length === 0 || saving) return

    if (!businessId) {
      setSaleError('Your business account could not be identified.')
      return
    }

    if (paymentMethod === 'Credit' && !selectedCustomerId) {
      setSaleError('Please select a customer for this credit sale.')
      return
    }

    const stockIsAvailable = cart.every((item) => {
      const product = products.find((entry) => entry.id === item.id)
      return product && item.quantity <= product.stock
    })

    if (!stockIsAvailable) {
      setSaleError('Not enough stock available. Please update the cart.')
      return
    }

    const cartSnapshot = [...cart]
    setSaving(true)
    setSaleError('')

    try {
      console.log('CHECKOUT ID DEBUG:', {
        businessId,
        selectedCustomerId,
        cartItems: cartSnapshot.map((item) => ({
          id: item.id,
          name: item.name,
          idType: typeof item.id,
        })),
      })

      const { data, error } = await supabase.rpc('record_business_sale', {
        p_business_id: businessId,
        p_payment_method: paymentMethod,
        p_customer_id: selectedCustomerId || null,
        p_items: cartSnapshot.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
        })),
      })

      if (error) throw error

      const { data: savedRow, error: fetchError } = await supabase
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
        .eq('id', data.sale_id)
        .single()

      let savedSale

      if (fetchError) {
        console.error('Receipt details loading failed:', fetchError.message)

        savedSale = {
          id: data.sale_id,
          receiptNumber: data.receipt_number,
          date: new Date().toISOString(),
          paymentMethod,
          customerName: customers.find(
            (customer) => customer.id === selectedCustomerId
          )?.name || null,
          total: Number(data.total),
          items: cartSnapshot.map((item) => ({
            id: item.id,
            name: item.name,
            price: item.sellingPrice,
            quantity: item.quantity,
            lineTotal: item.sellingPrice * item.quantity,
          })),
        }
      } else {
        savedSale = {
          id: savedRow.id,
          receiptNumber: savedRow.receipt_number,
          date: savedRow.sold_at,
          paymentMethod: savedRow.payment_method,
          customerName: customers.find(
            (customer) => customer.id === selectedCustomerId
          )?.name || null,
          total: Number(savedRow.total),
          items: (savedRow.sale_items || []).map((item) => ({
            id: item.product_id || item.id,
            name: item.product_name,
            price: Number(item.unit_price),
            quantity: Number(item.quantity),
            lineTotal: Number(item.line_total),
          })),
        }
      }

      setSales((current) => [...current, savedSale])
      setShowReceipt(true)
      setCart([])
      setSelectedCustomerId('')

      const { data: refreshedProducts, error: refreshError } = await supabase
        .from('products')
        .select('*')
        .eq('business_id', businessId)
        .eq('is_active', true)
        .order('name')

      if (refreshError) {
        console.error('Stock refresh failed:', refreshError.message)
      } else {
        setProducts(refreshedProducts.map((product) => ({
          id: product.id,
          name: product.name,
          category: product.category || 'Other',
          buyingPrice: Number(product.buying_price),
          sellingPrice: Number(product.selling_price),
          stock: Number(product.stock),
          lowStock: Number(product.low_stock),
        })))
      }
    } catch (error) {
      console.error('Sale recording failed:', error)
      setSaleError(error.message || 'The sale could not be recorded. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="pos-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">POINT OF SALE</span>
          <h2>New sale</h2>
          <p>Select products and add them to the customer's order.</p>
        </div>
      </div>

      {lastSale && (
        <section className="pos-receipt glass-panel">
          <div className="pos-receipt-header">
            <div>
              <span className="eyebrow">SALE COMPLETED</span>
              <h3>{lastSale.paymentMethod === 'Credit' ? 'Credit sale recorded successfully' : 'Sale recorded successfully'}</h3>
              <p>Receipt: {lastSale.receiptNumber}</p>
            </div>
            <strong className="pos-receipt-status">Completed</strong>
          </div>

          <div className="pos-receipt-details">
            <span>Date: {new Date(lastSale.date).toLocaleString('en-KE')}</span>
            <span>Payment: {lastSale.paymentMethod}</span>
            {lastSale.customerName && (
              <span>Customer: {lastSale.customerName}</span>
            )}
          </div>

          <div className="pos-receipt-items">
            {lastSale.items.map((item) => (
              <div className="pos-receipt-item" key={item.id}>
                <span>{item.name} × {item.quantity}</span>
                <strong>{money(item.lineTotal)}</strong>
              </div>
            ))}
          </div>

          <div className="pos-receipt-total">
            <span>
              {lastSale.paymentMethod === 'Credit'
                ? 'Outstanding credit'
                : 'Total received'}
            </span>
            <strong>{money(lastSale.total)}</strong>
          </div>

          <button
            className="primary-button"
            onClick={() => setShowReceipt(false)}
          >
            <Plus size={18} /> Start next sale
          </button>
        </section>
      )}

      <div className="pos-layout">
        <section className="pos-products glass-panel">
          <div className="pos-section-heading">
            <div>
              <h3>Products</h3>
              <p>Choose items to sell</p>
            </div>
            <span>{filteredProducts.length} items</span>
          </div>

          <div className="pos-search">
            <Search size={18} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search products..."
            />
          </div>

          <div className="pos-product-grid">
            {filteredProducts.map((product) => (
              <button
                className="pos-product"
                key={product.id}
                onClick={() => addToCart(product)}
                disabled={product.stock === 0}
              >
                <span className="pos-product-icon">
                  <ShoppingCart size={22} />
                </span>
                <strong>{product.name}</strong>
                <span>{product.category}</span>
                <b>{money(product.sellingPrice)}</b>
                <small>{product.stock} in stock</small>
              </button>
            ))}

            {filteredProducts.length === 0 && (
              <p className="pos-empty">No matching products found.</p>
            )}
          </div>
        </section>

        <section className="pos-cart glass-panel">
          <div className="pos-section-heading">
            <div>
              <h3>Current order</h3>
              <p>{cart.length} different products</p>
            </div>
            <ShoppingCart size={21} />
          </div>

          <div className="pos-cart-items">
            {cart.length === 0 ? (
              <div className="pos-empty-cart">
                <ShoppingCart size={34} />
                <strong>Your cart is empty</strong>
                <span>Select a product to get started.</span>
              </div>
            ) : (
              cart.map((item) => (
                <div className="pos-cart-item" key={item.id}>
                  <div className="pos-cart-info">
                    <strong>{item.name}</strong>
                    <span>{money(item.sellingPrice)} each</span>
                  </div>

                  <div className="pos-quantity">
                    <button onClick={() => changeQuantity(item.id, -1)} aria-label="Decrease quantity">
                      <Minus size={14} />
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      onClick={() => changeQuantity(item.id, 1)}
                      disabled={item.quantity >= item.stock}
                      aria-label="Increase quantity"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <strong className="pos-line-total">
                    {money(item.sellingPrice * item.quantity)}
                  </strong>

                  <button
                    className="pos-remove"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="pos-payment">
            <h3>Payment method</h3>

            <div className="pos-payment-options">
              {['Cash', 'M-Pesa', 'Card', 'Credit'].map((method) => (
                <button
                  key={method}
                  className={paymentMethod === method ? 'selected' : ''}
                  onClick={() => {
                    setPaymentMethod(method)
                    setSaleError('')
                  }}
                >
                  {method}
                </button>
              ))}
            </div>

            {paymentMethod === 'Credit' && (
              <div className="pos-customer-select">
                <label htmlFor="credit-customer">Select customer</label>
                <select
                  id="credit-customer"
                  value={selectedCustomerId}
                  onChange={(event) => {
                    setSelectedCustomerId(event.target.value)
                    setSaleError('')
                  }}
                >
                  <option value="">Choose a customer</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}{customer.phone ? ` — ${customer.phone}` : ''}
                    </option>
                  ))}
                </select>
                {customers.length === 0 && (
                  <small>No customers found. Add a customer first.</small>
                )}
              </div>
            )}

            {saleError && <p role="alert" style={{ color: '#dc2626' }}>{saleError}</p>}

            <div className="pos-total">
              <span>Total amount</span>
              <strong>{money(total)}</strong>
            </div>

            <button
              className="primary-button pos-checkout"
              disabled={cart.length === 0 || saving}
              onClick={recordSale}
            >
              <CreditCard size={18} /> {saving ? 'Recording sale...' : 'Record sale'}
            </button>
          </div>
        </section>
      </div>

      <section className="pos-history glass-panel">
        <div className="pos-section-heading">
          <div>
            <h3>Sales history</h3>
            <p>Review completed transactions</p>
          </div>
          <span>{sales.length} transactions</span>
        </div>

        {sales.length === 0 ? (
          <div className="pos-history-empty">
            <ShoppingCart size={28} />
            <strong>No sales recorded yet</strong>
            <span>Completed sales will appear here.</span>
          </div>
        ) : (
          <div className="pos-history-table-wrap">
            <table className="pos-history-table">
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Payment</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {[...sales].reverse().map((sale) => (
                  <tr key={sale.receiptNumber}>
                    <td>{sale.receiptNumber}</td>
                    <td>{new Date(sale.date).toLocaleString('en-KE')}</td>
                    <td>
                      {sale.items.reduce((sum, item) => sum + item.quantity, 0)}
                    </td>
                    <td>{sale.paymentMethod}</td>
                    <td><strong>{money(sale.total)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default PosScreen
