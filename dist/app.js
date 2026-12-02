const labels = { ui: '游戏 UI', '3d': '3D 美术', '2d': '2D 设计' };
const storageKey = 'huiyi-portfolio-draft-v1';
const draftVersion = 7;
const query = selector => document.querySelector(selector);
const projectList = query('#projects');
const projectView = query('#project-view');
const workspace = query('#workspace');
const editorList = query('#editor-list');
const profileForm = query('#profile-form');
const projectForm = query('#project-form');
const notice = query('#notice');
const removeProject = query('#remove-project');
const importFile = query('#import-file');
let currentCategory = 'all';
let editedId = null;
let portfolio;

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function webLink(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function imageLink(value) {
  if (typeof value !== 'string') return '';
  if (/^data:image\/(?:jpeg|png|webp);base64,[\w+/=]+$/i.test(value)) return value;
  if (/^(?:\.\/)?assets\/[\w./%()-]+$/i.test(value) && !value.includes('..')) return value;
  return webLink(value);
}

function textValue(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function parsePortfolio(content) {
  if (!content?.profile || !Array.isArray(content.projects)) throw new Error('请选择从本作品集导出的 JSON 文件。');
  const { profile, projects } = content;
  const name = textValue(profile.name);
  const subtitle = textValue(profile.subtitle);
  if (!name || !subtitle) throw new Error('内容文件缺少显示名称或首页简介。');
  const ids = new Set();
  const cleanProjects = projects.map(project => {
    const id = textValue(project?.id);
    if (!id || ids.has(id) || !Object.hasOwn(labels, project.category) || !textValue(project.title) || !textValue(project.summary)) {
      throw new Error('内容文件包含缺少信息或重复的作品。');
    }
    ids.add(id);
    return {
      id, category: project.category,
      title: textValue(project.title), summary: textValue(project.summary),
      role: textValue(project.role), tools: textValue(project.tools),
      background: textValue(project.background), process: textValue(project.process), result: textValue(project.result),
      cover: imageLink(project.cover),
      gallery: Array.isArray(project.gallery) ? project.gallery.map(imageLink).filter(Boolean) : [],
      model: webLink(project.model),
      demo: webLink(project.demo)
    };
  });
  const cleanExperiences = Array.isArray(content.experiences) ? content.experiences
    .filter(item => item && ['education', 'internship'].includes(item.type))
    .map(item => ({
      type: item.type,
      period: textValue(item.period),
      organization: textValue(item.organization),
      role: textValue(item.role)
    })) : [];
  const cleanGames = Array.isArray(content.games) ? content.games
    .map(item => ({ title: textValue(item?.title), playtime: textValue(item?.playtime), note: textValue(item?.note) }))
    .filter(item => item.title) : [];
  return {
    profile: { name, subtitle, bio: textValue(profile.bio), email: textValue(profile.email), phone: textValue(profile.phone), resume: webLink(profile.resume) },
    experiences: cleanExperiences,
    games: cleanGames,
    projects: cleanProjects
  };
}

function artwork(category) {
  const media = element('div', 'media media-' + category);
  if (category === 'ui') {
    const window = element('div', 'ui-window');
    window.append(element('div', 'ui-side'), element('div', 'ui-main'));
    media.append(window);
  } else if (category === '3d') {
    const cube = element('div', 'cube');
    cube.append(element('i'), element('i'), element('i'));
    media.append(cube);
  } else {
    media.append(element('div', 'print print-one'), element('div', 'print print-two'));
  }
  media.append(element('span', 'preview-label', '示意封面'));
  return media;
}

function cover(project) {
  if (!project.cover) return artwork(project.category);
  const media = element('div', 'media');
  const image = element('img');
  image.alt = project.title + ' 封面';
  image.addEventListener('error', () => media.replaceWith(artwork(project.category)), { once: true });
  image.src = project.cover;
  media.append(image);
  return media;
}

function renderProjects() {
  const shown = portfolio.projects.filter(project => currentCategory === 'all' || project.category === currentCategory);
  const groups = [
    { title: '3D 作品', projects: shown.filter(project => project.category === '3d') },
    { title: '2D & UI 作品', projects: shown.filter(project => project.category !== '3d') }
  ];
  if (shown.length) {
    projectList.replaceChildren(...groups.filter(group => group.projects.length).map(group => {
      const section = element('section', 'project-group');
      const grid = element('div', 'projects');
      grid.append(...group.projects.map(projectCard));
      section.append(element('h3', 'group-title', group.title), grid);
      return section;
    }));
    return;
  }
  const empty = element('div', 'empty');
  const add = element('button', 'outline', '新增作品');
  add.type = 'button';
  add.addEventListener('click', () => openEditor());
  empty.append(element('p', '', '这个分类暂无作品。'), add);
  projectList.replaceChildren(empty);
}

function projectCard(project) {
  const entry = element('article', 'project-entry');
  const button = element('button', 'project-card');
  button.type = 'button';
  const copy = element('div', 'card-copy');
  copy.append(
    element('h4', '', project.title),
    element('p', '', project.summary)
  );
  button.append(cover(project), copy);
  button.addEventListener('click', () => openProjectPage(project));
  const edit = element('button', 'outline project-edit');
  edit.type = 'button';
  edit.title = '编辑作品';
  edit.setAttribute('aria-label', '编辑 ' + project.title);
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const pencil = document.createElementNS(icon.namespaceURI, 'path');
  pencil.setAttribute('d', 'M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20zm10.5-13.5 3 3');
  pencil.setAttribute('fill', 'none');
  pencil.setAttribute('stroke', 'currentColor');
  pencil.setAttribute('stroke-width', '1.8');
  pencil.setAttribute('stroke-linejoin', 'round');
  icon.append(pencil);
  edit.append(icon);
  edit.addEventListener('click', () => openEditor(project));
  entry.append(button, edit);
  return entry;
}

function externalLink(label, href) {
  const link = element('a', 'outline', label);
  link.href = href;
  if (!/^(mailto|tel):/.test(href)) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return link;
}

function contactLink(kind, visibleText, href, accessibleName) {
  const link = element('a', 'contact-link');
  link.href = href;
  link.setAttribute('aria-label', accessibleName);
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  icon.classList.add('contact-icon');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', kind === 'email'
    ? 'M3 5.5h18v13H3z M3.5 6l8.5 7 8.5-7'
    : 'M7.2 3.5h2.6l1.3 4-1.7 1.5a15 15 0 0 0 5.6 5.6l1.5-1.7 4 1.3v2.6a2 2 0 0 1-2 2A16.5 16.5 0 0 1 5.2 5.5a2 2 0 0 1 2-2z');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.7');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  icon.append(path);
  link.append(icon, document.createTextNode(visibleText));
  return link;
}

function renderPortfolio() {
  const { profile } = portfolio;
  document.title = profile.name + ' · 个人作品集';
  query('#brand-name').textContent = profile.name;
  query('#main-title').textContent = profile.name;
  query('#hero-description').textContent = profile.subtitle;
  const bio = query('#bio');
  bio.textContent = profile.bio;
  bio.hidden = !profile.bio;
  query('#footer-name').textContent = document.title;
  const contact = query('#contact');
  contact.replaceChildren();
  if (/^[^@\s?&#]+@[^@\s?&#]+$/.test(profile.email)) contact.append(contactLink('email', profile.email, 'mailto:' + profile.email, '邮箱 ' + profile.email));
  const phoneNumber = profile.phone.replace(/[\s().-]/g, '').replace(/^\+?86/, '');
  if (/^\d{5,15}$/.test(phoneNumber)) contact.append(contactLink('phone', '+86 ' + phoneNumber, 'tel:+86' + phoneNumber, '电话 +86 ' + phoneNumber));
  if (profile.resume) contact.append(externalLink('查看简历', profile.resume));
  renderProjects();
  renderExperiences();
  renderGames();
  renderEditorList();
}

function renderExperiences() {
  const container = query('#experience-groups');
  const groups = [
    { type: 'education', title: '学历教育' },
    { type: 'internship', title: '实习经历' }
  ];
  const sections = groups.map(group => {
    const entries = portfolio.experiences.filter(item => item.type === group.type);
    if (!entries.length) return null;
    const section = element('section', 'experience-group');
    const list = element('ol', 'timeline');
    list.append(...entries.map(item => {
      const row = element('li', 'timeline-item');
      const head = element('div', 'timeline-heading');
      head.append(element('time', 'timeline-period', item.period), element('h3', '', item.organization));
      row.append(head, element('p', 'timeline-role', item.role));
      return row;
    }));
    section.append(element('h3', 'experience-title', group.title), list);
    return section;
  }).filter(Boolean);
  container.replaceChildren(...sections);
}

function renderGames() {
  const container = query('#game-list');
  container.replaceChildren(...portfolio.games.map((game, index) => {
    const card = element('article', 'game-card');
    const number = element('span', 'game-index', String(index + 1).padStart(2, '0'));
    const copy = element('div', 'game-copy');
    copy.append(element('h3', '', game.title));
    if (game.note) copy.append(element('p', 'game-note', game.note));
    card.append(number, copy, element('span', 'game-playtime', game.playtime));
    return card;
  }));
  container.scrollTop = 0;
}

document.querySelectorAll('.game-scroll').forEach(button => {
  button.addEventListener('click', () => {
    query('#game-list').scrollBy({ top: button.dataset.direction === '1' ? 360 : -360, behavior: 'smooth' });
  });
});

function sketchfabEmbedUrl(value) {
  try {
    const url = new URL(value);
    if (!['sketchfab.com', 'www.sketchfab.com'].includes(url.hostname)) return '';
    const id = url.pathname.match(/([a-f\d]{32})(?:\/embed)?\/?$/i)?.[1];
    return id ? `https://sketchfab.com/models/${id}/embed` : '';
  } catch {
    return '';
  }
}

function openProjectPage(project) {
  const url = new URL(window.location.href);
  url.searchParams.set('project', project.id);
  history.pushState({ projectId: project.id }, '', url.pathname + url.search + url.hash);
  renderProjectPage(project.id);
  window.scrollTo(0, 0);
}

function renderProjectPageFromLocation() {
  const id = new URLSearchParams(window.location.search).get('project');
  if (!id) {
    document.body.classList.remove('page-project-mode');
    projectView.hidden = true;
    if (portfolio) document.title = portfolio.profile.name + ' · 个人作品集';
    return;
  }
  if (portfolio.projects.some(project => project.id === id)) {
    renderProjectPage(id);
    return;
  }
  document.body.classList.remove('page-project-mode');
  projectView.hidden = true;
}

function renderProjectPage(id) {
  const project = portfolio.projects.find(item => item.id === id);
  if (!project) return;
  document.body.classList.add('page-project-mode');
  projectView.hidden = false;
  document.title = project.title + ' · ' + portfolio.profile.name;
  query('#project-page-category').textContent = labels[project.category];
  query('#project-page-title').textContent = project.title;
  query('#project-page-summary').textContent = project.summary;

  const media = query('#project-page-media');
  media.replaceChildren();
  const embedUrl = sketchfabEmbedUrl(project.model);
  if (embedUrl) {
    const frame = element('div', 'project-model');
    const iframe = element('iframe');
    iframe.src = embedUrl;
    iframe.title = project.title + ' 3D 模型';
    iframe.loading = 'lazy';
    iframe.allow = 'autoplay; fullscreen; xr-spatial-tracking';
    iframe.allowFullscreen = true;
    frame.append(iframe);
    media.append(frame);
  }
  const imageUrls = [project.cover, ...project.gallery].filter(Boolean);
  imageUrls.forEach((src, index) => {
    const image = element('img');
    image.src = src;
    image.alt = project.title + (index ? ' 展示图 ' + index : ' 封面');
    image.loading = 'lazy';
    media.append(image);
  });

  const details = query('#project-page-details');
  details.replaceChildren();
  if (!imageUrls.length && !embedUrl) {
    details.append(element('p', 'project-page-empty', '这个项目还没有添加模型或展示图片。点击“编辑项目与添加内容”，上传封面与展示图片，也可以填写 Sketchfab 模型链接。'));
  }
  const metadata = element('dl', 'project-metadata');
  for (const [label, value] of [['我的职责', project.role], ['使用工具', project.tools]]) {
    if (value) metadata.append(element('dt', '', label), element('dd', '', value));
  }
  if (metadata.childElementCount) details.append(metadata);
  if (project.model && !embedUrl) details.append(externalLink('打开 3D 模型链接', project.model));
  if (project.demo) details.append(externalLink('观看视频 / 演示', project.demo));
  for (const [label, value] of [['项目背景', project.background], ['设计与制作', project.process], ['成果与反思', project.result]]) {
    if (!value) continue;
    const section = element('section', 'project-detail-section');
    section.append(element('h2', '', label), element('p', '', value));
    details.append(section);
  }
  query('#project-page-edit').onclick = () => openEditor(project);
}

query('#project-back').addEventListener('click', () => {
  const url = new URL(window.location.href);
  url.searchParams.delete('project');
  history.pushState({}, '', url.pathname + url.search + url.hash);
  renderProjectPageFromLocation();
  window.scrollTo(0, 0);
});
window.addEventListener('popstate', renderProjectPageFromLocation);

function renderEditorList() {
  editorList.replaceChildren(...portfolio.projects.map(project => {
    const button = element('button', 'outline', project.title);
    button.type = 'button';
    button.append(element('span', '', labels[project.category]));
    button.addEventListener('click', () => editProject(project));
    return button;
  }));
}

function notify(message) {
  notice.textContent = message;
}

function save(content) {
  try {
    const clean = parsePortfolio(content);
    localStorage.setItem(storageKey, JSON.stringify({ ...clean, version: draftVersion }));
    portfolio = clean;
    renderPortfolio();
    renderProjectPageFromLocation();
    return true;
  } catch (error) {
    notify(error.name === 'QuotaExceededError'
      ? '浏览器存储空间不足。可尝试使用更小的封面图片或图片链接。'
      : error.message || '保存失败，请检查浏览器存储权限。');
    return false;
  }
}

function editProject(project) {
  editedId = project?.id ?? null;
  projectForm.reset();
  if (project) {
    for (const field of ['title', 'category', 'summary', 'role', 'tools', 'background', 'process', 'result', 'model', 'demo']) {
      projectForm.elements[field].value = project[field];
    }
    projectForm.elements.cover.value = project.cover.startsWith('data:') ? '' : project.cover;
    projectForm.elements.cover.placeholder = project.cover.startsWith('data:') ? '当前已上传封面，留空可保留' : 'https://…';
    projectForm.elements.gallery.value = project.gallery.filter(src => !src.startsWith('data:')).join('\n');
  } else {
    projectForm.elements.cover.placeholder = 'https://…';
  }
  profileForm.hidden = true;
  projectForm.hidden = false;
  removeProject.hidden = !editedId;
  query('#project-form-title').textContent = editedId ? '编辑作品' : '新增作品';
  notify('');
  projectForm.elements.title.focus();
}

function readCover(file) {
  return new Promise((resolve, reject) => {
    if (file.size > 25 * 1024 * 1024) {
      reject(new Error('请使用 25 MB 以内的封面图片。'));
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取封面图片，请尝试 PNG、JPG 或 WebP。'));
    };
    image.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const scale = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch (error) {
        reject(error);
      }
    };
    image.src = url;
  });
}

document.querySelectorAll('.filters button').forEach(button => button.addEventListener('click', () => {
  currentCategory = button.dataset.category;
  document.querySelectorAll('.filters button').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
  renderProjects();
}));
document.querySelectorAll('dialog .close').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));

