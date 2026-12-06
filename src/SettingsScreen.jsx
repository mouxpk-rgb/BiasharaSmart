import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { Building2, Globe, Save, Palette } from 'lucide-react'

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

const currencies = ['KES', 'UGX', 'TZS', 'RWF', 'NGN', 'GHS', 'ZAR', 'GBP', 'USD']

function SettingsScreen({ business, onBusinessUpdated, theme, setTheme }) {
  const [form, setForm] = useState({
    name: business?.name || '',
    business_type: business?.business_type || 'Retail shop',
    country_code: business?.country_code || 'KE',
    currency_code: business?.currency_code || 'KES',
    timezone: business?.timezone || 'Africa/Nairobi',
  })
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setForm({
      name: business?.name || '',
      business_type: business?.business_type || 'Retail shop',
      country_code: business?.country_code || 'KE',
      currency_code: business?.currency_code || 'KES',
      timezone: business?.timezone || 'Africa/Nairobi',
    })
  }, [business])

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setSuccess('')
    setError('')
  }

  function handleCountryChange(code) {
    const selectedCountry = countries[code]
    setForm((current) => ({
      ...current,
      country_code: code,
      currency_code: selectedCountry.currency,
      timezone: selectedCountry.timezone,
    }))
    setSuccess('')
    setError('')
  }

  async function handleSave(event) {
    event.preventDefault()
    setSaving(true)
    setSuccess('')
    setError('')

    try {
      const businessName = form.name.trim()

      if (!businessName) {
        throw new Error('Please enter your business name.')
      }

      const { data, error: updateError } = await supabase
        .from('businesses')
        .update({
          name: businessName,
          business_type: form.business_type,
          country_code: form.country_code,
          currency_code: form.currency_code,
          timezone: form.timezone.trim(),
        })
        .eq('id', business.id)
        .select()
        .single()

      if (updateError) throw updateError

      onBusinessUpdated(data)
      setSuccess('Your business settings have been saved successfully.')
    } catch (err) {
      setError(err.message || 'Unable to save your settings. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="workspace-placeholder settings-page">
      <div className="workspace-placeholder-heading">
        <div className="workspace-placeholder-icon">
          <Building2 size={24} />
        </div>
        <div>
          <span className="eyebrow">WORKSPACE</span>
          <h2>Business settings</h2>
          <p>Manage your business profile, regional preferences and appearance.</p>
        </div>
      </div>

      <form onSubmit={handleSave}>
        <div className="settings-details glass-panel">
          <div className="settings-section-heading">
            <Building2 size={20} />
            <div>
              <h3>Business profile</h3>
              <p>Keep your business information up to date.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label>
              Business name
              <input
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
                placeholder="Your business name"
                maxLength={100}
                required
              />
            </label>

            <label>
              Business type
              <select
                value={form.business_type}
                onChange={(event) => updateField('business_type', event.target.value)}
              >
                {businessTypes.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="settings-details glass-panel">
          <div className="settings-section-heading">
            <Globe size={20} />
            <div>
              <h3>Regional preferences</h3>
              <p>Choose the location, currency and time zone used by your business.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label>
              Country
              <select
                value={form.country_code}
                onChange={(event) => handleCountryChange(event.target.value)}
              >
                {Object.entries(countries).map(([code, country]) => (
                  <option key={code} value={code}>{country.name}</option>
                ))}
              </select>
            </label>

            <label>
              Currency
              <select
                value={form.currency_code}
                onChange={(event) => updateField('currency_code', event.target.value)}
              >
                {currencies.map((currency) => (
                  <option key={currency} value={currency}>{currency}</option>
                ))}
              </select>
            </label>

            <label className="settings-full-width">
              Time zone
              <input
                value={form.timezone}
                onChange={(event) => updateField('timezone', event.target.value)}
                placeholder="e.g. Africa/Nairobi"
                required
              />
            </label>
          </div>
        </div>

        {error && <p className="settings-feedback settings-feedback-error">{error}</p>}
        {success && <p className="settings-feedback settings-feedback-success">{success}</p>}

        <div className="settings-save-row">
          <span>Your changes are saved to your business account.</span>
          <button type="submit" className="primary-button" disabled={saving}>
            <Save size={17} />
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>

      <div className="settings-details glass-panel">
        <div className="settings-section-heading">
          <Palette size={20} />
          <div>
            <h3>Appearance</h3>
            <p>Choose how BiasharaSmart looks on this device.</p>
          </div>
        </div>

        <div className="theme-options">
          <button
            type="button"
            className={`theme-option ${theme === 'light' ? 'active' : ''}`}
            onClick={() => setTheme('light')}
            aria-pressed={theme === 'light'}
          >
            <span className="theme-preview light-preview">
              <span /><span /><span />
            </span>
            <strong>Light mode</strong>
            <small>Bright and clean</small>
          </button>

          <button
            type="button"
            className={`theme-option ${theme === 'dark' ? 'active' : ''}`}
            onClick={() => setTheme('dark')}
            aria-pressed={theme === 'dark'}
          >
            <span className="theme-preview dark-preview">
              <span /><span /><span />
            </span>
            <strong>Dark mode</strong>
            <small>Comfortable in low light</small>
          </button>
        </div>

        <p className="settings-helper">
          Your appearance preference is saved automatically on this device.
        </p>
      </div>
    </section>
  )
}

export default SettingsScreen
