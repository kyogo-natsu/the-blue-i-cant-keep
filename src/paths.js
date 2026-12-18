export function assetURL(path){
  if(/^(?:blob:|data:|https?:)/.test(path))return path;
  return `${import.meta.env?.BASE_URL??'/'}${path.replace(/^\//,'')}`;
}
