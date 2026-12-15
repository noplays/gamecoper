# 上传 GitHub，不自动发布网站

维护现有项目时，优先克隆目标仓库、开分支并提交 PR。只有新建且完全空白的仓库才使用首次导入步骤。确认可见范围；如有不宜公开的材料，先停下核对。无需 Copilot，也不要把令牌写进地址、文件或提交信息。

## Windows：导入一个空仓库

在 GitHub [新建仓库](https://github.com/new)，不要预先生成 README、许可或忽略文件。解压 ZIP 后，在能看到 `README.md`、`package.json`、`web` 和 `.github` 的这一层打开 PowerShell。将下方地址中的 OWNER 和 REPO 替换为实际值。使用 Git 自带的账户授权流程。

```powershell
node scripts/test.mjs --all
git init -b main
git add .gitattributes .gitignore .github README.md artwork docs package.json products.json scripts tests web
git diff --cached --stat
git commit -m "Import game catalog and regression workflow"
git remote add origin https://github.com/OWNER/REPO.git
git push -u origin main
```

推送前停止检查暂存清单，尤其是 `.github/workflows/verify.yml`。若缺少工作流写权限，请让仓库管理员核准，勿绕过授权。浏览器上传时应把**解压后的内容**放到仓库根目录，不要上传 ZIP 代替源码，不要多套一层文件夹。网页上传可能遗漏点文件，优先使用 Git；可参阅[官方项目上传说明](https://docs.github.com/en/get-started/start-your-journey/creating-a-repository-for-your-project-on-github)。

若另有 Git bundle，直接还原提交，无需重新初始化或再次提交：

```powershell
git clone -b main .\harbor-games-v1.0.0.bundle gamecoper
cd gamecoper
node scripts/test.mjs --all
git remote set-url origin https://github.com/OWNER/REPO.git
git push -u origin main
```

## 已有仓库

```powershell
git clone https://github.com/OWNER/REPO.git
cd REPO
git switch -c feature/harbor-games
```

将本次改动逐项合入；不要覆盖原有说明、许可证和工作流，不复制 `.git`。更新现有项目时只加入所需差异。若是别的应用，建议另建独立仓库，以免根目录冲突。检查后再推送新分支：

```powershell
node scripts/test.mjs --all
git status --short
git add -p
git diff --cached --stat
git commit -m "Update games and regression cases"
git push -u origin feature/harbor-games
```

`git add -p` 不会自动选择未跟踪的新文件，须按文件名补充 `git add`。在 GitHub 对该分支创建 PR。遇到远端已有其他提交，先取回核对，禁止强推覆盖。

## 可选：只发布静态内容

**公开仓库与发布网站是两个动作。** 当前 CI 只有读取权限，运行校验和回归，不会发布。GitHub Pages 的适用范围取决于方案及组织设置，私有仓库也不保证站点私密。确认内容可公开后，才考虑启用。[GitHub Pages 官方发布源说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

若安装了 Git subtree，且专用 `gh-pages` 分支没有其他用途，可在工作树干净、当前提交已验收后运行：

```sh
git subtree push --prefix web origin gh-pages
```

然后在仓库 **Settings → Pages → Deploy from a branch** 中选 `gh-pages` 的 `/(root)`，不要选择主分支根目录或本项目的文档目录。以设置页实际提供的站点地址为准，检查九款入口和封面。再次更新站点需单独推送该发布分支。
