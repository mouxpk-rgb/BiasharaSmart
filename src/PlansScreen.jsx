import {
  Check,
  Sparkles,
  Zap,
  Crown,
  Building2,
  Info,
} from 'lucide-react'

const plans = [
  {
    name: 'Free',
    description: 'For small businesses getting started.',
    price: '0',
    period: 'forever',
    icon: Sparkles,
    features: [
      'Basic business dashboard',
      'Product and stock management',
      'Sales recording',
      'Customer management',
      'Basic sales reports',
    ],
    action: 'Included in preview',
    featured: false,
  },
  {
    name: 'Starter',
    description: 'For growing shops that need more control.',
    price: '399',
    period: 'per month',
    icon: Zap,
    features: [
      'Everything in Free',
      'Expense management',
      'Customer credit tracking',
      'Sales and expense reports',
      'Low-stock alerts',
    ],
    action: 'Coming soon',
    featured: false,
  },
  {
    name: 'Growth',
    description: 'For busy businesses ready to grow.',
    price: '799',
    period: 'per month',
    icon: Crown,
    features: [
      'Everything in Starter',
      'Advanced business insights',
      'Detailed profit reporting',
      'Priority support',
      'More team access',
    ],
    action: 'Coming soon',
    featured: true,
  },
  {
    name: 'Business Plus',
    description: 'For established and expanding businesses.',
    price: '1,499',
    period: 'per month',
    icon: Building2,
    features: [
      'Everything in Growth',
      'Multi-branch capabilities',
      'Advanced team management',
      'Enhanced reporting',
      'Dedicated support',
    ],
    action: 'Coming soon',
    featured: false,
  },
]

function PlansScreen() {
  return (
    <section className="plans-page">
      <div className="plans-heading">
        <div>
          <span className="eyebrow">BIASHARASMART SUBSCRIPTIONS</span>
          <h2>Simple plans for growing businesses</h2>
          <p>
            Start with the essentials and choose more tools as your business grows.
          </p>
        </div>
        <div className="plans-heading-icon">
          <Sparkles size={25} />
        </div>
      </div>

      <div className="plans-preview-notice">
        <Info size={19} />
        <p>
          <strong>Pricing preview:</strong> These are proposed monthly prices
          in Kenyan shillings. Subscription payments and plan activation are
          not available yet.
        </p>
      </div>

      <div className="plans-grid">
        {plans.map((plan) => {
          const Icon = plan.icon

          return (
            <article
              className={`plan-card glass-panel ${plan.featured ? 'plan-card-featured' : ''}`}
              key={plan.name}
            >
              {plan.featured && (
                <span className="plan-popular-label">POPULAR CHOICE</span>
              )}

              <div className="plan-card-top">
                <div className="plan-icon">
                  <Icon size={21} />
                </div>
                <h3>{plan.name}</h3>
                <p>{plan.description}</p>
              </div>

              <div className="plan-price">
                <span className="plan-currency">KSh</span>
                <strong>{plan.price}</strong>
                <span className="plan-period">{plan.period}</span>
              </div>

              <div className="plan-divider" />

              <h4>What's included</h4>
              <ul className="plan-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check size={16} />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className={`plan-action ${plan.featured ? 'plan-action-featured' : ''}`}
                disabled
              >
                {plan.action}
              </button>
            </article>
          )
        })}
      </div>

      <div className="plans-footer glass-panel">
        <div>
          <h3>Not sure which plan is right for you?</h3>
          <p>
            We'll help you find the right tools as your business grows.
            Plan selection and billing will be introduced in a future release.
          </p>
        </div>
        <Sparkles size={25} />
      </div>
    </section>
  )
}

export default PlansScreen
