import { useState, type CSSProperties, type KeyboardEvent } from "react";

type MaterialId = "metal" | "clearcoat" | "cloth" | "subsurface";

type Material = {
  id: MaterialId;
  label: string;
  latin: string;
  description: string;
  light: string;
  base: string;
  deep: string;
  params: Array<[string, string]>;
  code: string;
};

const materials: Material[] = [
  {
    id: "metal",
    label: "金属",
    latin: "METAL",
    description:
      "金属没有漫反射。它的颜色来自反射，粗糙度决定高光是锋利还是被拉长。铜、钢、铝，只在 F0 与粗糙度上分岔。",
    light: "#f7d2a4",
    base: "#b36f3b",
    deep: "#2b1710",
    params: [
      ["baseColor", "#B36F3B"],
      ["metallic", "1.0"],
      ["roughness", "0.28"],
      ["reflectance", "—"],
    ],
    code: `material {
  name : copper,
  shadingModel : lit,
  parameters : [
    { type : float3, name : baseColor },
    { type : float, name : roughness }
  ]
}

fragment {
  void material(inout MaterialInputs material) {
    prepareMaterial(material);
    material.baseColor.rgb = materialParams.baseColor;
    material.metallic = 1.0;
    material.roughness = materialParams.roughness;
  }
}`,
  },
  {
    id: "clearcoat",
    label: "清漆",
    latin: "CLEAR COAT",
    description:
      "在基础材质上再叠一层薄而光滑的透明涂层。车漆、钢琴烤漆、上釉陶瓷，都是同一件事：让高光从另一层表面离开。",
    light: "#fff8e8",
    base: "#ded4bf",
    deep: "#4a3d31",
    params: [
      ["baseColor", "#DED4BF"],
      ["metallic", "0.0"],
      ["roughness", "0.35"],
      ["clearCoat", "1.0"],
    ],
    code: `material {
  name : glazed_ceramic,
  shadingModel : lit,
  parameters : [
    { type : float3, name : baseColor },
    { type : float, name : clearCoatRoughness }
  ]
}

fragment {
  void material(inout MaterialInputs material) {
    prepareMaterial(material);
    material.baseColor.rgb = materialParams.baseColor;
    material.clearCoat = 1.0;
    material.clearCoatRoughness = materialParams.clearCoatRoughness;
  }
}`,
  },
  {
    id: "cloth",
    label: "布料",
    latin: "CLOTH",
    description:
      "布料的高光不该像塑料。sheen 把光散在纤维表面，边缘泛起一层很轻的绒光，让粗糙度不再只是一个数字。",
    light: "#d88a6b",
    base: "#8e402c",
    deep: "#2a120e",
    params: [
      ["baseColor", "#8E402C"],
      ["roughness", "0.88"],
      ["sheenColor", "#C97A5E"],
      ["sheenRoughness", "0.62"],
    ],
    code: `material {
  name : raw_linen,
  shadingModel : cloth,
  parameters : [
    { type : float3, name : baseColor },
    { type : float3, name : sheenColor }
  ]
}

fragment {
  void material(inout MaterialInputs material) {
    prepareMaterial(material);
    material.baseColor.rgb = materialParams.baseColor;
    material.sheenColor = materialParams.sheenColor;
    material.roughness = 0.88;
  }
}`,
  },
  {
    id: "subsurface",
    label: "次表面",
    latin: "SUBSURFACE",
    description:
      "光没有停在表面。它进入皮肤、蜡、玉石，在里面走一段路，再从另一个方向出来。次表面散射把这段路径折成一个柔和的边缘。",
    light: "#ffe0c2",
    base: "#d49570",
    deep: "#5b2a1d",
    params: [
      ["baseColor", "#D49570"],
      ["roughness", "0.52"],
      ["subsurfacePower", "12.0"],
      ["thickness", "0.35"],
    ],
    code: `material {
  name : translucent_skin,
  shadingModel : subsurface,
  parameters : [
    { type : float3, name : baseColor },
    { type : float, name : subsurfacePower }
  ]
}

fragment {
  void material(inout MaterialInputs material) {
    prepareMaterial(material);
    material.baseColor.rgb = materialParams.baseColor;
    material.subsurfacePower = materialParams.subsurfacePower;
    material.roughness = 0.52;
  }
}`,
  },
];

const extensions = [
  "clear coat",
  "anisotropy",
  "iridescence",
  "transmission",
  "retroreflection",
  "sheen",
  "subsurface",
];

export function MaterialLab() {
  const [active, setActive] = useState<MaterialId>("metal");
  const activeMaterial = materials.find((material) => material.id === active) ?? materials[0];
  const style = {
    "--mat-light": activeMaterial.light,
    "--mat": activeMaterial.base,
    "--mat-deep": activeMaterial.deep,
  } as CSSProperties;

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = materials.findIndex((material) => material.id === active);
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = materials[(index + direction + materials.length) % materials.length];
    setActive(next.id);
    document.getElementById(`material-tab-${next.id}`)?.focus();
  };

  return (
    <div className="material-lab">
      <div className="material-lab__tabs" role="tablist" aria-label="材质模型">
        {materials.map((material, index) => (
          <button
            key={material.id}
            id={`material-tab-${material.id}`}
            type="button"
            role="tab"
            aria-selected={active === material.id}
            aria-controls="material-panel"
            tabIndex={active === material.id ? 0 : -1}
            className={active === material.id ? "is-active" : ""}
            onClick={() => setActive(material.id)}
            onKeyDown={onTabKeyDown}
          >
            <span className="material-lab__tab-index">0{index + 1}</span>
            <span>{material.label}</span>
          </button>
        ))}
      </div>

      <div
        id="material-panel"
        className="material-lab__panel"
        role="tabpanel"
        aria-labelledby={`material-tab-${activeMaterial.id}`}
      >
        <div className="material-lab__visual" data-material={activeMaterial.id} style={style}>
          <div className="material-lab__halo" aria-hidden="true" />
          <div className="material-sphere" aria-hidden="true">
            <span className="material-sphere__hotspot" />
          </div>
          <div className="material-lab__readout">
            <span className="mono-label">MATERIAL / {activeMaterial.latin}</span>
            <span className="material-lab__readout-name">{activeMaterial.label}</span>
          </div>
        </div>

        <div className="material-lab__content">
          <p className="material-lab__description">{activeMaterial.description}</p>

          <dl className="material-lab__params">
            {activeMaterial.params.map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <div className="material-lab__code">
            <div className="material-lab__code-head">
              <span className="mono-label">.MAT / {activeMaterial.latin}</span>
              <span className="mono-label">FILAMENT MATERIAL</span>
            </div>
            <pre tabIndex={0} aria-label={`${activeMaterial.label}材质定义代码`}>
              <code>{activeMaterial.code}</code>
            </pre>
          </div>
        </div>
      </div>

      <div className="material-lab__extensions">
        <span className="mono-label">EXTENSIONS / 07</span>
        <div>
          {extensions.map((extension) => (
            <span key={extension} className="tag">
              {extension}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
