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
  { id: "pipeline", index: "01", label: "成像管线", en: "IMAGE PIPELINE" },
  { id: "materials", index: "02", label: "材质光学", en: "MATERIAL OPTICS" },
  { id: "platforms", index: "03", label: "跨端后端", en: "BACKENDS" },
  { id: "release", index: "04", label: "版本演进", en: "RELEASE" },
  { id: "start", index: "05", label: "快速开始", en: "QUICKSTART" },
] as const;

export type SectionId = (typeof sections)[number]["id"];
