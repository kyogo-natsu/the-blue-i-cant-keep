import {defineConfig} from 'vite';
const repository=process.env.GITHUB_REPOSITORY||'kyogo-natsu/the-blue-i-cant-keep';
const [owner,repo]=repository.split('/');
export default defineConfig(({command,isPreview})=>{
  const base=(command==='build'||isPreview)?(repo===`${owner}.github.io`?'/':`/${repo}/`):'/';
  const site=process.env.SITE_URL||`https://${owner}.github.io${repo===`${owner}.github.io`?'/':`/${repo}/`}`;
  return {base,plugins:[{name:'share-metadata',transformIndexHtml(html){return html.replaceAll('__SITE_URL__',site).replaceAll('__SHARE_IMAGE_URL__',`${site}share-immersion-v2.jpg`);}}]};
});
