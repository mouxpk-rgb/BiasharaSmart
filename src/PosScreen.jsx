
import { useState } from 'react'
import {
  Plus,
  Minus,
  Trash2,
  Search,
  ShoppingCart,
  CreditCard,
} from 'lucide-react'

const sampleProducts = [
  { id: 1, name: 'Sugar 1kg', category: 'Groceries', price: 180, stock: 35 },
  { id: 2, name: 'Cooking Oil 1L', category: 'Groceries', price: 320, stock: 22 },
  { id: 3, name: 'Maize Flour 2kg', category: 'Groceries', price: 165, stock: 40 },
  { id: 4, name: 'Milk 500ml', category: 'Dairy', price: 65, stock: 28 },
  { id: 5, name: 'Bread', category: 'Bakery', price: 70, stock: 18 },
  { id: 6, name: 'Tea Leaves 250g', category: 'Groceries', price: 145, stock: 15 },
  { id: 7, name: 'Soap', category: 'Household', price: 120, stock: 30 },
  { id: 8, name: 'Rice 1kg', category: 'Groceries', price: 210, stock: 25 },
]

const money = (amount) =>
  new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(amount)

 
function PosScreen() {
  const [products, setProducts] = useState(sampleProducts)
  const [cart, setCart] = useState([])
  const [sales, setSales] = useState([])
  const [lastSale, setLastSale] = useState(null)
  const [search, setSearch] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Cash')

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
    (sum, item) => sum + item.price * item.quantity,
    0
  )

  const recordSale = () => {
    if (cart.length === 0) return

    const stockIsAvailable = cart.every((item) => {
      const product = products.find((entry) => entry.id === item.id)
      return product && item.quantity <= product.stock
    })

    if (!stockIsAvailable) {
      alert('Not enough stock available. Please update the cart.')
      return
    }

    const sale = {
      receiptNumber: `BS-${Date.now()}`,
      date: new Date().toISOString(),
      items: cart.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        lineTotal: item.price * item.quantity,
      })),
      total,
      paymentMethod,
    }

    setProducts((current) =>
      current.map((product) => {
        const soldItem = cart.find((item) => item.id === product.id)

        return soldItem
          ? { ...product, stock: product.stock - soldItem.quantity }
          : product
      })
    )

    setSales((current) => [...current, sale])
    setLastSale(sale)
    setCart([])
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
              <h3>Payment received successfully</h3>
              <p>Receipt: {lastSale.receiptNumber}</p>
            </div>
            <strong className="pos-receipt-status">Completed</strong>
          </div>

          <div className="pos-receipt-details">
            <span>Date: {new Date(lastSale.date).toLocaleString('en-KE')}</span>
            <span>Payment: {lastSale.paymentMethod}</span>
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
            <span>Total paid</span>
            <strong>{money(lastSale.total)}</strong>
          </div>

          <button
            className="primary-button"
            onClick={() => setLastSale(null)}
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
                <b>{money(product.price)}</b>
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
                    <span>{money(item.price)} each</span>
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
                    {money(item.price * item.quantity)}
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
                  onClick={() => setPaymentMethod(method)}
                >
                  {method}
                </button>
              ))}
            </div>

            <div className="pos-total">
              <span>Total amount</span>
              <strong>{money(total)}</strong>
            </div>

            <button
              className="primary-button pos-checkout"
              disabled={cart.length === 0}
              onClick={recordSale}
            >
              <CreditCard size={18} /> Record sale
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