function openEditor(project) {
  workspace.showModal();
  editProject(project);
  workspace.scrollTop = projectForm.offsetTop;
}
query('#new-project').addEventListener('click', () => editProject());
query('#edit-profile').addEventListener('click', () => {
  for (const [field, value] of Object.entries(portfolio.profile)) profileForm.elements[field].value = value;
  projectForm.hidden = true;
  profileForm.hidden = false;
  notify('');
  profileForm.elements.name.focus();
});
profileForm.addEventListener('submit', event => {
  event.preventDefault();
  const profile = Object.fromEntries(new FormData(profileForm));
  if (save({ ...portfolio, profile })) {
    profileForm.hidden = true;
    notify('个人资料已保存。');
    query('#edit-profile').focus();
  }
});
projectForm.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(projectForm));
  const existing = portfolio.projects.find(project => project.id === editedId);
  const submit = event.submitter;
  if (submit) submit.disabled = true;
  try {
    const galleryUrls = fields.gallery.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (galleryUrls.some(link => !imageLink(link)) || (fields.cover.trim() && !imageLink(fields.cover.trim())) || (fields.model.trim() && !webLink(fields.model.trim()))) {
      notify('请输入有效的图片链接。');
      return;
    }
    const uploaded = fields.coverFile.size ? await readCover(fields.coverFile) : '';
    const previousUpload = existing?.cover.startsWith('data:') ? existing.cover : '';
    const galleryFiles = Array.from(projectForm.elements.galleryFiles.files);
    const uploadedGallery = await Promise.all(galleryFiles.map(readCover));
    const previousGalleryUploads = existing?.gallery.filter(src => src.startsWith('data:')) ?? [];
    const gallery = [...galleryUrls, ...previousGalleryUploads, ...uploadedGallery];
    const project = {
      ...fields, id: existing?.id ?? crypto.randomUUID(),
      cover: uploaded || fields.cover.trim() || previousUpload, gallery,
      model: webLink(fields.model)
    };
    const projects = existing
      ? portfolio.projects.map(item => item.id === existing.id ? project : item)
      : [...portfolio.projects, project];
    if (save({ ...portfolio, projects })) {
      projectForm.hidden = true;
      notify('作品已保存。');
      query('#new-project').focus();
    }
  } catch (error) {
    notify(error.message || '无法保存这张封面。');
  } finally {
    if (submit) submit.disabled = false;
  }
});
removeProject.addEventListener('click', () => {
  if (!confirm('移除这项作品？')) return;
  if (save({ ...portfolio, projects: portfolio.projects.filter(project => project.id !== editedId) })) {
    projectForm.hidden = true;
    notify('作品已移除。');
    query('#new-project').focus();
  }
});
query('#export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(portfolio, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = element('a');
  link.href = url;
  link.download = 'portfolio.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('内容文件已导出。');
});
query('#import').addEventListener('click', () => importFile.click());
importFile.addEventListener('change', async () => {
  const file = importFile.files[0];
  importFile.value = '';
  if (!file) return;
  try {
    const imported = parsePortfolio(JSON.parse(await file.text()));
    if (confirm('导入会替换当前浏览器中的作品和个人资料。继续吗？') && save(imported)) {
      projectForm.hidden = true;
      profileForm.hidden = true;
      notify('内容文件已导入。');
    }
  } catch (error) {
    notify(error instanceof SyntaxError ? '无法读取文件，请选择有效的 JSON 内容文件。' : error.message);
  }
});

