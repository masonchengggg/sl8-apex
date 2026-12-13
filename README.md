# SL8 / APEX
[训练台](https://masonchengggg.github.io/sl8-apex/) · 52 周公路车计划。公开界面使用示例参数，支持 Intervals.icu 直连、AES-256-GCM 快照、本页 FIT 会话及健康日报导入。不会把输入的 API Key 写入存储或上传 GitHub。请仅在自己信任的设备上使用私人链接，不要分享解锁码。

使用 Python 3 运行 python3 -m http.server 8745 --bind 127.0.0.1，打开 http://127.0.0.1:8745/ 。用 Node 20+ 运行 node test.mjs。无需构建。字体 Barlow Condensed 的授权见 OFL.txt。

## 个人设备

首次使用私人二维码或在「解锁数据」中输入私人解锁码。刷新同一标签页可恢复。点「记住此设备」并确认后，同一浏览器配置可直接用站点地址进入。其他设备或独立浏览器需各自授权。公用设备不要记住。数据中心的「退出并忘记此设备」撤销本浏览器授权，不会使已有私人二维码失效。

默认使用标签页会话存储保留解锁信息或直连摘要。选择记住时，浏览器在 IndexedDB 保存不可导出的解密密钥。不要把此站点和不可信脚本放在同一域名。浏览器清理网站数据后需重新授权。没有解锁时只提供示例计划。

云端工作流每天北京时间 08:17、14:17、22:17 计划刷新，可能延迟。在 GitHub Actions 中可手动运行 Refresh encrypted training data。sync 分支的 latest.bin 只包含加密摘要。网页加载时同时读取基础快照和定时摘要，保留基础快照的 FIT；远端不可用时可回退基础快照。页面内的临时调整与文件不会上传。工作流使用单独的 GitHub Actions Secrets，前端不写入 API Key。
