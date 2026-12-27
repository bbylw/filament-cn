export const asset = (path: string) => new URL(path, document.baseURI).href;

export const links = {
  github: "https://github.com/google/filament",
  docs: "https://google.github.io/filament/",
  api: "https://google.github.io/filament/Filament.html",
  releases: "https://github.com/google/filament/releases",
  releaseNotes: "https://github.com/google/filament/blob/main/RELEASE_NOTES.md",
  materials: "https://google.github.io/filament/Materials.html",
  samples: "https://github.com/google/filament/tree/main/samples",
  license: "https://github.com/google/filament/blob/main/LICENSE",
  siteRepo: "https://github.com/bbylw/filament-cn",
};

export const sections = [
  { id: "engine", index: "01", label: "引擎" },
  { id: "rendering", index: "02", label: "渲染" },
  { id: "materials", index: "03", label: "材质" },
  { id: "platforms", index: "04", label: "平台" },
  { id: "release", index: "05", label: "版本" },
  { id: "start", index: "06", label: "入门" },
] as const;

export type SectionId = (typeof sections)[number]["id"];
