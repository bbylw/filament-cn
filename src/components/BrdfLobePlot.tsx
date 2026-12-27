import type { MaterialParams } from "../lib/ggxSphere";

type Props = {
  params: MaterialParams;
};

/**
 * Real-time SVG polar scattering diagram plotting GGX microfacet lobe D(h),
 * clearcoat secondary sharp lobe, cloth sheen grazing ears, and subsurface wrap scatter.
 */
export function BrdfLobePlot({ params }: Props) {
  const cx = 150;
  const cy = 128;
  const radius = 92;

  // Incident light angle from surface normal (projected into 2D cross section)
  const thetaInRad = Math.max(-1.2, Math.min(1.2, (params.lightAzimuth / 180) * 1.45));
  const reflectAngle = -thetaInRad;
  const lx = cx + Math.sin(thetaInRad) * radius;
  const ly = cy - Math.cos(thetaInRad) * radius;

  const rough = Math.max(0.05, params.roughness);
  const alpha = rough * rough;
  const a2 = Math.max(0.0025, alpha * alpha);

  // Build GGX specular lobe path around reflection direction
  const buildGgxPath = (a2Val: number, scale: number, centerAngle: number): string => {
    const pts: string[] = [];
    const samples = 72;
    for (let i = 0; i <= samples; i++) {
      const a = -Math.PI / 2 + (i / samples) * Math.PI;
      const diff = (a - centerAngle) * 0.5;
      const cosH = Math.cos(diff);
      const denom = cosH * cosH * (a2Val - 1) + 1;
      const rawD = a2Val / (Math.PI * denom * denom + 1e-6);
      // Visually compress dynamic range so both mirror & rough lobes read clearly
      const normR = Math.pow(rawD / (rawD + 0.72), 0.72) * scale * radius;
      const px = cx + Math.sin(a) * normR;
      const py = cy - Math.cos(a) * normR;
      pts.push(`${i === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    return `M${cx} ${cy} ${pts.join(" ")} Z`;
  };

  // Diffuse Lambert + subsurface wrap scatter lobe below surface
  const diffScale = (1 - params.metallic * 0.92) * (0.48 + params.subsurface * 0.14);
  const diffusePath = (() => {
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = -Math.PI / 2 + (i / 40) * Math.PI;
      const r = Math.max(0, Math.cos(a)) * diffScale * radius;
      pts.push(
        `${i === 0 ? "M" : "L"}${(cx + Math.sin(a) * r).toFixed(1)} ${(cy - Math.cos(a) * r).toFixed(1)}`,
      );
    }
    return `M${cx} ${cy} ${pts.join(" ")} Z`;
  })();

  // Subsurface underside back-scatter glow arc
  const sssPath = (() => {
    if (params.subsurface < 0.04) return "";
    const pts: string[] = [];
    for (let i = 0; i <= 28; i++) {
      const a = Math.PI / 2 + (i / 28) * Math.PI;
      const r = Math.abs(Math.sin(a)) * params.subsurface * 30;
      pts.push(
        `${i === 0 ? "M" : "L"}${(cx + Math.sin(a) * r).toFixed(1)} ${(cy - Math.cos(a) * r).toFixed(1)}`,
      );
    }
    return `M${cx} ${cy} ${pts.join(" ")} Z`;
  })();

  // Sheen grazing ears
  const sheenPath = (() => {
    if (params.sheen < 0.04) return "";
    const ear = 0.3 + params.sheen * 0.56;
    const pts: string[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = -Math.PI / 2 + (i / 48) * Math.PI;
      const grazing = Math.pow(Math.abs(Math.sin(a)), 3.8);
      const r = grazing * ear * radius;
      pts.push(
        `${i === 0 ? "M" : "L"}${(cx + Math.sin(a) * r).toFixed(1)} ${(cy - Math.cos(a) * r).toFixed(1)}`,
      );
    }
    return `M${cx} ${cy} ${pts.join(" ")} Z`;
  })();

  const specPath = buildGgxPath(a2, 0.88 + params.metallic * 0.14, reflectAngle);
  const ccAlpha = Math.max(0.002, params.clearCoatRoughness * params.clearCoatRoughness);
  const coatPath =
    params.clearCoat > 0.04
      ? buildGgxPath(
          Math.max(0.001, ccAlpha * ccAlpha),
          1.02 * Math.min(1, params.clearCoat + 0.2),
          reflectAngle,
        )
      : "";

  const activeModel = params.sheen > 0.4 ? "cloth" : params.subsurface > 0.4 ? "subsurface" : "lit";

  return (
    <div className="brdf-plot">
      <div className="brdf-plot__head">
        <span>BRDF 极坐标波瓣</span>
        <span className="mono-dim">{activeModel.toUpperCase()}</span>
      </div>
      <svg
        viewBox="0 0 300 164"
        className="brdf-plot__svg"
        role="img"
        aria-label={`BRDF 散射波瓣图，当前粗糙度 ${params.roughness.toFixed(2)}，金属度 ${params.metallic.toFixed(2)}`}
      >
        {/* Hemisphere arcs */}
        <path
          d={`M${cx - radius} ${cy} A${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="rgba(244,238,228,0.14)"
        />
        <path
          d={`M${cx - radius * 0.55} ${cy} A${radius * 0.55} ${radius * 0.55} 0 0 1 ${cx + radius * 0.55} ${cy}`}
          fill="none"
          stroke="rgba(244,238,228,0.08)"
          strokeDasharray="3 4"
        />

        {/* Surface horizon */}
        <line x1="22" y1={cy} x2="278" y2={cy} stroke="rgba(244,238,228,0.28)" strokeWidth="1.2" />
        {/* Surface normal N */}
        <line
          x1={cx}
          y1={cy}
          x2={cx}
          y2={cy - radius - 8}
          stroke="rgba(244,238,228,0.26)"
          strokeDasharray="3 3"
        />
        <text x={cx + 6} y={cy - radius - 2} className="brdf-plot__label">
          N
        </text>

        {/* Subsurface underside scattering */}
        {sssPath && (
          <path
            d={sssPath}
            fill="rgba(255, 118, 52, 0.24)"
            stroke="rgba(255, 130, 62, 0.65)"
            strokeWidth="1"
          />
        )}

        {/* Diffuse hemisphere */}
        {diffScale > 0.05 && (
          <path
            d={diffusePath}
            fill="rgba(244,238,228,0.07)"
            stroke="rgba(244,238,228,0.34)"
            strokeWidth="1"
          />
        )}

        {/* Sheen grazing ears */}
        {sheenPath && (
          <path
            d={sheenPath}
            fill="rgba(255, 200, 145, 0.14)"
            stroke="rgba(255, 211, 148, 0.72)"
            strokeWidth="1.1"
          />
        )}

        {/* Main GGX specular lobe */}
        <path
          d={specPath}
          fill="rgba(var(--filament-rgb), 0.22)"
          stroke="var(--filament-color)"
          strokeWidth="1.7"
        />

        {/* Secondary Clear Coat sharp lobe */}
        {coatPath && (
          <path
            d={coatPath}
            fill="rgba(255, 250, 240, 0.14)"
            stroke="rgba(255, 246, 232, 0.88)"
            strokeWidth="1.2"
          />
        )}

        {/* Incoming light ray L */}
        <line
          x1={lx}
          y1={ly}
          x2={cx}
          y2={cy}
          stroke="var(--filament-color)"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
        <circle cx={lx} cy={ly} r="3.5" fill="var(--filament-color)" />
        <text
          x={lx + (lx < cx ? -14 : 8)}
          y={Math.max(18, ly - 4)}
          className="brdf-plot__label is-warm"
        >
          L
        </text>
      </svg>

      <div className="brdf-plot__metrics">
        <span>
          α <b>{(params.roughness * params.roughness).toFixed(2)}</b>
        </span>
        <span>
          F0 <b>{params.metallic > 0.5 ? "albedo" : "0.04"}</b>
        </span>
        <span>
          清漆 <b>{params.clearCoat.toFixed(2)}</b>
        </span>
      </div>
    </div>
  );
}