async function loadPublished() {
  const response = await fetch('./portfolio.json');
  if (!response.ok) throw new Error('Could not load portfolio content');
  return parsePortfolio(await response.json());
}

function updateDraftDefaults(draft, published) {
  const previousProfile = {
    name: '灰翼', subtitle: '游戏 UI、3D 美术与 2D 设计作品集',
    bio: '我的作品涵盖游戏界面、角色与场景美术，以及 2D 视觉设计。', email: '', phone: ''
  };
  for (const [field, value] of Object.entries(previousProfile)) {
    if (draft.profile[field] === value) draft.profile[field] = published.profile[field];
  }
  const legacyProjectIds = ['game-ui', 'environment-art', 'visual-development'];
  const isLegacyProjects = draft.projects.length === 3
    && legacyProjectIds.every(id => draft.projects.some(project => project.id === id))
    && draft.projects.every(project => !project.role && !project.tools && !project.background && !project.process && !project.result && !project.cover && !project.gallery.length && !project.demo);
  if (isLegacyProjects) draft.projects = published.projects;
  const previousPromotionalCard = draft.projects.find(project => project.id === 'promotional-visuals');
  if (previousPromotionalCard?.title === '宣传视觉设计' && previousPromotionalCard.summary === '游戏宣传视觉作品，展示主题构图、色彩和版式设计。') {
    previousPromotionalCard.title = '按钮设计';
    previousPromotionalCard.category = 'ui';
    previousPromotionalCard.summary = '游戏按钮视觉设计，展示常态、悬停、按下等状态与交互反馈。';
  }
  if (!draft.experiences.length) draft.experiences = published.experiences;
  const addedExperiences = published.experiences.filter(item => item.organization === '春晖中学'
    && !draft.experiences.some(existing => existing.organization === item.organization && existing.period === item.period));
  draft.experiences.push(...addedExperiences);
  const missingGames = published.games.filter(game => !draft.games.some(item => item.title === game.title));
  draft.games.push(...missingGames);
}

async function initialize() {
  try {
    const draft = JSON.parse(localStorage.getItem(storageKey));
    if (draft) {
      portfolio = parsePortfolio(draft);
      if (draft.version !== draftVersion) updateDraftDefaults(portfolio, await loadPublished());
    }
  } catch {
    // A blocked storage area or invalid draft still permits viewing the published work.
  }
  if (!portfolio) {
    try {
      portfolio = await loadPublished();
    } catch {
      portfolio = { profile: { name: '童天翼', subtitle: '作品集合集', bio: '', email: '', phone: '', resume: '' }, projects: [] };
      renderPortfolio();
      projectList.replaceChildren(element('p', 'empty', '作品暂时无法加载，请刷新页面重试。'));
      return;
    }
  }
  renderPortfolio();
  renderProjectPageFromLocation();
}

await initialize();
