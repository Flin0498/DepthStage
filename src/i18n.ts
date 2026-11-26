export type Lang = 'zh' | 'en';

const D: Record<string, [string, string]> = {
  title: ['白模预演工作室', 'Greybox Previs Studio'],
  add: ['新增', 'Add'],
  mannequin: ['人偶', 'Mannequin'],
  box: ['方块', 'Box'], cylinder: ['圆柱', 'Cylinder'], sphere: ['球体', 'Sphere'], cone: ['圆锥', 'Cone'],
  capsule: ['胶囊（路人）', 'Capsule (extra)'],
  plane: ['地板', 'Floor'], stairs: ['楼梯', 'Stairs'], wall: ['墙', 'Wall'], table: ['桌子', 'Table'], chair: ['椅子', 'Chair'],
  move: ['移动 (W)', 'Move (W)'], rotate: ['旋转 (E)', 'Rotate (E)'], scale: ['缩放 (R)', 'Scale (R)'],
  poseMode: ['姿势模式', 'Pose mode'],
  newProject: ['新项目', 'New'], save: ['保存 JSON', 'Save JSON'], load: ['打开 JSON', 'Open JSON'], undo: ['撤销', 'Undo'], redo: ['重做', 'Redo'], demo: ['示例场景', 'Examples'],
  exLobby: ['大厅走位（内置）', 'Lobby blocking (built-in)'], exSidestep: ['闪身步', 'Sidestep dodge'],
  outliner: ['场景物件', 'Outliner'],
  props: ['属性', 'Properties'],export: ['导出', 'Export'], ai: ['AI 生成', 'AI Generate'], view: ['显示', 'View'], 
  nothingSelected: ['尚未选择物件。点选窗口中的物件。', 'Nothing selected. Click an object in the viewport.'],
  name: ['名称', 'Name'], position: ['位置', 'Position'], rotation: ['旋转 (度)', 'Rotation (deg)'], scaleL: ['缩放', 'Scale'],
  clip: ['动作片段', 'Animation clip'], none: ['（无，手动姿势）', '(none, manual pose)'], speed: ['速度', 'Speed'],
  posePreset: ['姿势预设', 'Pose presets'], bone: ['骨骼', 'Bone'],
  duplicate: ['复制', 'Duplicate'], delete: ['删除', 'Delete'],
  keySel: ['K 选取物件', 'Key selection'], keyPose: ['K 姿势', 'Key pose'], keyCam: ['K 摄影机', 'Key camera'], delKey: ['删除此处关键帧', 'Delete keys here'],
  shot: ['运镜', 'Camera shot'], applyShot: ['套用运镜', 'Apply shot'],
  pushIn: ['推近', 'Push-in'], dolly: ['横移', 'Dolly'], orbit: ['环绕', 'Orbit'], crane: ['升降', 'Crane'], static: ['固定', 'Static'],
  duration: ['长度 (秒)', 'Duration (s)'], fps: ['FPS', 'FPS'], ease: ['缓动', 'Easing'],
  outline: ['轮廓线', 'Outline'], ao: ['环境光遮蔽', 'Ambient occlusion'], shadows: ['阴影', 'Shadows'], grid: ['格线', 'Grid'], bg: ['背景色', 'Background'],
  width: ['宽', 'Width'], height: ['高', 'Height'], transparent: ['透明背景', 'Transparent background'],
  exportStill: ['导出静态图', 'Export still'], pngBeauty: ['PNG 白模', 'PNG beauty'], pngDepth: ['深度图', 'Depth pass'], pngNormal: ['法线图', 'Normal pass'], pngEdge: ['边缘图', 'Edge pass'],
  exportSeq: ['导出序列图 ZIP', 'Export image sequence ZIP'], exportVideo: ['导出视频', 'Export video'], passes: ['通道', 'Passes'],
  videoPass: ['视频通道', 'Video pass'], format: ['格式', 'Format'], cancel: ['取消', 'Cancel'],
  provider: ['服务', 'Provider'], status: ['状态', 'Status'], docs: ['官方文档', 'Docs'],
  apiKey: ['API 密钥', 'API key'], accessKey: ['Access Key', 'Access Key'], secretKey: ['Secret Key', 'Secret Key'],
  remember: ['记在这台浏览器 (localStorage，不建议在共用电脑)', 'Remember in this browser (localStorage — not on shared computers)'],
  connection: ['连接方式', 'Connection'], direct: ['浏览器直连（可能被 CORS 挡）', 'Direct from browser (may hit CORS)'], proxy: ['本机 Proxy（密钥放 .env）', 'Local proxy (keys in .env)'],
  mode: ['生成类型', 'Output'], image: ['图片', 'Image'], video: ['视频', 'Video'],
  source: ['输入', 'Input'], srcBeauty: ['目前画面 (白模)', 'Current view (greybox)'], srcDepth: ['目前画面 (深度)', 'Current view (depth)'], srcEdge: ['目前画面 (边缘)', 'Current view (edges)'], srcVideo: ['最后导出的视频', 'Last exported video'], srcUrl: ['网址', 'URL'], srcNone: ['无（纯文字）', 'None (text only)'],
  inputUrl: ['输入网址', 'Input URL'],
  prompt: ['提示词', 'Prompt'], negative: ['负面提示词', 'Negative prompt'], strength: ['变化强度', 'Strength'], model: ['模型', 'Model'], aspectRatio: ['比例', 'Aspect'], extra: ['额外 JSON 参数', 'Extra JSON params'],
  generate: ['送出生成', 'Generate'], results: ['结果', 'Results'],
  keyWarning: ['密钥只存在内存；勾选记住才会写入 localStorage。请勿把密钥贴到 repo。', 'Keys stay in memory; only stored in localStorage if you tick Remember. Never commit keys.'],
  implemented: ['已实现（依官方文档，未实测）', 'Implemented (from docs, not live-tested)'], stub: ['尚未实现', 'Stub'],
  play: ['播放', 'Play'], pause: ['暂停', 'Pause'],
  hint: ['左键选取．右键平移．滚轮缩放．姿势模式下点蓝点选骨骼．右键单击可点哪聚焦哪', 'LMB select · RMB pan · wheel zoom · in pose mode click blue dots to pick bones · right-click to focus'],
  // Member C 新增
  shots: ['镜头', 'Shots'],
  rename: ['重命名', 'Rename'],
  exportShots: ['导出镜头', 'Export shots'],
  selectShots: ['选择镜头', 'Select shots'],
  allShots: ['所有镜头', 'All shots'],
  addShot: ['+ 新建镜头', '+ New shot'],
  updateShot: ['保存当前机位', 'Save current shot'],
  exportStillAll: ['导出选中镜头的全部静态图', 'Export all stills for selected shots'],
  exportSeqAll: ['导出选中镜头的全部序列图ZIP', 'Export all sequences ZIP for selected shots'],
  exportVideoAll: ['导出选中镜头的全部视频', 'Export all videos for selected shots'],
  saved: ['已保存 ✓', 'Saved ✓'],
  noShots: ['暂无镜头，点击「新建镜头」从当前机位创建', 'No shots yet. Click "+ New shot" to create from current camera.'],
  shotName: ['镜头名称', 'Shot name'],
  deleteShotConfirm: ['删除这个镜头？', 'Delete this shot?'],
  createShotFirst: ['请先创建镜头', 'Please create a shot first'],

};

function readStoredLang(): Lang {
  try {
    if (typeof localStorage === 'undefined') return 'zh';
    const v = localStorage.getItem('gps.lang');
    return v === 'en' || v === 'zh' ? v : 'zh';
  } catch {
    return 'zh';
  }
}

function writeStoredLang(l: Lang): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem('gps.lang', l);
  } catch {
    /* Node tests / private mode */
  }
}

let lang: Lang = readStoredLang();
export const getLang = () => lang;
export function t(key: string): string {
  const e = D[key];
  return e ? e[lang === 'zh' ? 0 : 1] : key;
}
export function setLang(l: Lang): void {
  lang = l;
  writeStoredLang(l);
  if (typeof document !== 'undefined') document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en';
  applyI18n();
}
export function applyI18n(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n!)));
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => (el.title = t(el.dataset.i18nTitle!)));
  root.querySelectorAll<HTMLInputElement>('[data-i18n-ph]').forEach((el) => (el.placeholder = t(el.dataset.i18nPh!)));
}
