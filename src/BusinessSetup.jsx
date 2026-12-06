import { useState } from 'react'
import { supabase } from './lib/supabase'
import { Store, Building2, Globe, ArrowRight } from 'lucide-react'

const countries = {
  KE: { name: 'Kenya', currency: 'KES', timezone: 'Africa/Nairobi' },
  UG: { name: 'Uganda', currency: 'UGX', timezone: 'Africa/Kampala' },
  TZ: { name: 'Tanzania', currency: 'TZS', timezone: 'Africa/Dar_es_Salaam' },
  RW: { name: 'Rwanda', currency: 'RWF', timezone: 'Africa/Kigali' },
  NG: { name: 'Nigeria', currency: 'NGN', timezone: 'Africa/Lagos' },
  GH: { name: 'Ghana', currency: 'GHS', timezone: 'Africa/Accra' },
  ZA: { name: 'South Africa', currency: 'ZAR', timezone: 'Africa/Johannesburg' },
  GB: { name: 'United Kingdom', currency: 'GBP', timezone: 'Europe/London' },
  US: { name: 'United States', currency: 'USD', timezone: 'America/New_York' },
}

const businessTypes = [
  'Retail shop',
  'Supermarket',
  'Clothing and fashion',
  'Salon and beauty',
  'Restaurant and food',
  'Electronics',
  'Hardware and construction',
  'Wholesale',
  'Other',
]

function BusinessSetup({ session, onBusinessCreated }) {
  const [name, setName] = useState('')
  const [type, setType] = useState('Retail shop')
  const [country, setCountry] = useState('KE')
  const [currency, setCurrency] = useState('KES')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [createdBusiness, setCreatedBusiness] = useState(null)

  function handleCountryChange(code) {
    setCountry(code)
    setCurrency(countries[code].currency)
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()
    if (error) setError(error.message)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      let business = createdBusiness

      if (!business) {
        const { data, error: businessError } = await supabase
          .from('businesses')
          .insert({
            name: name.trim(),
            business_type: type,
            owner_id: session.user.id,
            currency_code: currency,
            country_code: country,
            timezone: countries[country].timezone,
          })
          .select()
          .single()

        if (businessError) throw businessError

        business = data
        setCreatedBusiness(data)
      }

      const { error: memberError } = await supabase
        .from('business_members')
        .insert({
          business_id: business.id,
          user_id: session.user.id,
          role: 'owner',
        })

      if (memberError) throw memberError

      onBusinessCreated(business)
    } catch (err) {
      setError(err.message || 'Unable to create your business. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="business-setup-screen">
      <section className="business-setup-card glass-panel">
        <div className="business-setup-icon">
          <Store size={30} />
        </div>

        <span className="business-setup-label">WELCOME TO BIASHARASMART</span>
        <h1>Let's set up your business.</h1>
        <p className="business-setup-description">
          Tell us a little about your business. We'll prepare your workspace
          so you can manage everything in one place.
        </p>

        <form onSubmit={handleSubmit} className="business-setup-form">
          <label htmlFor="business-name">Business name</label>
          <div className="business-setup-input">
            <Building2 size={18} />
            <input
              id="business-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kikombe Stores"
              required
              disabled={loading || !!createdBusiness}
            />
          </div>

          <label htmlFor="business-type">What kind of business do you run?</label>
          <select
            id="business-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            disabled={loading}
          >
            {businessTypes.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>

          <label htmlFor="business-country">Country</label>
          <div className="business-setup-input">
            <Globe size={18} />
            <select
              id="business-country"
              value={country}
              onChange={(e) => handleCountryChange(e.target.value)}
              disabled={loading}
            >
              {Object.entries(countries).map(([code, item]) => (
                <option key={code} value={code}>{item.name}</option>
              ))}
            </select>
          </div>

          <label htmlFor="business-currency">Business currency</label>
          <select
            id="business-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            disabled={loading}
          >
            {['KES', 'UGX', 'TZS', 'RWF', 'NGN', 'GHS', 'ZAR', 'GBP', 'USD'].map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>

          {error && <p className="business-setup-error">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? 'Setting up your business...' : 'Create my business'}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <p className="business-setup-footer">
          Your business data will be kept separate from other businesses.
        </p>

        <button
          type="button"
          className="business-setup-signout"
          onClick={handleSignOut}
        >
          Sign out of your account
        </button>
      </section>
    </main>
  )
}

export default BusinessSetup
