export function BrdfDiagram() {
  return (
    <svg className="brdf" viewBox="0 0 520 286" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient
          id="brdf-beam"
          x1="96"
          y1="52"
          x2="264"
          y2="196"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#b64b25" stopOpacity="0.12" />
          <stop offset="1" stopColor="#ff8a3d" stopOpacity="0.85" />
        </linearGradient>
        <radialGradient id="brdf-hit" cx="0.5" cy="0.5" r="0.5">
          <stop stopColor="#ffb173" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ff8a3d" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g opacity="0.65">
        <path d="M32 196H488" stroke="#211a13" strokeOpacity="0.48" />
        {Array.from({ length: 23 }, (_, index) => (
          <path
            key={index}
            d={`M${40 + index * 20} 196v${index % 4 === 0 ? 9 : 4}`}
            stroke="#211a13"
            strokeOpacity="0.3"
          />
        ))}
        <text x="32" y="226" className="brdf__label" fill="#71675a">
          SURFACE / 表面
        </text>
      </g>

      <path d="M260 196V50" stroke="#211a13" strokeOpacity="0.42" strokeDasharray="3 5" />
      <text x="267" y="60" className="brdf__label" fill="#71675a">
        N / 法线
      </text>

      <path
        d="M106 58c46 22 90 62 138 98l16 40"
        stroke="#b64b25"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <path d="M106 58 252 178" stroke="url(#brdf-beam)" strokeWidth="2" />
      <text x="94" y="44" className="brdf__label" fill="#b64b25">
        L / 入射光
      </text>

      <path d="M266 188 390 76" stroke="#b64b25" strokeWidth="1.5" strokeOpacity="0.8" />
      <path
        d="M270 184c34-44 70-70 112-66 28 3 38 24 14 48-26 25-84 37-126 18Z"
        stroke="#b64b25"
        strokeOpacity="0.5"
        fill="#b64b25"
        fillOpacity="0.055"
      />
      <text x="382" y="66" className="brdf__label" fill="#b64b25">
        SPECULAR / 高光
      </text>

      <path
        d="M260 196c-64-26-108-66-124-112"
        stroke="#211a13"
        strokeOpacity="0.2"
        strokeDasharray="2 6"
      />
      <path
        d="M260 196c-18-66-10-112 12-142"
        stroke="#211a13"
        strokeOpacity="0.18"
        strokeDasharray="2 6"
      />
      <path
        d="M260 196c32-60 66-94 106-110"
        stroke="#211a13"
        strokeOpacity="0.18"
        strokeDasharray="2 6"
      />
      <path
        d="M260 196c46-30 86-38 122-30"
        stroke="#211a13"
        strokeOpacity="0.18"
        strokeDasharray="2 6"
      />
      <text x="306" y="210" className="brdf__label" fill="#71675a">
        DIFFUSE / 漫反射
      </text>

      <circle cx="260" cy="196" r="38" fill="url(#brdf-hit)" opacity="0.6" />
      <circle cx="260" cy="196" r="3.4" fill="#ff8a3d" />
      <circle cx="260" cy="196" r="8" stroke="#b64b25" strokeOpacity="0.55" />

      <path d="M424 228h62" stroke="#211a13" strokeOpacity="0.28" />
      <text x="424" y="248" className="brdf__label" fill="#71675a">
        BRDF / f(L,V)
      </text>
    </svg>
  );
}
