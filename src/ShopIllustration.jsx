function ShopIllustration() {
  return (
    <div className="shop-illustration">
      <div className="shop-scene-heading">
        <span className="scene-logo">B</span>
        <div>
          <strong>BiasharaSmart</strong>
          <small>GROW • MANAGE • SUCCEED</small>
        </div>
      </div>

      <svg viewBox="0 0 760 620" role="img"
        aria-label="Illustration of a shopkeeper serving a customer in a grocery store">

        <defs>
          <linearGradient id="shopBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#172c70"/>
            <stop offset="100%" stopColor="#07152f"/>
          </linearGradient>
          <linearGradient id="apron" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#168bff"/>
            <stop offset="100%" stopColor="#2639bd"/>
          </linearGradient>
          <linearGradient id="counter" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#e8a76b"/>
            <stop offset="100%" stopColor="#8b4b35"/>
          </linearGradient>
        </defs>

        <rect width="760" height="620" rx="28" fill="url(#shopBg)"/>

        {/* Grocery shelves */}
        <g>
          <rect x="35" y="75" width="690" height="245" rx="12"
            fill="#273d75" stroke="#7895d5" strokeWidth="5"/>
          {[0,1,2].map(row => (
            <g key={row}>
              <rect x="40" y={145 + row * 75} width="680" height="7" fill="#d5b48b"/>
              {Array.from({length:12}, (_,i) => (
                <rect key={i}
                  x={55+i*55} y={87+row*75}
                  width="35" height="53" rx="5"
                  fill={['#f59e0b','#ef476f','#22c55e','#38bdf8','#f97316'][i%5]}/>
              ))}
            </g>
          ))}
        </g>

        {/* Decorative shop lighting */}
        <circle cx="100" cy="80" r="85" fill="#3b82f6" opacity=".15"/>
        <circle cx="650" cy="130" r="100" fill="#a855f7" opacity=".14"/>

        {/* Customer */}
        <g>
          <path d="M55 620 L55 385 Q70 330 165 325 Q250 330 275 405 L300 620Z"
            fill="#263d68"/>
          <path d="M104 385 Q160 350 220 390 L250 620 L75 620Z"
            fill="#304f82"/>
          <ellipse cx="163" cy="235" rx="65" ry="83" fill="#713d2c"/>
          <path d="M101 226 Q95 142 165 140 Q237 145 229 232 Q207 182 163 183 Q126 186 101 226"
            fill="#171b2b"/>
          <path d="M125 264 Q162 292 198 264" fill="none"
            stroke="#4a211e" strokeWidth="5" strokeLinecap="round"/>
          <path d="M205 330 Q250 340 330 395" fill="none"
            stroke="#713d2c" strokeWidth="25" strokeLinecap="round"/>
        </g>

        {/* Shopkeeper */}
        <g>
          <path d="M365 620 L375 365 Q415 315 500 325 Q585 330 600 405 L630 620Z"
            fill="url(#apron)"/>
          <path d="M415 350 L480 395 L545 350 L565 620 L395 620Z"
            fill="#102d73" opacity=".6"/>
          <ellipse cx="478" cy="226" rx="68" ry="85" fill="#854b35"/>
          <path d="M411 230 Q395 135 480 130 Q570 140 545 250
            Q530 188 480 175 Q435 180 411 230" fill="#151b32"/>
          <path d="M415 150 Q420 95 480 105 Q550 100 560 160"
            fill="none" stroke="#171b2c" strokeWidth="19"/>
          <path d="M450 260 Q480 283 512 255" fill="none"
            stroke="#51271e" strokeWidth="6" strokeLinecap="round"/>
          <path d="M447 219 Q457 213 466 220 M493 220 Q505 212 515 220"
            fill="none" stroke="#291c20" strokeWidth="5" strokeLinecap="round"/>
          <circle cx="457" cy="232" r="4" fill="#fff"/>
          <circle cx="505" cy="232" r="4" fill="#fff"/>
          <path d="M410 350 L450 420 L480 390 L520 420 L552 350"
            fill="none" stroke="#f8fafc" strokeWidth="7"/>
          <text x="480" y="485" fill="white" fontSize="19"
            fontWeight="bold" textAnchor="middle">BiasharaSmart</text>

          {/* Arm handing over shopping bag */}
          <path d="M405 390 Q350 420 305 455 Q270 475 250 450"
            fill="none" stroke="#854b35" strokeWidth="27" strokeLinecap="round"/>
          <path d="M250 450 L205 485" stroke="#854b35"
            strokeWidth="20" strokeLinecap="round"/>
        </g>

        {/* Shopping bag */}
        <path d="M205 450 L300 450 L315 570 L190 570Z"
          fill="#f8fafc"/>
        <path d="M225 450 Q220 410 250 410 Q280 410 275 450"
          fill="none" stroke="#f8fafc" strokeWidth="8"/>
        <text x="252" y="510" textAnchor="middle"
          fill="#2446a8" fontSize="14" fontWeight="bold">BIA</text>
        <text x="252" y="530" textAnchor="middle"
          fill="#2446a8" fontSize="13" fontWeight="bold">SMART</text>

        {/* Checkout counter */}
        <path d="M330 500 L710 500 L740 620 L300 620Z" fill="url(#counter)"/>
        <path d="M440 490 L540 490 L565 515 L425 515Z" fill="#182b48"/>
        <rect x="455" y="430" width="75" height="60" rx="8" fill="#17243c"/>
        <rect x="465" y="438" width="55" height="34" rx="4" fill="#6bd8ff"/>
        <path d="M480 480 L510 480" stroke="#fff" strokeWidth="3"/>

        {/* Payment terminal */}
        <rect x="575" y="465" width="65" height="85" rx="10" fill="#17243c"/>
        <rect x="583" y="475" width="49" height="29" rx="4" fill="#4ade80"/>
        <text x="607" y="494" fontSize="9" textAnchor="middle"
          fill="#064e3b" fontWeight="bold">M-PESA</text>
        <g fill="#dbeafe">
          {[0,1,2].map(row => [0,1,2].map(col => (
            <circle key={`${row}-${col}`}
              cx={592+col*12} cy={520+row*10} r="3"/>
          )))}
        </g>
      </svg>

      <div className="shop-scene-caption">
        <span>✦</span>
        Smart Business. A Better Tomorrow.
      </div>
    </div>
  )
}

export default ShopIllustration
