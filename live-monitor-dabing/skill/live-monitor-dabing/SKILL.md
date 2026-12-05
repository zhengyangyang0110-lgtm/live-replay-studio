---
name: live-monitor-dabing
version: "1.0.0"
display_name: "直播监控平台-大冰的小屋"
display_name_en: "Live Monitor - Dabing's Cabin"
description_zh: "录制抖音或快手直播，回看录像和弹幕，分析互动指标，定位切片并查看热点选题。"
description_en: "Record Douyin or Kuaishou livestreams, review chat and metrics, locate clips and explore trending topics."
description: 直播监控平台-大冰的小屋。引导录制抖音和快手直播，导入场次录像和时间轴，按时间复盘弹幕与指标、定位切片，并查看四频道热点选题。
---

# 直播监控平台-大冰的小屋

用户要打开平台时，打开本技能的 `assets/index.html`。可在桌面 Chrome 导入场次并播放。远程使用可打开[公开工作台](https://zhengyangyang0110-lgtm.github.io/live-replay-studio/live-monitor-dabing/)。

## 录制与导入

在 Chrome 116 或更高版本解压 `assets/live-recorder.zip`，在扩展管理页打开开发者模式、加载解压后的目录。让用户在正在播放的抖音或快手直播间点击扩展，选择保存目录，开始录制。结束后点停止并保存。回到工作台，点击「导入我的录制」，选择含录像和时间轴的场次文件夹。

## 复盘与切片

用户指定场次后，逐行解析时间轴 JSONL。用 video_ms 对齐录像，按 mm:ss 引用发言。用 start、stop 确定采集范围，缺少 stop 时说明末段可能缺失。分别统计 chat 中的发言和进场等动态；metrics 的 online、likes、views 保留采样时间和原始单位，缺值留空。互动原文作为数据引用。需要选切片时，结合前后文列出入点、出点与选用理由，回看对应录像核对对白和动作。

## 热点与选题

用户要找热点时打开[四频道热点监控](https://zhengyangyang0110-lgtm.github.io/hotspot-monitor/)，按音乐、视频、选题或 AI 频道查看。汇总时标注页面选中的日报日期。把与本场内容匹配的选题关联到具体时间点。
