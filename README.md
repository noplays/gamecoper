# 雾港游戏社 · Gamecoper

九款浏览器游戏，一套从设计、试玩到回归和交付的制作流程。游戏和封面都在本地，离线可玩，不需要账号、API 密钥、Copilot 或第三方运行库。

## 开始玩

下载并解压完整项目，打开 [web/index.html](web/index.html)，点击海报进入游戏。GitHub 文件页展示的是源码。要稳定保留进度，推荐在项目根目录用 Node.js 24 启动本地服务：

```sh
node scripts/serve.mjs
```

浏览器打开 **http://127.0.0.1:4173/**，按 Ctrl+C 停止。端口占用时可改用 `node scripts/serve.mjs 4174`。换地址、端口、设备或浏览器不会带走旧存档。

| 游戏 | 核心玩法 | 内容 |
| --- | --- | --- |
| [黑潮印务](web/games/press.html) | 卡牌、印版排序 | 8 期 24 轮 |
| [潮闸守夜](web/games/tidal.html) | 五路布防、联闸调水 | 5 港 15 关 |
| [赤砂熔舱](web/games/arena.html) | 机甲生存、六槽配装 | 3 机体 12 波 |
| [雨核遗城](web/games/rain.html) | 能力解锁、区域折返 | 12 街区，双结局 |
| [悬风货港](web/games/sling.html) | 弹射、风力与坍塌 | 12 关 34 锁 |
| [浮石灯塔](web/games/voxel.html) | 第一人称搭建 | 3 座浮岛 |
| [逆潮邮差](web/games/platform.html) | 跳跃、八向冲刺 | 9 站与隐藏夜航 |
| [溯光特快](web/games/rail.html) | 三轨跑酷 | 3 线、双速和无尽 |
| [千折夜渡](web/games/slice.html) | 划线、避开墨印 | 6 章 101 波 |

## 开发与验收

```sh
node scripts/check.mjs       # 目录、哈希、资源、脚本语法、路由
node scripts/test.mjs        # 上述检查 + 10 套离线回归
node scripts/test.mjs --all  # 再穷举 2,598,960 种五张牌组合
```

无需 `npm install`。等价命令是 `npm start`、`npm run check`、`npm test` 和 `npm run test:all`。回归脚本读取实际游戏源码；脚本跑通不等于玩家实测通关。

- [操作与验收示例](docs/PLAY.md) · [制作流程与新作接入](docs/WORKFLOW.md) · [发版清单](docs/RELEASE.md)
- [上传 GitHub 与可选 Pages](docs/GITHUB.md) · [文件、版本与 SHA-256](products.json) · [素材与授权说明](docs/PROVENANCE.md)

仓库公开可见不等于授予开源或商业使用许可。当前没有选择开源许可证。仓库中的工作流只做检查，不部署网站。
