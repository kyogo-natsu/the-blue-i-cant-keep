import {ARTWORK} from './artwork.js';
import {assetURL} from './paths.js';
import {RENDER_ASSETS} from './render-assets.js';
// All dimensions are scene units. Artwork uses the original 1780 × 1376 ratio.
export const BOOK = {
  width: 4.4, height: 4.4 * 2550 / 3300,
  thickness: 0.006, coverThickness: 0.014,
  gap: 0.065, bend: 0.065, turnDuration: 850,
  ringRadius: 0.24, ringTube: 0.022, ringPositions: [-0.38, 0.38],
  maxTextureEdge: 1280,
  pageShadowOpacity: .18,
  zoom: {min:1,max:3.5,wheelSpeed:.0015},
  pages: ARTWORK.map(p=>({...p,src:assetURL(p.src),renderSrc:assetURL(RENDER_ASSETS[p.src]||p.src),thumbSrc:assetURL(p.src.replace('/pages/','/thumbs/').replace('.jpg','.webp'))})),
};
