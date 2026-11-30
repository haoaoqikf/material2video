# 英伟达｜风格与资料研究

下文的 `outputs/` 路径指原作品的历史证据，保存在本地原工程。示例复现结果见[验证记录](VERIFICATION.md)。

## 从现有项目到本片

| 实际观察 | 对本片的设计决定 |
| --- | --- |
| 《中美上市公司市值前十》已批准静帧在近黑底上用两张深色卡和银色内缘突出榜首，下面保留细线列表。观察原图及缩图后，取克制的边缘反光、固定数位和留给手机界面的背景空间。 | 单公司双指标排成两段，直接用稳定左边线、金额字阶和标记形状建立主次。 |
| 《苹果投资走势》从早期低点切回全程的放大帧，铜橙定位和 2009.01.20 的读数保持，时间范围变了也认得同一个点。 | 本片的季度柱与市值线按同一个日历横坐标推进。需要放大 2026 年秋时，两张图同步换横轴，保留进入镜头的日期和点位。 |
| [复利 40 年](https://github.com/haoaoqikf/material2video/blob/v0.1.0/examples/data-evolution/compound-after-20/DESIGN.md)用同底线增长的年度柱保留时间身份，柱顶高光随数值高度。 | 绿色只用到真实数据的柱体。业务解释让已有柱在原位分出数据中心份额，使观众一直认得总额。 |
| [全球市值前十](https://github.com/haoaoqikf/material2video/blob/v0.1.0/examples/data-evolution/global-market-cap-race-portrait/RESEARCH.md)的名单使用同一套本地月度快照驱动日期、值和顺序。 | 从该项目采用已有的 NVIDIA 历史快照。画面不借用其榜首卡和赛跑动作，数据日期与几何由同一份本地副本生成。 |

## 外部风格

- **揭示顺序。** 仓库绑定的 Apple 发布会持续性能段在 17:31–17:49 由解释结构切入多项对比，约 17:45 转为独立黑底数据页。实际全屏帧里，名称贴着各自的横条，较亮的银蓝色突出当前产品，另外两条降低亮度。原理演示和数字对比各有观看时间。本片用于营收跃升的讲解，先把季度变化显示清楚，再从关键柱中揭示业务构成。[Apple 发布会 17:31](https://www.youtube.com/watch?v=39BalPDuTo0&t=1051s)
- **图表的留白。** Apple WWDC 的图表段在 04:35、04:54 和 05:09 抽帧。图框和标签先说明横纵关系，同色点列随后承担变化。本片沿用少量网格和稳定构图，使用柱、线和标签同时区分指标。[Apple《Design an effective chart》](https://developer.apple.com/videos/play/wwdc2022/110340/?time=275)
- **英伟达的识别色。** FY2027 Q3 官方演示的营收页以灰色、亮绿柱和共同零线对照 570 亿与 1158 亿美元。本片把这组表现迁移到最新季度的聚焦，历史柱压低亮度，市场折线用冷银保留另一套视觉身份。[NVIDIA 季度演示](https://investor.nvidia.com/files/doc_financials/2027/Q327/NVDA-F3Q27-Quarterly-Presentation.pdf#page=3)

纸面编辑风能够提供清楚的轴和时间断点，暗场财经舞台能够提供一眼可读的金额与反光层次。样品以暗场为底，沿用纸面编辑风的对齐和阅读顺序。背景的封装边缘只起定主题与聚焦作用，亮度低于标题和数据。

## 本地数据与实现

- [季度营收](scenes/revenue-quarters.json)保留 16 个财季的原始百万美元读数，来自 NVIDIA 财报。按季度末的自然日期放柱，显示为亿美元。[2024 财年前半期](https://investor.nvidia.com/files/doc_financials/2024/Q2FY24/Rev_by_Mkt_Qtrly_Trend_Q224.pdf) · [2024 财年年报数字](https://investor.nvidia.com/news/press-release-details/2024/NVIDIA-Announces-Financial-Results-for-Fourth-Quarter-and-Fiscal-2024/) · [2025 财年第四季](https://investor.nvidia.com/news/press-release-details/2025/NVIDIA-Announces-Financial-Results-for-Fourth-Quarter-and-Fiscal-2025/default.aspx) · [2026 财年第四季](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Fourth-Quarter-and-Fiscal-2026/) · [2027 财年第二季](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Second-Quarter-Fiscal-2027/) · [2027 财年第三季](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/supplementalfinancialinfor.htm)
- [市值快照](scenes/market-snapshots.json)的 47 个快照从[仓库原始样例](https://github.com/haoaoqikf/material2video/blob/v0.1.0/examples/data-evolution/global-market-cap-race-portrait/scenes/market-cap-history.json)提取，保留源日期与原有精度。11 月 27 日另取 YCharts 3.634 万亿美元，并用 Stock Analysis 同日收盘摘要交叉核对到两位小数。样品折线连接可见样本。[主数据源](https://companiesmarketcap.com/nvidia/marketcap/) · [11 月 27 日](https://ycharts.com/companies/NVDA/market_cap) · [交叉来源](https://stockanalysis.com/stocks/nvda/market-cap/)
- 看过共享 chart-geometry 和苹果走势的共用坐标做法。这个静态场景只需按日期映射矩形和连接实际点列，用作品内一个 React 场景、SVG 几何和 CSS 背景即可。沿用模板字体与采集宿主，样品运行时读取本地数组，无联网、外部素材或新增依赖。下一阶段的逐时揭示沿同一个日期位置裁剪，并用受控时钟驱动。

## 工程核验

材料校验、TypeScript 检查与构建通过，Chromium 原生预览在两个尺寸下显示 16 根营收柱、48 个市值点和两套已加载的登记字体。核对三个完整财年的季度营收总和与公开年报一致。样品只在首次渲染遍历两组小型本地序列，当前逻辑无网络请求，采集约 9 秒。共享模板和已有作品没有修改。根仓库按既定作品目录排除规则管理，本片文件随独立工程保留。

样品代码质量自评 92/100。扣分项为静态场景依赖固定的本地资料范围，任意时间区间与逐交易日数据仍需在正式版验证。构建给出模板播放器的大包提示，样品沿用模板现有依赖。

## 无旁白修订

本轮根据无旁白要求改用上下双图与同步日期导线。代表场景沿用原生网页宿主、字体和已核验本地数据，复用原场景的日期映射和柱／线逻辑。以固定纵轴配合真实日期揭示，使用 SVG 裁剪与受控场景时钟。每帧仅计算两个季度和六个市值快照，背景不随帧变化。整个章节按 44 秒规划，日期刻度与比率来源见[修订方案](DESIGN.md)。

### 本轮技术检查

样片为 1080 × 1920、30 fps、315 帧、10.5 秒，共一个视频流。已完整解码并按时间查看八个代表帧。量测绿柱在新财季处从零长出，至第 141 帧后在市值变化期间保持相同面积。末段画面稳定。TypeScript、资料链接、上季涨幅、两个业务占比和三个收盘点均核对通过。作品专属场景未增加外部依赖，渲染只读取本地资料。样品代码质量自评 91/100，扣分主要来自刻意只覆盖一个观察窗口，以及成片的图轴放大和柱体拆分待验证。

## 上市以来的立体方案

复核《复利 40 年》实际成片 28.5 秒及 36.5 秒的抽帧。年度柱正面有透明反射，薄侧面与底线提供共同方向，柱高的读数仍是主要信息。双塔结尾加强脚下的接触光，光的位置与柱脚一致。采用这两种光影职责和保留柱身份的手法，复用前一版英伟达绿色和双轨日期映射。选用作品内 SVG 实绘三个柱面、台面以及银线的可见厚度，易于同一时钟复现。后续若提升到真实路径追踪，另评估参考片所用引擎与竖屏小尺寸的采集成本。[参考项目研究](https://github.com/haoaoqikf/material2video/blob/v0.1.0/examples/data-evolution/compound-after-20/RESEARCH.md) · [设计方案](DESIGN.md)

[样片历史锚点](scenes/listed-history.json)为上市时点、少数有原始财报佐证的早期和中期营收锚点、后期近四季金额与 1999–2022 年末市值。1999 年上市首个市值口径据 Stock Analysis 列出的历史起值约 5.63 亿美元，其余早期市值源以 CompaniesMarketCap 年末表为主。年末日期放在自然年末。2023 年起复用[已核验市场快照](scenes/market-snapshots.json)。营收锚点取 SEC 2003、2017、2018、2023 和 2026 财年报告及 2027 财年财报。过渡动画用相邻值线性连接，不额外引入拟造波动。[上市起值](https://stockanalysis.com/stocks/nvda/market-cap/) · [年末市值](https://companiesmarketcap.com/nvidia/marketcap/) · [早期 10-K](https://www.sec.gov/Archives/edgar/data/1045810/000104596903001196/d10k.htm) · [中期 10-K](https://www.sec.gov/Archives/edgar/data/1045810/000104581018000010/nvda-2018x10k.htm) · [2023 财年 10-K](https://www.sec.gov/Archives/edgar/data/1045810/000104581023000017/nvda-20230129.htm) · [2026 财年年报](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm)

### 立体样片的技术检查

完成 1080 × 1920、30 fps、315 帧、10.5 秒静音采集。顺序核看上市、早期高低点、2022–2023 量级迁移与 2026 年收尾，并完整解码。对四个区域分别量测，两个数字、绿色柱形和市值轨迹都在推进段变化。上市日短停和末段读数停留稳定。TypeScript、材料校验、锚点顺序、首尾读数、近四季算式与本地链接通过。

本次把渲染中的模糊滤镜换为受控渐变和多层描边，保留接触光、正侧面与轨迹厚度，缩短重复截图的负担。实际画面沿用本地 SVG 与受控时钟，无直接新增依赖，逻辑只作用于作品样片。样片代码质量自评 91/100。扣分项主要是早期财报和市值的样本稀疏，以及完整版扩轴和长期数据覆盖尚需完整过程验证。

## Apple 风格复核与精简试制

早期方案及其原生入口见[开场试制](design/trials/opening.md)、[静音双图试制](design/trials/silent-window.md)及[立体方案](design/trials/glass-history.md)。

先对照上一版的早期与终点帧。标题、标的英文字、当前日期、年份范围和底部解释同时出现，水平方向已有共用年份却再写「两图共用日期轴」。各图的纵轴动态上限以较高对比显示，读数的小数在连动时还会吸走视线。下层折线向右下出侧面，上层绿色柱向右上出顶面。两层台面也都占明显高度，发光面积和接触反光较大。由于整段 27 年同框，早期柱形尤其容易压成地面纹理。具体修订见[总设计](DESIGN.md)。

- 重新核看 Apple 发布会持续性能段 17:31–17:49。显示器转入全屏数据后，黑底在四周让出空间，项目名紧贴对应线条，主色跟着重点。采用其稳定的对齐与分时交付信息的节奏，把素材层次压回数据之下。[Apple 发布会](https://www.youtube.com/watch?v=39BalPDuTo0&t=1051s)
- 重新核看 WWDC 04:35–05:09 的实际抽帧。坐标框先建立关系，随后点列出现，让轻图框保持次要。HIG 图表指南按信息目标选择柱、线，推荐易识别刻度和适当弱化网格。采用零线、一个轮廓上界和低对比中线，删掉额外轴标题。[WWDC 图表案例](https://developer.apple.com/videos/play/wwdc2022/110340/?time=275) · [Apple 图表指南](https://developer.apple.com/design/human-interface-guidelines/charts)
- 核对 Apple 排版的层级建议以及 MacBook Pro 性能页的测试结构。测试组共享型号阅读顺序，指标及数值明示当下的比较。采用同一版式跨年代切换，两个指标依靠形状和标题区分，主文字按同一字号和层级显示。[Apple 排版指南](https://developer.apple.com/design/human-interface-guidelines/typography) · [MacBook Pro 性能页](https://www.apple.com/macbook-pro/proled-xdr-display/)
- 对照《复利 40 年》年度柱与双塔实际取帧。年度柱最关键的是零线、稳定的角度与可见的柱侧，双塔近景才需要较强反光。本片的持续图表采用前者的结构，通过共享的浅透视和相近的反光方向获得体积。[参考项目总设计](https://github.com/haoaoqikf/material2video/blob/v0.1.0/examples/data-evolution/compound-after-20/DESIGN.md)

复用作品内的同日映射、SVG 实绘与本地数据，立体深度源于正面、侧面与共用偏移。两张预览分别截取 1999–2003 年和 2023–2026 年。近期展示按季度滚动加总，补用已核对的 2023 财年前三季度作为窗口开头的加总输入。最新点取已核对累计口径，显示到整数亿美元。静帧保留量级、时间与数据可追溯关系。[NVIDIA 季度营收](https://investor.nvidia.com/files/doc_financials/2024/Q2FY24/Rev_by_Mkt_Qtrly_Trend_Q224.pdf)

### 精简试制技术检查

原生静态采集为 1080 × 1920。两张实绘帧只使用本地锚点、已注册字体和 SVG，采集通过受控时间切到早期与近期两个窗口。TypeScript、材料校验、16 个滚动观察点及四个完整财年合计、文档相对链接检查均通过。每张图仅处理当前日期窗里小批量数据，布局切换没有额外依赖。样品代码质量自评 92/100。剩余验证集中在正式片的连续换窗、长区间数据覆盖、插值读数和阅读停留。

### 动态样片技术检查

沿用精简版场景与字体，新增片段日期映射及相邻读数插值。采集 1080 × 1920、30 fps、315 帧，成品时长 10.5 秒，只有视频流。核对上市日、4 秒切段、最近窗口的回落与回升、两处数字和几何的共同变化。完整解码通过，末帧保持稳定。无新增前端依赖，类型检查、材料校验及时间映射断言通过。样片代码质量自评 93/100，主要余量是完整版的逐年代过渡、资料密度和跨窗口阅读时间。样片相关内容留在作品目录中。

## 完整版数据与验证范围

- 近四季营收使用合并报表口径。1999 至 2026 的 28 个完整财年都有实际年报观测，其他锚点由可核验的季度合计或同财政区间累计额推得，共 80 条。早期财年日期与千美元精度据 SEC 10-K，2015 年后年报与历史季报从 SEC Company Facts 取数。2022 年内补用英伟达财报的明确季度金额，2023 年起使用已核验季度表，最后一笔 3618.08 亿美元以 FY2027 前三季加 FY2026 第四季度计算。[2003 年报](https://www.sec.gov/Archives/edgar/data/1045810/000104596903001196/d10k.htm) · [2005 年报](https://www.sec.gov/Archives/edgar/data/1045810/000104581005000008/annualreport.htm) · [2009 年报](https://www.sec.gov/Archives/edgar/data/1045810/000104581009000013/fy2009form10k.htm) · [2014 年报](https://www.sec.gov/Archives/edgar/data/1045810/000104581014000030/nvda-2014x10k.htm) · [SEC XBRL 数据](https://data.sec.gov/api/xbrl/companyfacts/CIK0001045810.json) · [2022 财年季度序列](https://investor.nvidia.com/files/doc_financials/2022/q4/Rev_by_Mkt_Qtrly_Trend_Q422.pdf) · [FY2027 三季度累计](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/supplementalfinancialinfor.htm)
- 市值使用 727 个有日期的历史观测，从 1999 年 1 月 22 日到 2026 年 11 月 27 日。保留 CompaniesMarketCap 图表的月度、周度等观察日期，并以已核验的同源月末与近期正式收盘点补充。数据商按期间展示的日期可能落在周末，画面推进中通常显示到月份。在相邻观测之间使用线性过渡，所有趋势仍锚定原始观测值。最终 3.634 万亿美元显示为 3.63 万亿美元。[早期首值及终点](https://stockanalysis.com/stocks/nvda/market-cap/) · [完整市值曲线](https://cdn.companiesmarketcap.com/nvidia/marketcap/) · [11 月 27 日终值](https://ycharts.com/companies/NVDA/market_cap)
- [构建脚本](scripts/build-history-data.py)只读取已冻结的本地资料，输出[两条渲染数据序列](scenes/history-film-data.json)。原始快照 SEC Company Facts 的 SHA-256 为 `19ef503a5770f5660964b3c3aea6937579d9b359da344afe6a9adf59c63d26ff`，市值图表源 HTML 的 SHA-256 为 `97d221e110e05873b7e3c93a9e4d4e123bc9566d4acf2534e086cb3a36e957ec`，示例保存从该页面原样提取的观测数组，JSON SHA-256 为 `8c00081925eebff9707f4cdfc223a9f3be9e0bb9895f00c83fa5a36913358ae6`，生成数据 SHA-256 为 `c64c8916d1d25eed8ba9172f15c9f2e88cc9e9a16774d0a2a21996222e1d8f66`。[SEC 快照](assets/sources/sec-nvda-companyfacts.json) · [市值快照](assets/sources/companiesmarketcap-nvda.json)
- 对时间模型检查了 1,800 帧，确认覆盖全部 28 个自然年份与 335 个月份、日期与视窗不倒退、图形没有被纵轴上界裁切、首尾日期正确、定格段保持一致。材料校验和 TypeScript 检查通过。渲染只读取本地序列，通过范围裁剪保持每帧绘制规模接近四至五年的观测数量。

### 完整版技术验证与代码复核

- 成片完整解码为 1,800 帧，1080 × 1920、30 fps、60 秒、一个 H.264 视频流，静音由容器无音频流确认。技术 QA 通过，未标记黑场或突变候选。顺序抽查 28 帧并量测 7 个区间，两组数字和图形均有变化，尾部定格稳定。技术 QA（`outputs/qa.json`） · 整片复核记录（`outputs/history-whole-film-review.json`）
- 复用现有场景宿主、采集与图表组件。正式版增加作品内独立时间模型、可重建的数据文件与折线／柱落点的联动，无新增依赖。上市日首个营收锚点尚未到达，显示破折号。逐帧计算按日期查询、绘制限于视窗内，核验全部时序及可见量程。初版 Windows 采集恢复时复用 59 个实际有效分块，只补采 1 个分块，重新解码各块并核对 59 对边界，最小 PSNR 为 95.5 dB。[时间模型](scenes/keynote-history-film.ts) · 分块核验（`outputs/history-render-recovery/recovery-proof.json`）
- 代码质量自评 92/100。早期营收间隔最长接近一年，市值历史观察频率不一，过渡只适合表达采样支持的趋势。时间分段和量程属于本片编排参数，当前验证覆盖本片，未做跨作品渲染基准。日期模型和数据构建断言、材料校验、TypeScript 检查和正式媒体核查通过。作品源文件按仓库规则保存在作品目录中。



首轮正式复核在第 1390 帧发现换尺度期间两图的纵轴上限偏暗，手机宽度下难以辨认。取消上限淡出，适当提高该刻度字号和对比度，并按当前量纲限制小数位，避免过渡数值拉长。图表共用的日期与纵轴连续变化逻辑保留。第二轮用每 90 帧一个采集分块减少浏览器启动次数，保留每块的四次时序复算和边界核验。原盲审（`outputs/independent-notes/a1d03fdf83374da79daab08aeb19240d-blind-report.json`） · 原对照（`outputs/independent-notes/1e556023a3844e40a9c4ae605e971b50-consistency-report.json`）

## 三次拉远修订的实现复核

三个机位范围由同一时间模型给出，营收与市值各计算一次当期序列，各自复用同一份结果作图和读数。年度数据由冻结序列中的财年结日识别，缩放的短段不重算历史事实。最后两周的位置映射保持双图一致，每个分段内按实际日期成比例。年度刻度在视野增宽时逐步收疏。首次成片的独立对照定位了全景右端低点与收盘端点叠压，随后用共用的末两周展开重新验证。问题证据（`outputs/independent-notes/df493bf156d645b0b1fd210496645832-consistency-report.json`）

代码质量自评 93/100。时间模型逐帧检查 1,800 帧覆盖 335 个月及三次拉远，验证图形量程、片尾四秒和末两周标记间距。TypeScript、作品材料与原生确定性采集合成通过。片尾 11 月的窄段采用分段横轴，幅度按各图纵轴读取。代码只针对当前作品的节奏和数据，不新增运行时依赖或跨作品契约。未来同类数据的更改需按实际年份和量级复核这些编排参数。

原作品交付成片 SHA-256 为 `e152fccdf29e8b421086c7c91b23a5f048954580377b26fa5e430519942a79a6`。完整解码 1,800 帧，分辨率 1080 × 1920，30 fps，共一个视频流。结尾 120 帧稳定停留。 当前整片复核（`outputs/history-panorama-whole-review.json`） · 媒体量测（`outputs/history-panorama-check.json`）
