/* ===================================
   个人博客 - 数据层 / 渲染 / 编辑器逻辑
   =================================== */

const STORAGE_KEY = "myblog_posts";
var PROFILE_KEY = "myblog_profile";

var defaultProfile = {
  avatar: "",
  name: "yrmyhero",
  bio: "写代码，也写文字。安静地做点东西。",
  location: "Hangzhou, China",
  email: "1067487254@qq.com",
  github: "https://github.com/yrmyhero",
};

function getProfile() {
  var data = localStorage.getItem(PROFILE_KEY);
  if (!data) return Object.assign({}, defaultProfile);
  try {
    var p = JSON.parse(data);
    // 合并默认值，确保不缺字段
    return Object.assign({}, defaultProfile, p);
  } catch (e) {
    return Object.assign({}, defaultProfile);
  }
}

function saveProfile(p) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
}

// =============================================
//  工具函数
// =============================================

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

function formatDate(dateStr) {
  var d = new Date(dateStr);
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

function escapeHtml(text) {
  var map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, function (c) { return map[c]; });
}

// 从 Markdown 提取纯文本摘要（截取前 200 字符）
function stripMarkdownPlain(md, maxLen) {
  maxLen = maxLen || 200;
  var text = md
    // 去掉 frontmatter
    .replace(/^---[\s\S]*?---\s*\n/, "")
    // 去掉标题标记
    .replace(/#{1,6}\s+/g, "")
    // 去掉粗体/斜体
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/_(.+?)_/g, "$1")
    // 去掉图片和链接
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[(.+?)\]\(.*?\)/g, "$1")
    // 去掉行内代码和代码块
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`{1,2}([^`]*)`{1,2}/g, "$1")
    // 去掉块引用标记
    .replace(/^>\s/gm, "")
    // 去掉列表标记
    .replace(/^[\s]*[-*+]\s/gm, "")
    .replace(/^\d+\.\s/gm, "")
    // 去掉多余空白
    .replace(/\n{2,}/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length > maxLen) {
    text = text.substring(0, maxLen).replace(/\s\S*$/, "") + "…";
  }
  return text;
}

// =============================================
//  数据层 — localStorage CRUD
// =============================================

function getAllPosts() {
  var data = localStorage.getItem(STORAGE_KEY);
  var posts = data ? JSON.parse(data) : [];
  return posts.sort(function (a, b) {
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
}

function getPost(id) {
  return getAllPosts().find(function (p) { return p.id === id; }) || null;
}

function saveAllPosts(posts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
}

function createPost(title, tags, content) {
  var posts = getAllPosts();
  var now = new Date().toISOString();
  var post = {
    id: generateId(),
    title: title.trim(),
    tags: tags.split(",").map(function (t) { return t.trim(); }).filter(Boolean),
    content: content.trim(),
    createdAt: now,
    updatedAt: now,
  };
  posts.unshift(post);
  saveAllPosts(posts);
  return post;
}

function updatePost(id, title, tags, content) {
  var posts = getAllPosts();
  var idx = posts.findIndex(function (p) { return p.id === id; });
  if (idx === -1) return null;
  posts[idx].title = title.trim();
  posts[idx].tags = tags.split(",").map(function (t) { return t.trim(); }).filter(Boolean);
  posts[idx].content = content.trim();
  posts[idx].updatedAt = new Date().toISOString();
  saveAllPosts(posts);
  return posts[idx];
}

function deletePost(id) {
  var posts = getAllPosts();
  saveAllPosts(posts.filter(function (p) { return p.id !== id; }));
}

// =============================================
//  渲染 — 首页侧栏
// =============================================

function renderSidebar() {
  var container = document.getElementById("sidebar");
  if (!container) return;

  var profile = getProfile();
  var postCount = getAllPosts().length;

  var avatarHTML = profile.avatar
    ? '<img class="sidebar-avatar" src="' + escapeHtml(profile.avatar) + '" alt="' + escapeHtml(profile.name) + '">'
    : '<div class="sidebar-avatar-placeholder">👤</div>';

  container.innerHTML =
    avatarHTML +
    '<div class="sidebar-name">' + escapeHtml(profile.name) + "</div>" +
    '<div class="sidebar-username">@' + escapeHtml(profile.name) + "</div>" +
    '<div class="sidebar-bio">' + escapeHtml(profile.bio) + "</div>" +
    '<div class="sidebar-stats">' +
      '<span class="sidebar-stat"><strong>' + postCount + "</strong> 篇文章</span>" +
    "</div>" +
    '<ul class="sidebar-meta">' +
      (profile.location ? "<li>📍 " + escapeHtml(profile.location) + "</li>" : "") +
      '<li>📧 <a href="mailto:' + escapeHtml(profile.email) + '">' + escapeHtml(profile.email) + "</a></li>" +
      '<li>🔗 <a href="' + escapeHtml(profile.github) + '" target="_blank" rel="noopener">GitHub</a></li>' +
    "</ul>" +
    '<a href="javascript:void(0)" class="sidebar-edit-link" id="btnEditProfile">编辑资料</a>';

  // 绑定编辑按钮
  var editBtn = document.getElementById("btnEditProfile");
  if (editBtn) {
    editBtn.addEventListener("click", function (e) {
      e.preventDefault();
      showProfileModal();
    });
  }
}

// =============================================
//  个人信息模态框
// =============================================

function showProfileModal() {
  var profile = getProfile();

  var backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.id = "profileModal";

  var card = document.createElement("div");
  card.className = "modal-card";

  card.innerHTML =
    "<h3>编辑资料</h3>" +
    '<div class="modal-field">' +
      "<label>头像</label>" +
      '<div class="modal-avatar-row">' +
        (profile.avatar
          ? '<img class="modal-avatar-preview" id="modalAvatarPreview" src="' + escapeHtml(profile.avatar) + '">'
          : '<div class="modal-avatar-preview modal-avatar-placeholder" id="modalAvatarPreview">👤</div>') +
        '<div class="modal-avatar-actions">' +
          '<button type="button" class="btn btn-sm" id="btnUploadAvatar">📁 上传图片</button>' +
          '<input type="file" id="fileInputAvatar" accept="image/*" style="display:none">' +
          '<input type="text" id="modalAvatar" value="' + escapeHtml(profile.avatar) + '" placeholder="或粘贴图片 URL">' +
        "</div>" +
      "</div>" +
    "</div>" +
    '<div class="modal-field">' +
      "<label>用户名</label>" +
      '<input type="text" id="modalName" value="' + escapeHtml(profile.name) + '">' +
    "</div>" +
    '<div class="modal-field">' +
      "<label>简介</label>" +
      '<textarea id="modalBio" rows="2">' + escapeHtml(profile.bio) + "</textarea>" +
    "</div>" +
    '<div class="modal-field">' +
      "<label>位置</label>" +
      '<input type="text" id="modalLocation" value="' + escapeHtml(profile.location) + '">' +
    "</div>" +
    '<div class="modal-field">' +
      "<label>邮箱</label>" +
      '<input type="email" id="modalEmail" value="' + escapeHtml(profile.email) + '">' +
    "</div>" +
    '<div class="modal-field">' +
      "<label>GitHub</label>" +
      '<input type="url" id="modalGithub" value="' + escapeHtml(profile.github) + '" placeholder="https://github.com/...">' +
    "</div>" +
    '<div class="modal-actions">' +
      '<button type="button" class="btn btn-sm" id="modalCancel">取消</button>' +
      '<button type="button" class="btn btn-primary btn-sm" id="modalSave">保存</button>' +
    "</div>";

  backdrop.appendChild(card);
  document.body.appendChild(backdrop);

  // 点击遮罩关闭
  backdrop.addEventListener("click", function (e) {
    if (e.target === backdrop) hideProfileModal();
  });

  // 头像上传
  var btnUpAvatar = document.getElementById("btnUploadAvatar");
  var fileAvatar = document.getElementById("fileInputAvatar");
  if (btnUpAvatar && fileAvatar) {
    btnUpAvatar.addEventListener("click", function () { fileAvatar.click(); });
    fileAvatar.addEventListener("change", function () {
      var file = this.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        var dataUrl = ev.target.result;
        document.getElementById("modalAvatar").value = dataUrl;
        var preview = document.getElementById("modalAvatarPreview");
        if (preview) {
          preview.src = dataUrl;
          preview.className = "modal-avatar-preview";
        }
      };
      reader.readAsDataURL(file);
    });
  }

  // 取消
  document.getElementById("modalCancel").addEventListener("click", hideProfileModal);

  // 保存
  document.getElementById("modalSave").addEventListener("click", function () {
    var updated = {
      avatar: document.getElementById("modalAvatar").value.trim(),
      name: document.getElementById("modalName").value.trim(),
      bio: document.getElementById("modalBio").value.trim(),
      location: document.getElementById("modalLocation").value.trim(),
      email: document.getElementById("modalEmail").value.trim(),
      github: document.getElementById("modalGithub").value.trim(),
    };
    if (!updated.name) { alert("用户名不能为空。"); return; }
    saveProfile(updated);
    hideProfileModal();
    renderSidebar();
    // 同步更新信息页（如果信息页可见元素存在也刷新）
    if (document.getElementById("infoContent")) renderInfo();
  });

  // ESC 关闭
  function onEsc(e) {
    if (e.key === "Escape") { hideProfileModal(); document.removeEventListener("keydown", onEsc); }
  }
  document.addEventListener("keydown", onEsc);
}

function hideProfileModal() {
  var modal = document.getElementById("profileModal");
  if (modal) modal.remove();
}

// =============================================
//  Markdown 文件解析
// =============================================

function parseFrontmatter(text) {
  var result = { title: "", tags: "", body: text };
  // 匹配 ---\n...\n--- 的 YAML frontmatter
  var match = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
  if (!match) {
    // 没有 frontmatter，尝试提取第一个 # 标题
    var h1 = text.match(/^#\s+(.+)$/m);
    if (h1) result.title = h1[1].trim();
    return result;
  }

  var fm = match[1];
  result.body = match[2];

  // 逐行解析 key: value
  fm.split("\n").forEach(function (line) {
    var kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) return;
    var key = kv[1].toLowerCase();
    var value = kv[2].trim();
    // 去掉引号包裹
    value = value.replace(/^["']|["']$/g, "");
    if (key === "title") result.title = value;
    if (key === "tags") result.tags = value;
  });

  return result;
}

// =============================================
//  渲染 — 首页文章列表
// =============================================

function renderPostList() {
  var container = document.getElementById("postList");
  if (!container) return;

  var posts = getAllPosts();

  if (posts.length === 0) {
    container.innerHTML =
      '<div class="empty-state">' +
        "<p>还没有文章，写点什么吧。</p>" +
        '<a href="editor.html" class="btn btn-primary">写第一篇文章</a>' +
      "</div>";
    return;
  }

  container.innerHTML = posts
    .map(function (post) {
      var excerpt = stripMarkdownPlain(post.content, 200);
      return (
        '<article class="post-item" data-id="' + post.id + '">' +
          '<div class="post-header">' +
            "<div>" +
              '<div class="post-date">' + formatDate(post.createdAt) + "</div>" +
              '<h3 class="post-title">' +
                '<a href="post.html?id=' + post.id + '">' + escapeHtml(post.title) + "</a>" +
              "</h3>" +
            "</div>" +
            '<div class="post-actions">' +
              '<a href="editor.html?id=' + post.id + '" class="post-action-btn" title="编辑">✏️</a>' +
              '<button class="post-action-btn post-action-del" title="删除" data-delete="' + post.id + '">🗑</button>' +
            "</div>" +
          "</div>" +
          '<div class="post-tags">' +
            post.tags.map(function (tag) {
              return '<span class="post-tag">#' + escapeHtml(tag) + "</span>";
            }).join("") +
          "</div>" +
          '<p class="post-excerpt">' + escapeHtml(excerpt) + "</p>" +
          '<a href="post.html?id=' + post.id + '" class="post-readmore">阅读全文 →</a>' +
        "</article>"
      );
    })
    .join("");

  // 绑定删除事件
  container.querySelectorAll("[data-delete]").forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      var id = this.getAttribute("data-delete");
      if (confirm("确定要删除这篇文章吗？此操作不可撤销。")) {
        deletePost(id);
        renderPostList();
        renderSidebar();
      }
    });
  });
}

// =============================================
//  渲染 — 编辑器页
// =============================================

function renderEditor() {
  var urlParams = new URLSearchParams(window.location.search);
  var editId = urlParams.get("id");
  var post = editId ? getPost(editId) : null;
  var isEdit = !!post;

  // 页面标题
  document.title = isEdit ? "编辑文章 - 我的博客" : "写文章 - 我的博客";
  var headerTitle = document.getElementById("editorPageTitle");
  if (headerTitle) headerTitle.textContent = isEdit ? "编辑文章" : "写文章";

  // 回填
  var titleInput = document.getElementById("editorTitle");
  var tagsInput = document.getElementById("editorTags");
  var contentArea = document.getElementById("editorContent");
  var previewPane = document.getElementById("editorPreview");
  var idHidden = document.getElementById("editorId");

  if (isEdit && post) {
    if (idHidden) idHidden.value = post.id;
    if (titleInput) titleInput.value = post.title;
    if (tagsInput) tagsInput.value = post.tags.join(", ");
    if (contentArea) contentArea.value = post.content;
    if (previewPane && contentArea) previewPane.innerHTML = marked.parse(post.content);
  }

  // 实时预览（含空状态占位）
  var previewEmpty = '<p class="editor-preview-empty">输入内容后，预览将在此显示</p>';
  if (contentArea && previewPane) {
    // 初始状态
    previewPane.innerHTML = contentArea.value.trim()
      ? marked.parse(contentArea.value)
      : previewEmpty;

    contentArea.addEventListener("input", function () {
      previewPane.innerHTML = this.value.trim()
        ? marked.parse(this.value)
        : previewEmpty;
    });
  }

  // 辅助：在光标处插入 markdown 文本
  function insertAtCursor(md) {
    var ta = contentArea;
    var start = ta.selectionStart;
    var end = ta.selectionEnd;
    ta.value = ta.value.substring(0, start) + md + ta.value.substring(end);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = start + md.length;
    ta.dispatchEvent(new Event("input"));
  }

  // 上传图片文件 → base64
  var uploadImgBtn = document.getElementById("btnUploadImage");
  var fileImgInput = document.getElementById("fileInputImage");
  if (uploadImgBtn && fileImgInput && contentArea) {
    uploadImgBtn.addEventListener("click", function () {
      fileImgInput.click();
    });
    fileImgInput.addEventListener("change", function () {
      var file = this.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        var alt = prompt("图片描述（可选）：", file.name);
        var md = "![" + (alt || "image") + "](" + ev.target.result + ")";
        insertAtCursor(md);
      };
      reader.readAsDataURL(file);
      this.value = "";
    });
  }

  // 图片链接（URL）
  var imgUrlBtn = document.getElementById("btnInsertImageUrl");
  if (imgUrlBtn && contentArea) {
    imgUrlBtn.addEventListener("click", function () {
      var url = prompt("请输入图片 URL：", "https://");
      if (!url || !url.trim()) return;
      var alt = prompt("图片描述（可选）：", "");
      var md = "![" + (alt || "image") + "](" + url.trim() + ")";
      insertAtCursor(md);
    });
  }

  // 上传 Markdown 文件
  var uploadBtn = document.getElementById("btnUploadMd");
  var fileInput = document.getElementById("fileInputMd");
  if (uploadBtn && fileInput && contentArea) {
    uploadBtn.addEventListener("click", function () {
      fileInput.click();
    });
    fileInput.addEventListener("change", function () {
      var file = this.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        var text = ev.target.result;
        var parsed = parseFrontmatter(text);
        if (titleInput && parsed.title) titleInput.value = parsed.title;
        if (tagsInput && parsed.tags) tagsInput.value = parsed.tags;
        if (contentArea) {
          contentArea.value = parsed.body;
          contentArea.dispatchEvent(new Event("input"));
        }
        // 短暂反馈
        var fb = document.getElementById("uploadFeedback");
        if (fb) {
          fb.style.display = "inline";
          setTimeout(function () { fb.style.display = "none"; }, 2000);
        }
      };
      reader.readAsText(file, "UTF-8");
      // 清除选择以允许重复上传同一文件
      this.value = "";
    });
  }

  // 保存
  var saveBtn = document.getElementById("btnSave");
  if (saveBtn) {
    saveBtn.addEventListener("click", function () {
      var title = titleInput ? titleInput.value.trim() : "";
      var tags = tagsInput ? tagsInput.value.trim() : "";
      var content = contentArea ? contentArea.value.trim() : "";
      var id = idHidden ? idHidden.value : "";

      if (!title) { alert("请输入文章标题。"); return; }
      if (!content) { alert("请输入文章内容。"); return; }

      if (id) { updatePost(id, title, tags, content); }
      else    { createPost(title, tags, content); }

      window.location.href = "index.html";
    });
  }

  // 取消
  var cancelBtn = document.getElementById("btnCancel");
  if (cancelBtn) {
    cancelBtn.addEventListener("click", function () {
      window.location.href = "index.html";
    });
  }

  // 移动端 Tab 切换
  var tabEdit = document.getElementById("tabEdit");
  var tabPreview = document.getElementById("tabPreview");
  var editorPane = document.getElementById("editorPane");
  var previewWrapper = document.getElementById("previewPaneWrapper");

  if (tabEdit && tabPreview && editorPane && previewWrapper) {
    tabEdit.addEventListener("click", function () {
      tabEdit.classList.add("active");
      tabPreview.classList.remove("active");
      editorPane.style.display = "block";
      previewWrapper.style.display = "none";
    });
    tabPreview.addEventListener("click", function () {
      tabPreview.classList.add("active");
      tabEdit.classList.remove("active");
      editorPane.style.display = "none";
      previewWrapper.style.display = "block";
    });
  }
}

// =============================================
//  数据层 — 项目 localStorage CRUD
// =============================================

var PROJECTS_KEY = "myblog_projects";

var defaultProjects = [
  { id: "_default_", name: "个人博客", desc: "你现在看到的这个网站。使用原生 HTML + CSS + JS 构建，支持 Markdown 编辑与 localStorage 持久化。", link: "https://github.com/yrmyhero", createdAt: new Date().toISOString() },
];

function getAllProjects() {
  var data = localStorage.getItem(PROJECTS_KEY);
  if (!data) {
    saveAllProjects(defaultProjects);
    return defaultProjects.slice();
  }
  try { return JSON.parse(data); } catch (e) { return defaultProjects.slice(); }
}

function saveAllProjects(projects) {
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
}

function createProject(name, desc, link) {
  var projects = getAllProjects();
  var project = { id: generateId(), name: name.trim(), desc: desc.trim(), link: link.trim(), createdAt: new Date().toISOString() };
  projects.push(project);
  saveAllProjects(projects);
  return project;
}

function updateProject(id, name, desc, link) {
  var projects = getAllProjects();
  var idx = projects.findIndex(function (p) { return p.id === id; });
  if (idx === -1) return null;
  projects[idx].name = name.trim();
  projects[idx].desc = desc.trim();
  projects[idx].link = link.trim();
  saveAllProjects(projects);
  return projects[idx];
}

function deleteProject(id) {
  var projects = getAllProjects();
  saveAllProjects(projects.filter(function (p) { return p.id !== id; }));
}

// =============================================
//  渲染 — 项目页
// =============================================

function renderProjectList() {
  var container = document.getElementById("projectList");
  if (!container) return;

  var projects = getAllProjects();

  container.innerHTML = "";

  // 添加按钮
  var addBtn = document.createElement("a");
  addBtn.href = "javascript:void(0)";
  addBtn.className = "btn btn-primary btn-sm project-add-btn";
  addBtn.textContent = "添加项目";
  addBtn.addEventListener("click", function (e) {
    e.preventDefault();
    showProjectModal(null);
  });

  if (projects.length === 0) {
    var empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = "<p>暂无项目。</p>";
    container.appendChild(empty);
    container.appendChild(addBtn);
    return;
  }

  projects.forEach(function (p) {
    var item = document.createElement("div");
    item.className = "project-item";
    item.innerHTML =
      '<div class="project-header">' +
        '<h3 class="project-name">' + escapeHtml(p.name) + "</h3>" +
        '<div class="post-actions">' +
          '<button class="post-action-btn project-edit-btn" title="编辑">✏️</button>' +
          '<button class="post-action-btn post-action-del project-del-btn" title="删除">🗑</button>' +
        "</div>" +
      "</div>" +
      '<p class="project-desc">' + escapeHtml(p.desc) + "</p>" +
      (p.link ? '<a href="' + escapeHtml(p.link) + '" class="project-link" target="_blank" rel="noopener">查看 →</a>' : "");

    // 编辑
    item.querySelector(".project-edit-btn").addEventListener("click", function () {
      showProjectModal(p);
    });
    // 删除
    item.querySelector(".project-del-btn").addEventListener("click", function () {
      if (confirm("确定要删除项目「" + p.name + "」吗？")) {
        deleteProject(p.id);
        renderProjectList();
      }
    });

    container.appendChild(item);
  });

  container.appendChild(addBtn);
}

// 项目模态框（null = 新建，传入对象 = 编辑）
function showProjectModal(project) {
  var isEdit = !!project;

  var backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.id = "projectModal";

  var card = document.createElement("div");
  card.className = "modal-card";

  card.innerHTML =
    "<h3>" + (isEdit ? "编辑项目" : "添加项目") + "</h3>" +
    '<input type="hidden" id="projectModalId" value="' + (isEdit ? project.id : "") + '">' +
    '<div class="modal-field">' +
      "<label>项目名称</label>" +
      '<input type="text" id="projectModalName" value="' + escapeHtml(isEdit ? project.name : "") + '">' +
    "</div>" +
    '<div class="modal-field">' +
      "<label>简介</label>" +
      '<textarea id="projectModalDesc" rows="3">' + escapeHtml(isEdit ? project.desc : "") + "</textarea>" +
    "</div>" +
    '<div class="modal-field">' +
      "<label>链接</label>" +
      '<input type="url" id="projectModalLink" value="' + escapeHtml(isEdit ? project.link : "") + '" placeholder="https://...">' +
    "</div>" +
    '<div class="modal-actions">' +
      '<button type="button" class="btn btn-sm" id="projectModalCancel">取消</button>' +
      '<button type="button" class="btn btn-primary btn-sm" id="projectModalSave">保存</button>' +
    "</div>";

  backdrop.appendChild(card);
  document.body.appendChild(backdrop);

  backdrop.addEventListener("click", function (e) { if (e.target === backdrop) hideProjectModal(); });

  document.getElementById("projectModalCancel").addEventListener("click", hideProjectModal);

  document.getElementById("projectModalSave").addEventListener("click", function () {
    var name = document.getElementById("projectModalName").value.trim();
    var desc = document.getElementById("projectModalDesc").value.trim();
    var link = document.getElementById("projectModalLink").value.trim();
    var id = document.getElementById("projectModalId").value;

    if (!name) { alert("请输入项目名称。"); return; }
    if (id) { updateProject(id, name, desc, link); }
    else    { createProject(name, desc, link); }
    hideProjectModal();
    renderProjectList();
  });

  function onEsc(e) { if (e.key === "Escape") { hideProjectModal(); document.removeEventListener("keydown", onEsc); } }
  document.addEventListener("keydown", onEsc);
}

function hideProjectModal() {
  var modal = document.getElementById("projectModal");
  if (modal) modal.remove();
}

function renderInfo() {
  var container = document.getElementById("infoContent");
  if (!container) return;
  var p = getProfile();
  var avatarBlock = p.avatar
    ? '<img class="info-avatar-img" src="' + escapeHtml(p.avatar) + '" alt="' + escapeHtml(p.name) + '">'
    : '<div class="avatar-placeholder">👤</div>';
  container.innerHTML =
    '<div class="info-section avatar-row">' +
      avatarBlock +
      "<div>" +
        "<h3>" + escapeHtml(p.name) + "</h3>" +
        "<p>" + escapeHtml(p.bio) + "</p>" +
        (p.location
          ? '<p class="info-detail-line">📍 ' + escapeHtml(p.location) + "</p>"
          : "") +
      "</div>" +
    "</div>" +
    '<div class="info-section">' +
      "<h3>联系方式</h3>" +
      '<ul class="contact-list">' +
        '<li>📧 邮箱：<a href="mailto:' + escapeHtml(p.email) + '">' + escapeHtml(p.email) + "</a></li>" +
        (p.github
          ? '<li>🔗 GitHub：<a href="' + escapeHtml(p.github) + '" target="_blank" rel="noopener">' + escapeHtml(p.github) + "</a></li>"
          : "") +
        (p.location
          ? "<li>📍 " + escapeHtml(p.location) + "</li>"
          : "") +
      "</ul>" +
    "</div>";
}

// =============================================
//  渲染 — 文章详情页
// =============================================

function renderPostDetail() {
  var container = document.getElementById("postDetail");
  if (!container) return;

  var urlParams = new URLSearchParams(window.location.search);
  var postId = urlParams.get("id");
  if (!postId) {
    container.innerHTML =
      '<div class="empty-state"><p>文章不存在。</p>' +
      '<a href="index.html" class="btn btn-primary">返回主页</a></div>';
    return;
  }

  var post = getPost(postId);
  if (!post) {
    container.innerHTML =
      '<div class="empty-state"><p>文章不存在或已被删除。</p>' +
      '<a href="index.html" class="btn btn-primary">返回主页</a></div>';
    return;
  }

  document.title = post.title + " - 我的博客";

  container.innerHTML =
    '<header class="post-detail-header">' +
      '<h1 class="post-detail-title">' + escapeHtml(post.title) + "</h1>" +
      '<div class="post-detail-meta">' +
        '<time class="post-detail-date">' + formatDate(post.createdAt) + "</time>" +
        '<span class="post-detail-sep">·</span>' +
        '<span class="post-detail-tags">' +
          post.tags.map(function (tag) {
            return '<span class="post-tag">#' + escapeHtml(tag) + "</span>";
          }).join(" ") +
        "</span>" +
      "</div>" +
    "</header>" +
    '<div class="post-detail-content post-content">' + marked.parse(post.content) + "</div>" +
    '<footer class="post-detail-footer">' +
      '<a href="editor.html?id=' + post.id + '" class="btn btn-sm">✏️ 编辑</a>' +
      '<button class="btn btn-danger btn-sm" id="btnDetailDelete">🗑 删除</button>' +
    "</footer>";

  // 删除按钮
  var delBtn = document.getElementById("btnDetailDelete");
  if (delBtn) {
    delBtn.addEventListener("click", function () {
      if (confirm("确定要删除这篇文章吗？")) {
        deletePost(postId);
        window.location.href = "index.html";
      }
    });
  }
}

// =============================================
//  路由分发
// =============================================

(function init() {
  var path = window.location.pathname;

  if (path.endsWith("index.html") || path === "/" || path.endsWith("/")) {
    renderSidebar();
    renderPostList();
  } else if (path.endsWith("post.html")) {
    renderPostDetail();
  } else if (path.endsWith("editor.html")) {
    renderEditor();
  } else if (path.endsWith("projects.html")) {
    renderProjectList();
  } else if (path.endsWith("info.html")) {
    renderInfo();
  }
})();
