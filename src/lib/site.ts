export const asset = (path: string) => new URL(path, document.baseURI).href;

export const links = {
  github: "https://github.com/google/filament",
  docs: "https://google.github.io/filament/",
  api: "https://google.github.io/filament/Filament.html",
  releases: "https://github.com/google/filament/releases",
  releaseNotes: "https://github.com/google/filament/blob/main/RELEASE_NOTES.md",
  materials: "https://google.github.io/filament/Materials.html",
  materialProperties: "https://google.github.io/filament/notes/material_properties.html",
  samples: "https://github.com/google/filament/tree/main/samples",
  license: "https://github.com/google/filament/blob/main/LICENSE",
  siteRepo: "https://github.com/bbylw/filament-cn",
};

export const sections = [
  { id: "camera", index: "01", label: "相机与色调", en: "CAMERA & HDR" },
  { id: "materials", index: "02", label: "材质矩阵", en: "MATERIAL MATRIX" },
  { id: "architecture", index: "03", label: "架构与后端", en: "ARCHITECTURE" },
  { id: "release", index: "04", label: "版本演进", en: "RELEASE 1.82" },
  { id: "start", index: "05", label: "快速集成", en: "QUICKSTART" },
] as const;

export type SectionId = (typeof sections)[number]["id"];
