# 发布状态与账号设置

源码已上传到公开仓库 https://github.com/kyogo-natsu/the-blue-i-cant-keep 。GitHub Actions 已通过依赖安装、单元检查、原图校验与网页构建。

仓库所有者需在 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。当前连接具备代码推送权限，但启用 Pages 的 API 返回 403。首次部署在 Pages 尚未开启时会失败；设置完成后重新运行工作流即可。

工作流为 build → deploy → verify。后续推送 main 会自动更新网站，并在正式网址上检查交互、图片路径、移动触摸、缩放与末页真实镂空，保存检查报告和截图。公开仓库的 GitHub Pages 不需要付费服务、信用卡或自定义域名。

## 已完成的本地验证

- 43 张原始 JPEG 按文件序号排列，全部 SHA-256 与收到的原图相同。
- 8 项单元检查通过：环装订穿模间隙、真实镂空、卡纸间距、网格接缝、页面顺序、拖动释放、缩放范围、鼠标锚点。
- 普通 Vite 网页构建成功，入口约 2 KB；离线 58 MB HTML 未进入构建或仓库。
- 在 `/the-blue-i-cant-keep/` 子路径测试：当前需要的图片、所有 43 张原图、43 张缩略图及使用的渲染缓存地址均返回正确图片类型，无 HTTP 错误。
- 首次可操作时只发起 3 张书页资源请求，未等待全书加载。
- 保留无光照的原图图层、独立黑色阴影图层、黑色桌面和金属环装订。
- 18 张体积更小的 WebP 渲染缓存与原有浏览器缩放画布的每个 RGB 像素一致；完整原图全部保留。
- 点击翻页、放大后拖动翻页、滚轮鼠标位置锚点、按 0 复位、原图阅读、缩略图跳转均通过。
- 末页窗口射线穿过封面真实空洞，命中第 42 张水面所在纸页；3D 截图和阅读视图均验证。
- 移动端 Chromium 390 × 844 触摸拖动通过，无横向溢出。尚未在实体手机或 X 内置浏览器验证。
- 英文 Open Graph / Twitter Card 元数据、绝对预览图地址和实际画面的 1200 × 630 预览图已配置。本地验证通过；实际 X 卡片显示仍需正式上线后由 X 抓取。
- GitHub Actions 已配置 build → deploy → verify，后续 main 更新自动部署；正式站点验证结果和截图会保存为 Actions artifact。

本地检查报告在 `artifacts/deployment-check.json`；截图为 `artifacts/pages-cutout.png` 和 `artifacts/pages-mobile.png`。

## X 文案草稿

The Blue I Could Not Keep — an interactive zine about a journey I took, self-doubt, and finding a little room to exist. Turn the pages, zoom in, and follow the blue.

在这段文字后附上正式部署成功的网站链接。
