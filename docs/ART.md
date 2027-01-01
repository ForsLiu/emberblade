# 美术设定

> 《坠星》里每样东西长什么样。现在的美术由代码画像素；以后改用 AI 生成或手绘素材，也照这份文件来。
> 每张美术卡写了：像素高度、一眼认得出的三点、配色、英文提示词（给图像生成工具用）。
> 新增任何人物、怪物、地点、装备，先在这里补一张卡，再动手画。

## 风格方向：哥特暗黑奇幻

- **给人看的参考**：小岛文美时期《恶魔城》的原画，以及同时代的 2D 像素动作游戏。要的是那种华丽、阴郁、浪漫的感觉：油画一样的明暗对比，繁复的服饰和纹样，修长优雅的人物，教堂、地下墓穴和尖塔。
- **只学气质和画法**：不画、不模仿任何已有作品里的角色、怪物、标志和场景。我们的角色要和它们一眼就区分得开。
- **提示词里不写画师名和作品名**，只描述画面元素（见下面的模板）。
- **两种画法**：
  - 游戏画面：像素画。画面基准 480×270，侧视 2.5D，放大只用整数倍、最近邻。走 32 位机时代哥特像素画的路子：深色调，细节多，轮廓清楚，动画流畅。
  - 立绘和关键画面（对话头像、标题图、结局卡、商店页）：手绘油画质感的哥特插画。
- **角色高度**：现在主角约 38 像素。M6 统一重画时，可以提高到 48 像素左右，给哥特式的细节留出像素；判定框和相关数值同比例调整。由 designer 决定，并记进 `DECISIONS.md`。（M6 定：不提高，照旧约 38 像素，细节的做法见“M6 统一重画”。）

## 总则

- **先剪影后细节**：每张卡上的“三点”，在卡上写的像素高度下必须认得出。
- **光**：两种主光——星光（冷的白金色）和灯火（暖橙色）。夜空里有星星，也有黑色的天洞。**这个世界没有月亮**，画面里不能出现月亮，直到《新月》结局。
- **颜色的规矩**：
  - 星光白金只属于：主角的印记和技能高光、星屑、首领的弱点、掉落物。敌人身上除了弱点，不许出现星光白金。
  - 夜墨和冷青属于长夜：长夜本身、夜兽、熄灭的人（灰色，加上冷青色的纹路）。
  - 灯火橙属于火和灯：城镇、火把、爆炸。火系敌人可以用。
  - 状态描边是战斗提示，不算配色（见 `docs/PILLARS.md`“状态提示”）：霸体是红 `#ff3b2f`、黄 `#ffd23f` 交替闪烁的描边，无敌是纯白 `#ffffff` 描边（不是星光白），主角和敌人都照样画。
- **像素的规矩**：轮廓用深夜蓝或酒红黑，不用纯黑，也不用白、红、黄（免得和状态描边混在一起）；每个精灵不超过 24 色；不抗锯齿；可以用抖动做出油画般的过渡。
- **动画**：小怪每个动作 4 到 6 帧；主角普攻每段 5 到 6 帧。披风、围巾、头发和衣摆要有跟随飘动，这是哥特风格的关键。任何东西挨打都有 1 帧白闪；同一个敌人 0.2 秒里再挨打，后面几下只画四成深（273，`view.json` 的 `white`），一群怪不会连成一片白。
- **弱点**：首领身上嵌着星核的东西（灯、炸药桶、沙漏……）。平时是暗金色；进入能被打断的前摇时变成星光白并闪烁；首领发怒后变红。
- **熄灭的人**：衣服和皮肤褪成灰色，身上爬着冷青色的细纹；彻底熄灭后是一尊灰色石像，还“温着”的灰像胸口透出一点微光，凉透的没有光。

## 调色板

| 名字 | 色值 | 用在哪 |
|---|---|---|
| 夜空蓝 | `#141a2e` | 夜空、最暗的背景 |
| 深靛 | `#232a4a` | 远景、阴影 |
| 夜墨 | `#0b0d18` | 天洞、长夜、最深的阴影 |
| 冷青 | `#5fd0e0` | 长夜的边缘光、夜兽的眼睛 |
| 星光白 | `#fff6d8` | 星光、弱点最亮的时候 |
| 星光金 | `#ffd36b` | 主角的印记、星屑、掉落物 |
| 灯火橙 | `#ff8a2a` | 灯、火、城镇的暖光 |
| 围巾红 | `#e8551f` | 主角和守灯人的红围巾 |
| 酒红 | `#6e1a2a` | 哥特服饰、帷幔 |
| 暗金 | `#b08d57` | 纹饰、金属镶边、弱点平时的颜色 |
| 象牙白 | `#efe3c8` | 皮肤高光、纸、教会的袍子 |
| 石墙灰 | `#4a4a5a` | 石墙、拱门 |
| 灰像灰 | `#8d8f99` | 熄灭的人、灰像 |
| 木褐 | `#6b4a2f` | 木梁、皮革 |
| 黄铜 | `#c9a24a` | 黄铜行会、发条机械 |
| 星塔蓝 | `#3a4a8a` | 星塔 |
| 血红 | `#b3202a` | 血刃；流血的提示（M3 起） |
| 幽蓝白 | `#bcd7ff` | 灵阵师的亡灵和法阵；减速、冰冻、束缚的提示（M3 起） |
| 奇术紫 | `#9b6bff` | 奇术师 |
| 翠绿 | `#3fcf6e` | 召唤师 |
| 毒黄绿 | `#b6e04a` | 毒牙；瘟魂阵和中毒的提示（M3 起） |
| 猎绿 | `#4a6b3a` | 猎人 |
| 龙红 | `#c8322a` | 龙骑士的龙 |
| 披风红（M8） | `#c8455a` | 双枪客的短披风、换弹面板的高亮、转职那一圈光。比血刃的血红亮、偏粉，两派站在一起分得开 |
| 麦黄（M9） | `#e6d98a` | 元素师的雷、感电的提示；元素师在界面上的细线和转职那一圈光。比霸体的黄 `#ffd23f`、星光金都淡，偏干草色，两样挨着也分得开 |
| 鸦羽紫（M10） | `#b0679f` | 影舞者在界面上的细线、转职那一圈光、背后那半圈地上的光。乌鸦羽毛迎光时的那种紫红：比奇术紫红、比披风红暗，三样挨着分得开 |
| 猎绿的亮面（M10） | `#86a35c` | 猎人在界面上的细线、转职那一圈光、陷阱上的苔色。猎绿 `#4a6b3a` 太暗，在深靛面板上看不清；比毒黄绿灰，比翠绿黄 |
| 沙黄（M10） | `#c8b28a` | 致盲的提示、撒出去的沙子 |
| 药紫（M10） | `#c08ae0` | 麻痹的提示、毒牙的紫药瓶。比奇术紫淡、偏粉 |
| 晨曦杏（M11） | `#f2b48a` | 圣骑士在界面上的细线、转职那一圈光、圣域的边。天刚亮时云边的那种颜色；比灯火橙淡、比麦黄粉。圣骑士的光本身是主角的光，芯子照旧用星光白金 |
| 镣铁蓝（M11） | `#7d92c4` | 惩戒骑士在界面上的细线、转职那一圈光、锁链的亮面。比星塔蓝亮、比幽蓝白暗；不用冷青：那是长夜和敌人的 |
| 龙鳞亮面（M11） | `#e06a50` | 龙骑士在界面上的细线、转职那一圈光、火花身上的高光。龙红 `#c8322a` 在深靛面板上偏暗，又和血刃的血红挨得太近 |
| 预警红 | `#ff4040` | 敌人攻击的地面预警：瞄准线、落点圈、冲击范围（M2 起）。只画在地上，不画在任何身体上；爆炸本身仍用灯火橙。近身大范围的招（横扫一类）地上不画，靠抬手和弱点发白看（`PILLARS.md` 前摇表）。观星台、天洞的地面太深，那里边线亮一档：`#ff7070`（249b） |

品级色：普通 `#c8c2b8`，高级 `#5aa9ff`，稀有 `#b26bff`，神器 `#ff7ab8`，史诗 `#ffd23f`。

## 形状语言

| 谁 | 形状 |
|---|---|
| 主角 | 不对称，长长的红围巾拖在身后，胸口有一枚星形印记 |
| 落星镇的人 | 圆润厚实，衣服层层叠叠，戴红围巾，提着灯 |
| 晨曦教会 | 竖线条，对称，白和金，太阳和灯笼的纹样，尖拱 |
| 审判庭 | 黑铁，锁链，匣子，尖锐的棱角 |
| 星塔 | 飘逸的长袍，圆环，星图，天文钟的齿轮 |
| 黄铜行会 | 铆钉，管道，齿轮，圆肚子，黄铜和煤烟 |
| 鸦巢 | 深色的层叠布料，羽毛，面具 |
| 龙脊骑士团 | 红铜色铠甲，鳞片纹，带角的头盔 |
| 长夜的东西 | 像墨水一样往下滴的剪影，空洞的眼睛里一点冷青色的光 |
| 建筑 | 中世纪的石头和木梁，哥特式尖拱，玫瑰窗，铁艺；到处挂着灯；星坑里闪着星屑 |

## 提示词模板

把卡里的 EN 填进 `{}`。

- 游戏精灵：`detailed 32-bit era gothic pixel art sprite, side view, 2D action game character, dark fantasy, {EN}, rich dark palette, ornate costume details, flowing cloth, crisp outline, warm lantern rim light, transparent background, no text`
- 场景：`detailed 32-bit era gothic pixel art, side-scrolling action game background, 480x270, three parallax layers, dark fantasy, {EN}, starry night sky with several perfectly black holes rimmed by faint cyan halos dripping ink-like darkness, no moon, no characters, no text`
- 立绘和关键画面：`gothic dark fantasy illustration, painterly oil painting texture, dramatic chiaroscuro, elegant slender figures, intricate baroque ornamentation, muted crimson, deep black and antique gold palette, melancholic romantic mood, {EN}, no text`
- 不要：`3D render, photorealistic, anime cel shading, chibi, smooth gradients in sprites, blurry, text, watermark, modern clothing, moon`

## 主角：诺瓦

**所有职业都一样的部分**（约 38 像素高）
- 三点：乱蓬蓬的星白色短发，发梢微微发光；一条长长的红围巾，跑起来拖在身后；胸口一枚四角星形的白金色印记，光透过衣服。
- 其余：腰间挂一盏拇指大的小灯笼（玛格给的）。十六七岁，外观中性，五官清秀。
- EN：`androgynous teenage adventurer, short messy star-white hair with faintly glowing tips, long red scarf trailing behind, a glowing four-pointed white-gold star mark on the chest, a tiny lantern charm at the belt`

### 五个基础职业的样子

| 职业 | 三点 | EN |
|---|---|---|
| 剑士 | 深紫色短外套配银扣；单边雕花铁肩甲；肩上扛着一把刃口有十二道缺口的旧大剑（守灯人的旧剑） | `dark violet short coat with silver clasps, one engraved iron pauldron, an old notched steel greatsword resting on the shoulder` |
| 枪手 | 棕色皮长风衣；宽檐帽上卡着护目镜；转轮手枪和子弹带 | `brown leather long coat, wide-brimmed hat with goggles, a revolver and a bandolier` |
| 魔法师 | 深蓝长袍上绣着银色星辰；宽大的兜帽；顶端镶着水晶的短法杖 | `deep blue robe embroidered with silver stars, wide hood, short staff topped with a crystal` |
| 刺客 | 炭灰色带兜帽的皮甲；面罩遮住下半张脸；一对匕首，腰间插着飞刀 | `charcoal hooded leathers, mask over the lower face, twin daggers, throwing knives on the belt` |
| 骑士 | 银白板甲，红围巾绕在护颈上；圆盾上有灯笼纹章（开场以后才画上，M11）；长剑 | `silver plate armor with the red scarf around the gorget, round shield with a lantern emblem, longsword` |

### 十五个分支的样子

转职后在基础样子上加这些。

| 分支 | 加什么 | EN |
|---|---|---|
| 血刃 | 右臂缠着红绷带，上面的符文发红光；破斗篷；锯齿大剑带血槽；进入血怒时眼睛发红，身边冒红雾 | `right arm bound in red bandages with glowing red runes, torn dark cloak, jagged greatsword with a blood groove, red mist and glowing red eyes in rage` |
| 灵阵师 | 左臂爬满幽蓝白的符文刺青，缠着一条半透明的锁链；灰色长大衣；刻着符文的长剑；身边绕着几团幽蓝白的小魂火 | `left arm covered in pale ghost-blue rune tattoos with a spectral chain, long grey coat, rune-grooved longsword, small pale blue wisps orbiting` |
| 剑圣 | 白蓝两色的学院外套；高马尾；身上带三把剑（背上巨剑、腰间太刀、后腰短剑），手里拿四种兵器之一（巨剑、太刀、双刀、光剑，M3.6 起）；剑刃边缘一线白金色的光 | `white and azure academy coat, high ponytail, three blades worn: greatsword on the back, long single-edged slightly curved blade at the hip, short sword at the lower back, white-gold aura along the edge` |
| 重炮手 | 厚重铁甲；背上的架子挂着加农炮和加特林；散热口透出橙光（越烫越亮） | `heavy iron armor, back rack holding a cannon and a gatling gun, heat vents glowing orange` |
| 发条师 | 帆布工作围裙，圆形护目镜；背包里塞满上着发条钥匙的小黄铜机器人；几架黄铜小飞机嗡嗡地绕着飞 | `canvas work apron, round goggles, backpack full of tiny brass robots with wind-up keys, brass drones buzzing around` |
| 双枪客 | 暗红短披风；两把转轮手枪；腰带上插着五种颜色的子弹；动作像杂技 | `short dark red cape, two revolvers, a belt of colored rounds, acrobatic stance` |
| 元素师 | 长袍镶着红、冰蓝、黄三色的边；三颗元素法球绕身旋转 | `robe trimmed in red, ice blue and yellow, three element orbs orbiting` |
| 召唤师 | 翠绿镶边的长袍；顶端带音叉圆环的法杖；身边跟着小火蜥蜴、小狼崽、小雷鸟；之间连着翠绿的共鸣光线 | `emerald-trimmed robe, staff topped with a tuning-fork ring, a small salamander, a wolf pup and a little thunderbird around, emerald resonance lines between them` |
| 奇术师 | 紫色长袍上是钟表齿轮的纹样；身边浮着一个沙漏和两个圆环传送门；身后拖着淡淡的残影 | `violet robe patterned with clock gears, a floating hourglass and two ring-shaped portals, faint afterimages trailing` |
| 影舞者 | 黑色围巾的末端像影子一样摆动；前臂装着锁链钩；脚下的影子比正常的长，影子边缘有一圈白金色的光 | `black scarf tails that move like shadows, a chain hook on the forearm, a shadow longer than it should be, rimmed with white-gold light` |
| 毒牙 | 斜挎一排绿玻璃药瓶和紫色药瓶；蛇牙形状的匕首；布面罩；病态的黄绿色镶边 | `bandolier of green and purple glass vials, serpent-fang dagger, cloth mask, sickly yellow-green trims` |
| 猎人 | 森林绿的兜帽斗篷，肩上一圈毛皮；长弓和箭袋；腰间挂着捕兽夹、绳索钩爪和一袋草药 | `forest-green hooded cloak with a fur mantle, longbow and quiver, bear trap, grappling hook and herb pouch at the belt` |
| 圣骑士 | 白金色铠甲；塔盾上嵌着一盏圣灯；祈祷时身边升起几圈光环 | `white and gold armor, tower shield set with a holy lantern, rings of light rising while praying` |
| 惩戒骑士 | 黑铁铠甲缠着锁链；背上一只罪匣，缝隙里漏出冷青色的光；行刑大剑。夜罚者形态：墨黑色、有翼的骑士，冷青色的眼睛，胸口一道白金色的裂痕 | `black iron armor wrapped in chains, a reliquary box on the back leaking cold cyan light, executioner greatsword` ／夜罚者：`ink-black winged armored avatar with cold cyan eyes and a white-gold crack on the chest` |
| 龙骑士 | 红铜色鳞纹铠甲；带角的头盔；长枪；身边跟着自己的龙（见下） | `red-bronze scale armor, horned helm, a lance, accompanied by a young red dragon` |

**M3 落地：剑士三个分支在 38 像素下怎么画**（主角自己的三点——星白短发、红围巾、胸口印记——照旧都在；分支只加东西，不盖住它们）

| 分支 | 38 像素下认得出的三点 | 其余 | 配色 |
|---|---|---|---|
| 血刃 | 右臂一截血红绷带，上面两三个发亮的符文点；肩后一片下摆锯齿状的破斗篷；锯齿大剑（刃背一排锯齿，血槽一线血红） | 血怒时眼睛两个血红亮点，身边冒血红的雾（低于一半淡、低于四分之一浓，雾往上飘） | 血红 `#b3202a`、酒红 `#6e1a2a`、斗篷用深靛加酒红；不用星光白金以外的亮色 |
| 灵阵师 | 灰色长大衣，下摆到小腿；左臂一排幽蓝白的符文亮点，垂下一条半透明的锁链；身边两三团幽蓝白的小魂火绕着转 | 剑身上一条幽蓝白的刻纹 | 石墙灰、深靛、幽蓝白 `#bcd7ff`；魂火不用冷青（冷青是敌人的） |
| 剑圣 | 白蓝两色的学院外套；高马尾，跟着动作甩；手里的兵器跟着换剑换（巨剑 / 太刀 / 双刀 / 光剑，M3.6 起），没拿在手里的挂在身上（巨剑背上、太刀腰间、短剑后腰） | 剑刃边缘一线白金光；换剑时剑鞘那里闪一下白金 | 象牙白、星塔蓝 `#3a4a8a` 偏亮的蓝、星光白金只用在刃边和光剑的光刃 |

- **转职的一瞬**：主角身上炸开一圈分支颜色的光（血刃血红、灵阵师幽蓝白、剑圣白金），衣服和武器换成分支的样子；约 0.8 秒。
- 身上的三把剑（剑圣；M3.6 照新名字改，原来叫大剑、弯刀、短剑）：巨剑约 30 像素，宽刃；太刀约 24 像素，单刃、只微微弯，护手是一个小圆环；短剑约 14 像素，细直，适合刺。
- 手里的四种兵器（M3.6 起，`CLASS.md` 剑圣“四种兵器”）：
  - 巨剑：从背上拔下来的那把，双手握，刃宽，挥得慢、弧大；每一下落地都溅一圈石墙灰的碎屑。
  - 太刀：从腰间拔出的那把，单手握在身前；刀光是一道又细又长的白金弧。
  - 双刀：前手太刀、后手短剑，两把一起拿；腰间和后腰都空了。刀光是一前一后两道细弧。
  - 光剑：手里是后腰那把短剑，剑身外面裹着一层白金色的光刃，光刃比短剑长出一截（总长约 26 像素），边缘轻轻闪；光刃不用纯白（纯白是无敌描边）。
  - 换下来的兵器回到身上原来的位置（巨剑背上、太刀腰间、短剑后腰）。

**M8 落地：枪手和三个分支在 38 像素下怎么画**（主角自己的三点——星白短发、红围巾、胸口印记——照旧都在，帽子和护目镜不盖住头发的两侧和发梢）

| 谁 | 38 像素下认得出的三点 | 其余 | 配色 |
|---|---|---|---|
| 枪手（没转职） | 宽檐帽，帽檐往前压、两侧露出星白头发，帽子上卡一副护目镜；棕色皮长风衣，下摆到小腿、跑起来往后翻；右手一把转轮手枪（约 11 像素，枪管、弹巢、枪托三段分得开） | 斜挎一条子弹带，五六个黄铜小点；左腰挂玛格给的小灯笼 | 木褐 `#6b4a2f` 风衣、石墙灰枪身、暗金 `#b08d57` 击锤和弹巢 |
| 重炮手 | 半身厚铁甲，肩宽一圈；背后铁架子上斜挂一根粗炮管（高过头顶 6 像素）和一捆六根的细枪管；胸甲两侧两道散热口 | 散热口平时暗，热量越高越亮（木褐 → 灯火橙 → 接近星光金），过热时冒一股石墙灰的汽；帽子换成推到额头的铁面罩 | 石墙灰、深靛的铁，灯火橙的热；不用血红 |
| 发条师 | 帆布工作围裙，胸前一排小口袋；眼睛上一副圆护目镜，反一点光；鼓囊囊的背包，包口露出两三个黄铜小脑袋 | 背包上一把大发条钥匙，慢慢转；手枪改成带扳手头的 | 象牙白帆布、黄铜 `#c9a24a`、木褐 |
| 双枪客 | 披风红短披风，只到腰，跟着动作甩；两手各一把转轮手枪；腰带上一排五色小点 | 帽子推到背后挂着，露出整头星白短发；站姿一前一后、膝盖弯着；马刺一点亮光 | 披风红 `#c8455a`、酒红暗面、木褐皮裤、石墙灰的枪 |

- **转职的一瞬**：照剑士，炸开一圈分支颜色的光（重炮手灯火橙、发条师黄铜、双枪客披风红），约 0.8 秒。
- **枪口的火**：一朵 5 到 9 像素的灯火橙小火，中心一点星光金，只亮 2 帧，跟着一缕石墙灰的烟。子弹是 4×2 的星光金短线，拖 6 像素的淡尾；三派的子弹都一样，双枪客照手里的子弹换颜色（见“枪手的技能特效”）。
- **贴脸的枪托**：枪在手里转半圈，枪托朝前砸，砸中溅一圈象牙白的碎星；涂成一色也看得出不是在开枪。
- **装弹**：弹巢甩开，六颗黄铜弹壳往下掉，拍回去；翻滚装弹时弹壳从滚成一团的身子里甩出来。
- **前滚翻缩成一团**时还认得出是哪一派：枪手一截风衣下摆、重炮手一段炮管、发条师一把发条钥匙、双枪客一角披风。
- **格挡**：枪身横在身前，双手一前一后托着（重炮手是炮管，双枪客是两把枪交叉成 X）；完美格挡的光照剑士的画法。
- 手里的枪不跟着普通、高级、稀有的装备变；史诗枪画在手里（见“枪手的史诗武器”）。

**重火器外骨骼**（重炮手的觉醒「天降重装」，穿在主角身上，整个约 58 高、46 宽，只在变身的 25 秒里）
- 三点：一副敞着的铁架子从背后抱住主角，主角的头发、红围巾和胸口的印记都露在外面；左右各两条粗机械臂，举着加农炮、六管加特林、喷火器和迫击炮；脚底和背后四个喷口，往下喷灯火橙的火，人离地 4 像素。
- 其余：来的时候是一只铆着铁条的大箱子，从画面顶上砸下来（0.3 秒），箱板往四面倒，架子自己合上；箱板上漆着奥托的烟斗标记。走的时候关节一节节松开，掉在地上，0.5 秒散掉。四条臂各指各的，开火的那一条往后坐。胸前一只大表盘就是热量，指针跟着走。它是主角的一部分，照主角的霸体、无敌画描边。
- 落地（217）：加农炮从头后面伸出去，迫击炮竖在背后朝天，加特林和火焰喷射器低低地伸在身前，手里是两根短炮管；开火的火光从各自的炮口出。HUD 的图标是一块橙色铁甲伸出四条臂。
- 画全（218）：头顶一道铁箍、两侧各一条铁腿，围成敞开的笼子，腿底是喷口；滑行时喷口拖出长火舌，身后甩火星、烟和尘；喷火器是一只胖黄铜油罐接喇叭口，口里一直有一点火苗；肩炮就是头边那门加农炮，补发时往后一坐；几件一起响，件数越多地面抖得越厉害；过热的灰汽从背后往上冒，不盖主角。地毯轰炸时迫击炮放平，四件一起指向前方。
- 配色：石墙灰、深靛的铁，黄铜铆钉，灯火橙的喷口和热量；主角印记的星光金映在胸架内侧。
- EN：`open-frame heavy weapon exoskeleton worn by a young adventurer, four mechanical arms holding a cannon, a gatling gun, a flamethrower and a mortar, four rocket nozzles blasting downward, riveted iron and brass, a big pressure dial on the chest, the wearer's white hair and red scarf visible`

**M9 落地：魔法师和三个分支在 38 像素下怎么画**（主角自己的三点——星白短发、红围巾、胸口印记——照旧都在；兜帽一律推到脑后，搭在肩上，不盖头发）

| 谁 | 38 像素下认得出的三点 | 其余 | 配色 |
|---|---|---|---|
| 魔法师（没转职） | 深蓝长袍到脚踝，下摆宽、跑起来往后鼓，袍面上五六颗银点；脑后一顶宽大的兜帽；手里一根法杖（约 24 像素），顶上一颗三个面的水晶 | 袖口很宽，抬手时滑到肘弯，露出缠着布条的前臂；左腰挂玛格给的小灯笼 | 深靛 `#232a4a` 袍、星塔蓝亮面、灰白的银点；木褐杖身，水晶暗的面星塔蓝、亮的面星光金 |
| 元素师 | 袍子下摆一道宽滚边，分成红、冰蓝、麦黄三截；两只手套不一样，一只烧焦、一只结霜；三粒小火、小冰、小雷绕着杖头转（各 3 像素），飞弹现在是哪一种，那一粒大一圈 | 觉醒里法球是 6 像素的，绕着身子转 | 灯火橙、幽蓝白 `#bcd7ff`、麦黄 `#e6d98a` |
| 召唤师 | 翠绿滚边的短袍，下摆到膝盖，好跑；杖头不是水晶一颗，是水晶嵌在音叉形的圆环里；左手腕缠一圈发亮的翠绿细绳，线头就从这里出去 | 脚边的精灵（见“精灵”）；没有精灵时绳子是暗的 | 翠绿 `#3fcf6e`、木褐、深靛 |
| 奇术师 | 奇术紫长袍，下摆印一圈钟面刻度；肩后浮着一只巴掌大的沙漏，慢慢转；走动时身后拖两个褪了色的自己（两成、一成不透明，不带沙漏，样子照下面“旧我”；254 试玩：再浓就和旧我认混了） | 沙漏里的砂往上流；记账时沙漏停住不转 | 奇术紫 `#9b6bff`、暗金刻度、深靛 |

- **转职的一瞬**：照剑士，炸开一圈分支颜色的光（元素师麦黄、召唤师翠绿、奇术师奇术紫），约 0.8 秒。界面上元素师的线也用麦黄。
- **水晶**：三个面，亮一格就有一个面从星塔蓝变成星光金；亮满时整颗亮、杖头往外飘两三点星屑，三个面轮着闪一下。亮满时身前有一片很淡的星塔蓝薄光（弧形，三成不透明，只在正面），替主角挡一下时像玻璃一样裂开。它不是描边，也不用纯白。
- **飞弹**（308：大飞弹的拖影再长两节）：4 像素的星光金小球拖一条弯弯的尾（6 到 8 像素），拐弯时尾巴跟着弯；元素师的飞弹芯照旧星光金，外面一圈换成现在那种印的颜色。大飞弹 11 像素，慢，走过的地方留一串越来越小的光点（306b：宽一档，从 7 像素往下收）。
- **前滚翻缩成一团**时还认得出是哪一派：魔法师一角兜帽，元素师一截三色滚边，召唤师一圈翠绿细绳，奇术师一只沙漏。
- **格挡**：法杖横在身前，两手分开握；完美格挡的光照剑士的画法。
- 手里的法杖不跟着普通、高级、稀有的装备变；史诗法杖画在手里（见“魔法师的史诗武器”）。
- M10 改（306b，`reports/M9-魔法师.md` 第 8 节：没转职、元素师、召唤师 1 倍大小几乎一样，奇术师靠一身紫最好认）：靠**袍子的底色和长短**分。没转职不变；元素师下摆的红、冰蓝、麦黄三截往上晕到膝盖，下摆比别派再宽几个像素；另加一圈竖起来的高领：头两边各一片往外张的蓝领片，银边、深里子，兜帽收在领子里，不再搭在肩上（没转职、召唤师、奇术师照旧搭着）；召唤师的袍身从深靛改成苔绿偏深（`#2f5a4a`），短到膝盖，两条腿和靴子露出来，兜帽和袖子跟着袍子变绿。涂成一色、1 倍大小，两两不同的像素不少于 12%（站、走、跑）。胸口印记、红围巾、银点照旧。（308：元素师的领子尖压低一像素（再低，跑起来和没转职就分不开了）；冰锥甩到最远时下摆收住，不拉成一条平带；前滚翻时球后面伸出两个领子尖，和没转职分开；召唤师的音叉，靠脸那一齿截短，不挡脸。）
- EN（没转职）：`young mage in a floor-length deep blue robe dotted with silver stars, wide hood fallen back to show short star-white hair, long red scarf, wide sleeves, a wooden staff topped with a three-faceted crystal`

**精灵**（召唤师的；不挨打、不挡路、不画描边；压在主角身上时照召唤物的规矩不超过四成不透明。身子是各自的颜色，心口一点星光金——那是立约时借去的光）

| 精灵 | 高度 | 三点 | 配色 | EN |
|---|---|---|---|---|
| 火蜥蜴 | 12（长 22） | 贴着地爬的胖蜥蜴；背上一溜小火苗，尾巴尖是一团火；喷火时腮帮子先鼓起来 | 炭黑带酒红的身子、灯火橙的火 | `plump little fire salamander crawling low, a row of small flames along the back, a burning tail tip, puffed cheeks` |
| 冰狼 | 18（长 26） | 半大的狼崽，耳朵太大；背毛是一根根往后倒的冰碴；跑过的地方留两三个霜脚印 | 灰白、幽蓝白的冰碴 | `half-grown wolf pup with oversized ears, fur made of backswept ice shards, leaving frosty paw prints` |
| 雷鸟 | 14（翼展 34） | 圆滚滚的小鸟，两片翅膀是折线形的；头顶三根竖着的羽毛；俯冲时整只变成一道折线 | 麦黄 `#e6d98a`、深靛的翅尖 | `round little thunderbird with zigzag wings and three upright crest feathers, diving as a single jagged bolt` |
| 石魔像 | 40 | 几块叠起来的界碑石，没有脖子；胸口一道裂缝透出翠绿；两只拳头比头大，平时撑在地上 | 石墙灰、苔绿、裂缝翠绿 | `stacked boundary-stone golem with no neck, fists bigger than its head resting on the ground, a green glowing crack in the chest` |
| 光精灵（引路灯） | 7 | 一颗带两只小翅膀的光点，坐在主角肩头；回血时往上跳一下 | 象牙白、星光金 | `tiny winged mote of light sitting on a shoulder` |

- **合成一只大的**（立约人 5 件）：同样的画法放大 1.6 倍，脖子上多一颗小小的翠绿绳结；火蜥蜴背上是四簇往后斜的大火尖，中间留空（273：连成一面帆像一摞方块），冰狼肚子下多三簇往后斜的短冰碴（272：拖地的四根竖条像栅栏），雷鸟的冠羽有五根。石魔像是三尊叠成一尊，高 62。让位拆开时倒放合成：0.2 秒从中间散成三只，再有一只往上淡掉（272）。
- **精灵太多时**（同时超过 12 只，272）：闲着的精灵淡到七成五，压在小怪身上的淡到四成，小怪和主角都找得到；合成的大精灵只要压在小怪、精英身上就淡到四成，不管有几只（306）；正在出手的照原样。
- **石魔像砸**：平时那一砸整个身子往前压，两只拳头伸到身前两边；换位落地时，地上照它打得到的范围亮一圈翠绿描金的圈，里面九道裂纹，0.4 秒散掉（272）。
- **共鸣线**：翠绿 `#3fcf6e` 的细线，1 像素的亮芯加两边半透明；同一种多一只粗 1 像素，画到 5 像素为止，再多就在线上加跑动的光点（判定照算）。平时轻轻往下坠一点弧，跑起来被拉直；**扫过去打中人的那一段变成亮的麦穗形光刃**，和“搭着”一眼分得开。两秒没打中人，线暗成深绿的一条影子；拉过头，线变虚线。
- **替身绷紧**：你和它之间的线一下拉成笔直的一道亮光（7 像素，0.12 秒），线上的敌人身上各炸一朵翠绿的火花；两头各留一个半秒淡掉的叶子形光点。

**旧我**（奇术师的；两秒前的主角，约 38，站在放招的地方，放完散掉；不挨打、不挡路、不画描边）
- 三点：**是有颜色的主角**——星白短发、长长的红围巾、胸口的印记都认得出，只是像旧画一样褪了色，往象牙白偏，五成不透明；脚下一圈 16 像素的小钟面，一根针走满一圈就放招；手里是一人高的长杖，摆着放招以前的那个姿势，**一动不动地等**。
- 其余：放招的那一下颜色回来一瞬（离主角 46 像素以内不回：像两个主角，273）、脚下推开一圈象牙白，放完从脚往上散成碎纸片；围巾是停住的，不飘。他打出的伤害数字是象牙白的。几个站在一处时，只画下一个要出手的，别的只画钟面（254 试玩）。和本人站在同一处时，脚下的钟面画到本人上面（272）。
- M10 改（306）：主角没走开、和旧我叠着（左右不到 16 像素）时，旧我不画整个人，只留脚下的小钟面，放大到 24 像素、针走得看得清；它打的是这个地方，所以不错开位置。主角一走开，人形照旧慢慢显出来。
- 和星塔的小怪“时之残影”分开（同一座塔里会同屏，涂成一色也要认得出）：

| | 旧我（自己人） | 时之残影（敌人） |
|---|---|---|
| 颜色 | 褪色的主角：象牙白、淡红的围巾、星光金的印记 | 一整片奇术紫，没有第二种颜色 |
| 头和脸 | 乱蓬蓬的短发、有脸 | 光秃秃的一个头，没有脸 |
| 手里 | 一人高的长杖，过头顶 | 一根短杖，到腰 |
| 脚下 | 一圈小钟面，指针在走 | 出手前是预警红 |
| 动不动 | 钉在原地等，只放一招 | 朝你走过来，动作倒着放 |

- 配色：象牙白 `#efe3c8`、褪色的围巾红、暗金的钟面；不用奇术紫填身子（奇术紫留给井、门、停住的敌人和它）。
- EN：`faded sepia-toned echo of a young mage standing perfectly still, washed-out red scarf and pale hair still recognizable, a tall staff, a small clock-face ring on the ground under the feet with one hand turning`

**星灵**（召唤师的解放「星灵」，约 86 高、110 长，只在 5 秒里）
- 三点：一头星光做的大鹿，角像两棵小树，枝头挂着四五颗小四角星；身子半透明，看得见里面慢慢流的光；主角骑在背上，红围巾拖在后面。
- 其余：从网中间一点点站起来（先是角，再是头），精灵们一起仰头；跑起来四蹄不沾地，每一步溅一圈星屑；身后所有的线从鹿角根部拖出去，铺成一大片；5 秒到了，它低头让主角滑下来，化成星屑散掉。它和主角是同一种光，可以用星光白金；不画描边（主角骑着时照主角的霸体画）。
- 配色：星光白、星光金、深靛的阴影；线照旧翠绿。
- EN：`giant translucent stag made of starlight, antlers like two small trees hung with tiny four-pointed stars, a young mage with a red scarf riding on its back, emerald light threads trailing behind`

**M10 落地：刺客和三个分支在 38 像素下怎么画**（主角自己的三点——星白短发、红围巾、胸口印记——照旧都在；兜帽一律推到脑后，不盖头发；**面罩就是红围巾**：往上拉，遮住鼻子和嘴，后面两截照旧长长地拖着）

| 谁 | 38 像素下认得出的三点 | 其余 | 配色 |
|---|---|---|---|
| 刺客（没转职） | 炭灰的贴身皮甲，短到腰，两条腿露得长；红围巾拉到鼻梁，只露一双眼睛；两只手各一把匕首（约 9 像素），一正一反 | 腰带上一排六把小飞刀，扔出去一把就空一格；软底靴，跑起来没有灰；左腰挂玛格给的小灯笼，用布条缠暗了 | 炭灰（石墙灰压暗）、深靛阴影、木褐皮带、飞刀刃上一点银灰 |
| 影舞者 | 红围巾的两截末端化开，变成往上飘的深靛色细烟；右前臂一圈圈缠着细铁链，垂下一只小钩；脚下的影子又长又黑，里侧一线暗金，**缺了一大块**（肩膀那里像被撕掉的，边是毛的） | 站着不动时，影子比人先动半拍 | 深靛、鸦羽紫 `#b0679f` 的衬里、铁灰的链子、影子边上的星光金 |
| 毒牙 | 胸前斜挎一排五只小玻璃瓶，绿的紫的隔着放；两把匕首的刃是弯的，像蛇牙，尖上挂一滴毒黄绿；围巾外面再罩一层灰布 | 每用掉一种药，对应的瓶子空一下再慢慢满；衣边一圈毒黄绿 | 毒黄绿 `#b6e04a`、药紫 `#c08ae0`、褪色的布灰 |
| 猎人 | 及腰的短斗篷，肩上一圈灰毛；一把和人一样高的长弓（约 34 像素），两头弓梢各绑一截刀刃；腰后挂着一只张着嘴的捕兽夹 | 箭袋斜背，看得见还剩几支；靴子上全是泥；围巾下摆塞进斗篷里，跑起来才飘出来 | 猎绿 `#4a6b3a`、亮面 `#86a35c`、木褐的弓、灰白的毛 |

- **转职的一瞬**：照剑士，炸开一圈分支颜色的光（影舞者鸦羽紫、毒牙毒黄绿、猎人猎绿的亮面），约 0.8 秒。
- **插在敌人身上的飞刀、箭**：飞刀露出 4 像素的柄和一小截布条，箭露出 7 像素的杆和尾羽，朝打过来的方向斜着，跟着身体晃；画出来最多六把，再多就在头顶写数（判定照算）。毒牙的飞刀柄上缠绿布，插着的地方往下渗一滴毒黄绿。拔出来的那一下，几把一起往外飞，在空中划几道短弧回到主角腰上。
- **背后那半圈**（影舞者）：站到谁的背后，那个敌人脚下、主角这一侧亮起半圈鸦羽紫的细弧（2 像素，画在地上，压在预警下面）；不画在敌人身上，不是描边。前后 70 像素里都亮（影杀够得着的纵深）；左右超过 90、前后超过 40，淡到四成（305）。
- **前滚翻缩成一团**时还认得出是哪一派：刺客两把匕首的尖，影舞者一缕深靛烟，毒牙一排瓶子，猎人一圈毛领和弓。
- **格挡**：两把匕首交叉在身前（猎人横着弓）；完美格挡的光照剑士的画法。
- 空着手的几招（305）：匕首插回腰带那一侧的鞘里，露出柄，不是凭空没了。
- 手里的匕首不跟着普通、高级、稀有的装备变；史诗画在手里（见“刺客的史诗武器”）。猎人手里永远是弓，换匕首时弓梢上那截刀刃跟着变。
- EN（没转职）：`lithe young rogue in short charcoal leathers, hood down, long red scarf pulled up over the nose as a mask with two tails trailing behind, short star-white hair, twin daggers held one forward one reversed, a row of six throwing knives on the belt`

**主角的影子**（影舞者的：影印、影分身、影缚、影杀、影葬都是它；不挨打、不挡路、不画描边）
- 三点：主角自己的剪影，深靛 `#232a4a` 填实，**里侧一圈 1 像素的暗一档的星光金 `#d8ab4a`**：画在剪影里面、不出轮廓、不闪、不用纯白，和无敌的白描边分得开（描边画在轮廓外面，影子永远没有）；红围巾照旧是红的，是它身上唯一的颜色；胸口的印记是一个空着的四角星，透出后面的地。
- 缺的那一大块：脚下的影子缺，站起来的也缺——左肩到上臂是空的，边是毛的。305：脚下的影子和影印一样厚、一样的蓝，金线连成一圈（贴地那半边淡），围巾一点暗红，缺口加大到肩膀和上臂整块；站起来的影子，胸口的空星从 3×3 放大到 5×5；围巾是整条红的（不化烟，化成烟以后只剩一串金点），剪影里面留着主角自己的轮廓线，手脚和刀分得开。
- 三种影子同屏（305）：影缚的影子照上面画；影分身在影缚开着时淡一半（按影印去的是影缚那个）；错身补刀的影子里侧那一线换成鸦羽紫。影缚的影子在房间尽头和敌人叠在一起时，画在敌人前面，七成不透明；两个以上敌人站在影分身前面时，影分身在它们上面再淡淡画一遍。
- 影印：平躺在地上的一个影子，约 36 宽、13 高（287 试玩：原来 30 × 6，在地下城的暗地面上看不见，也看不出是人），身子比深靛亮一档 `#2c3660`，那圈暗金慢慢明暗；主角离它越远，它越往主角这边拉长一点。
  - 308：1 倍下像地上一盘链子（围巾尾巴、匕首的金线各成一圈，连起来就是链环），改两处。一，地上那一片的金线只描头、肩、腿这一整条，围巾和匕首不描金。二，它上面再站一层很淡的影子：主角站着的剪影，脸朝那时的方向，脚踩在地上那一片上，**一动不动**。身子 `#2c3660` 三成半，剪影里侧那一线暗金四成，红围巾六成（隔得远，先看见的是这一点红）；膝盖往下淡进地里；没有眼睛，左肩照旧缺一块。
  - 不会看错：线照旧画在剪影里面，不闪、不用白，和霸体、无敌的描边两样；影分身是实的，会晃、会出手，这一个是透的，站着不动。画在所有预警下面、主角和敌人后面，不挡人。影缚开着时不站起来，只留地上那一片（这时按影印，去的是影缚那个影子）；留着两个时（断链 3 件），要跳的那个照上面画，另一个再淡一半。最后 1.5 秒和地上那一片一起闪。
- 站起来的影子：从地上像纸一样立起来，薄，转身的那一下只剩一条线；出招的姿势和主角左右相反。
- 和敌人那几个影子分开（终幕里会同屏，涂成一色也要认得出）：

| | 主角的影子（自己人） | 你的影子、墨影、影子孩子（敌人和孩子） |
|---|---|---|
| 颜色 | 深靛，里侧一线暗金，围巾是红的 | 夜墨，外沿冷青 |
| 眼睛 | 没有眼睛 | 两点冷青的眼睛 |
| 边缘 | 干净，像剪出来的纸，只有缺的那一块是毛的 | 往下滴墨，往上冒烟 |
| 大小 | 和主角一样 | 一个约 120，一个约 20，墨影手里一把墨剑 |

- EN：`flat paper-thin silhouette of a young rogue standing up from the ground, deep indigo with a thin muted gold line just inside the edge, one shoulder torn away, the long scarf still bright red, an empty four-pointed star cut out of the chest`

**M11 落地：骑士和三个分支在 38 像素下怎么画**（主角自己的三点——星白短发、红围巾、胸口印记——照旧都在；**不戴头盔**，头盔一律挂在背后或者推到脑后，不盖头发；印记从胸甲上挖的四角星孔里透出来）

| 谁 | 38 像素下认得出的三点 | 其余 | 配色 |
|---|---|---|---|
| 骑士（没转职） | 左手一面圆盾，约 15 像素宽，占掉半边身子；银白板甲，肩、膝两处圆圆的铁片，身形比剑士宽一圈；红围巾绕在护颈上两圈，只留一截尾巴 | 盾面平时是刮花的铁灰，开场以后多一盏手画的小灯笼，歪的；右手一把单手长剑，约 20 像素，比剑士的窄一半；走路有一点沉 | 银白（石墙灰提亮）、深靛阴影、盾上的灯笼是灯火橙 |
| 圣骑士 | 塔盾，比圆盾高一倍，到膝盖，正中嵌着一盏圣灯；白甲，胸前垂下一条窄长的布；圣能几阶，头顶后面就亮几支小烛（浮着，不是光环） | 跪下时盾先着地；灯随着阶数从暗到亮；围巾照旧是红的，是这一身唯一的红 | 象牙白、暗金镶边、晨曦杏、烛芯星光白 |
| 惩戒骑士 | 背上一只方匣子，比背宽，三道锁；黑铁甲，一条锁链从右肩斜到左腰，拖一截在地上；圆盾换成一面缺了上沿的黑铁盾 | 匣子缝里漏的光随长夜往上涨（一条细线，从匣底爬到匣盖）；满了匣盖一跳一跳 | 黑铁（石墙灰压暗）、镣铁蓝的链子亮面、酒红的封蜡；缝里那一线用冷青，只有这一线（长夜本来的颜色，说得出来处） |
| 龙骑士 | 红铜色的鳞甲，一片一片叠着；背后斜挂一杆长枪和带角的头盔；火花跟在身边（下面的卡） | 火花变成盾、剑、翅膀时，身边就没有它；左小臂上绑着它的缰绳 | 红铜、龙红 `#c8322a`、龙鳞亮面、喉咙的灯火橙 |

- **圣骑士落地（321）**：塔盾 14 宽、28 高，象牙白的面、暗金的边，立着时盾脚不画到地面以下；正中的圣灯按圣能的阶数亮（零阶暗，一阶橙，两阶晨曦杏，三阶星光白，外面一圈晨曦杏的光）；圣灯下面另有一盏自己手画的小灯笼，还礼照旧看它（亮三档）。头后面的小烛 2 宽 5 高，最先要灭的那支越烧越短，最后两秒闪；圣能全灭时原地冒三缕烟。复苏也有：一拍亮一支小一号的，圣骑士放复苏时画在圣能那三支的外圈。霸体、无敌的描边不描小烛。三阶时每一下补的那道光：从上面直直落到敌人身上的一道细光，0.2 秒。
- **惩戒骑士落地（322）**：匣子画在背后，12 宽、18 高，盖子比匣身宽出一圈、上面一点酒红的封蜡；三道箍，每道一把小锁；正中一条缝，缝里冷青的细线从匣底往上涨。满了匣盖跳 2 像素，底下也漏一线。黑铁甲比石墙灰暗两档；锁链 3 像素一节，从右肩斜到左腰，另一截从腰后垂下来拖在地上。盾和圆盾一样大，后上角缺一块，缺口往下一道裂纹，四颗铆钉，自己画的小灯笼还在盾心。待机时隔一阵耸一下肩，把匣子往上颠。
- **龙骑士落地（324）**：剪影要一眼看见三样：肩后露出一颗带角的头盔，头顶斜着一截枪尖，左手的盾。坐标照动作卡（脚底是原点，朝右，y 往上为负），都跟着身子一起沉。
  - 红铜鳞甲：亮 `#d39a74`、中 `#a4563c`、暗 `#4a3020`，甲下面照旧深靛 `#3a4468`。尺寸照没转职的板甲，一块不加；**两条胳膊都换**，拿盾的那条别漏。胸甲上四行鳞片，一行四片，每片 2×2（上面一行亮、下面一行暗），行距 3，单双行错开 1 像素，印记两边 3 像素不画；两片裙甲各点三粒亮的。
  - 长枪：背在身体和围巾后面，2 像素粗，从左脚后（-13,-9）斜到右肩上面（4,-44），杆子三级 `#b08d57`、`#6b4a2f`、`#4a3020`。枪头从下往上：暗金箍 4×1、`#b4bac8` 3×3、`#e6ebf2` 2×3、`#e6ebf2` 1×2，尖到 -55。枪尾 3×3 `#4a3020`，蹲下时最低停在 -4，不画进地里。
  - 角盔：9×9（下面的图），心在（-11,-28），挂在枪杆上，左肩后面露出一大半；面上一道缝是墨线色。画在枪前面、身体后面。
  - 缰绳：左小臂上三圈，每圈 1×5 暗金 `#b08d57`，隔 1 像素；手腕下面垂一截 1×6 的绳头 `#6b4a2f`，尾巴一粒 2×2 的暗金扣，跟着围巾晚半拍摆。盾挡着时只露绳头；绳头不画进地里。
  - 圆盾（解放时拿着的）：大小、刮痕、小灯笼照没转职的；盾沿换成一圈 1 像素的红铜（上沿亮，左边中，右边和下沿暗），左下嵌一片它的鳞：3×3 加下面 1 粒，`#c8322a`。
  - 前滚翻：照骑士那只铁轮子，角盔翻到最外面（13×7，左上角在 -15,-14），两只角 2 像素粗，伸出轮子外 5 像素，转到哪儿都看得见。长枪、缰绳这时候不画。盾形时裹在外面的是龙盾，压到宽 0.9、高 0.8。
  - 全身连盾不超过 24 种颜色（数过，正好 24）：角、枪杆、缰绳借皮肤和皮革的颜色，不另加。龙盾和人画在同一张图里，所以盾上的火只用围巾的 `#ff7a3a` 和星光金 `#ffd36b`。
- **转职的一瞬**：照剑士，炸开一圈分支颜色的光（圣骑士晨曦杏、惩戒骑士镣铁蓝、龙骑士龙鳞亮面），约 0.8 秒。
- **还礼**：盾面那盏灯笼就是记号：没存着是暗的；存了一下亮一格，越重亮得越高，一共三档亮法（数照样往上加，只是画三档），最后两秒闪。还出去时，灯笼里的光整个泼到敌人身上。
- **前滚翻缩成一团**时还认得出是哪一派：骑士一整面盾裹在外面，圣骑士一条白布，惩戒骑士一截链子，龙骑士背后两只角。
- **举盾**：盾立在身前，人缩在后面，只露眼睛和一绺白发；完美举盾的光照剑士格挡的画法，弹回去的东西拖一道星光金。
- 手里的剑盾不跟着普通、高级、稀有的装备变；史诗画在手里（见“骑士的史诗剑盾”）。
- EN（没转职）：`stout young knight in dented silver plate with no helmet, short star-white hair, a red scarf wrapped twice around the gorget, a big round shield with a crooked hand-painted lantern covering half the body, a plain arming sword`

**夜罚者**（惩戒骑士化身，约 54 高，翼展约 60；主角自己，不是敌人）
- 三点：墨黑的铠甲把人整个裹住，个子长高半头；一对铁片拼的翅膀，像一扇扇打开的牢门；**胸口一道白金的裂痕，从印记一直裂到肩膀**，里面是亮的。
- 其余：罪匣敞开着贴在背上，匣盖就是翅膀的根；两手握一把比人高的行刑大剑，平头，没有尖；红围巾从铠甲缝里拖出来，还是红的；眼睛两点冷青。
- 和维克多的夜罚者分开（审判庭地牢里会面对面）：他翅膀是羽毛一样的墨烟、没有红、没有裂痕；主角的翅膀是硬的铁片，边上一线暗一档的星光金 `#d8ab4a`（画在剪影里面，不是描边，规矩同影舞者的影子），红围巾，胸口亮着。涂成一色时：他弯腰，主角挺着。
- 变身：匣盖弹开，长夜往上一裹，0.5 秒，铁片一扇扇合上；变回来：铁片掉一地，散成灰。
- 配色：近黑的深夜蓝（不用夜墨本身）、暗金的边、星光白金的裂痕；冷青只有两只眼睛。
- EN：`young knight encased in near-black armor half a head taller, a pair of wings made of iron prison-gate panels, a white-gold glowing crack running from the chest star to the shoulder, a red scarf trailing out of the armor, a flat-tipped executioner greatsword held in both hands`

### 龙「火花」（龙骑士的伙伴）

- 平时：红色的幼龙，大小像一条大狗，喉咙和翼膜透出灯火橙的光，一对弯角。
- 骑乘：长到马那么大，背上有鞍。
- 盾形：一面鸢形盾，盾顶是张着嘴的龙头。
- 剑形：一把由红鳞拧成的螺旋钻剑，龙头构成护手。
- 翼形：骑士背后的一对红色龙翼。
- 解放：飞在骑士身边。
- EN：`young crimson dragon the size of a large dog, ember-orange glowing throat and wing membranes, curled horns` ／盾形：`kite shield topped with an open-mouthed dragon head breathing fire` ／剑形：`spiral drill blade of twisted red scales with a dragon head forming the guard` ／翼形：`pair of crimson dragon wings on a knight's back`

**M11 定：火花的五种样子**（同一条龙，五种样子都要认得出是它：**弯角、灯火橙的喉咙、左边那只角缺了个尖**，每一种都在；不挨打，不挡路，不画描边）

| 样子 | 大小 | 三点 | 站着、动的时候 | EN |
|---|---|---|---|---|
| 解放（伙伴） | 约 16 高、30 长，翼展 34 | 头比身子大，一对弯角，左角缺尖；喉咙和翼膜透灯火橙；尾巴尖一小簇火 | 飞在主角肩后 24 像素，上下浮；主角站久了，它落下来舔爪子；喷火前脖子往后一仰、喉咙先亮 | `baby crimson dragon with an oversized head, curled horns with one tip broken, glowing ember throat and wing membranes, a tuft of flame at the tail tip, hovering` |
| 盾形 | 盾约 24 高、18 宽 | 一面鸢形大盾，鳞片像瓦一样叠着；盾顶是它的头，张着嘴，两只角往两边伸；盾尖是卷起来的尾巴 | 嘴一开一合喘气；完美举盾时头往前一探，喷一口；按住喷火时盾面从上到下一片片红起来 | `kite shield of overlapping crimson scales topped with an open-mouthed baby dragon head, horns to both sides, curled tail as the point` |
| 剑形 | 钻约 34 长 | 整个身子拧成一根螺旋的钻，一圈亮一圈暗；龙头是护手，咬着剑柄；尖上冒火星 | 站着时慢慢转，出手时转成一条条斜线；钻地时地面隆起一道 | `spiral drill lance made of a twisted crimson dragon body, its head forming the guard biting the grip, sparks at the tip` |
| 翼形 | 翼展约 58 | 主角背后一对龙翼，膜是半透的灯火橙，骨是龙红；它的头从主角肩膀上探出来 | 停在空中时慢慢扇；冲刺时两翼一收拉成箭头；落地时往两边一撑 | `pair of large crimson dragon wings with translucent ember membranes on a young knight's back, a baby dragon head peeking over the shoulder` |
| 骑乘 | 肩高约 34、长 70，连主角约 62 高 | 长到一匹马那么大，四条腿，背上一副旧马鞍，缰绳是主角的红围巾尾巴；角还是缺一个尖 | 跑起来前爪先扒地，尾巴左右甩平衡；停下来喷一口鼻息；咬的时候脖子往前伸 20 像素 | `horse-sized crimson dragon on four legs with an old saddle, a young knight with a red scarf riding on its back, curled horns with one broken tip` |

- **换形**：旧样子缩成一团灯火橙的火，0.18 秒从那里流到新的地方，凝成新样子；换形的一瞬主角身上不闪白（那是无敌）。一步一步怎么画见下面“火花落地（324）”。
- **龙火**：灯火橙的火苗，芯子星光白，边上一圈龙红；和敌人的火分得开：敌人的火没有白芯。灼烧的提示照“状态的提示”。
- **真龙**（真龙降临，约 150 高、260 长，只有解放那一招用）：火花长成一条真正的大龙，翅膀占满画面上沿，角上那个缺口还在；主角骑在它脖子上，只有 38 像素高；龙息是一道从左扫到右的火墙，白芯、橙身、龙红的边。`colossal adult crimson dragon filling the top of the screen, one broken horn tip, a tiny knight with a red scarf riding on its neck, a wall of white-hot fire sweeping across`
- 骑乘、真龙和星灵一样：主角骑着时，霸体的描边把龙一起描上（那段时间打它就是打你）。

**火花落地（324：解放、盾形、换形的火）**

颜色：鳞 亮 `#e06a50`、中 `#c8322a`、暗 `#7c1a24`；角 `#f0c09a`、`#b08d57`；下巴和肚子 `#e8b070`；喉咙 `#ff8a2a`、`#ffc266`；翼膜 `#ff8a2a`，靠前那一格 `#ffb35c`，远的那只 `#a8452a`；眼睛一粒星光白、三粒酒黑。身子外面一圈酒黑 `#2a0f18`（暖色的角色都用它），没有霸体、无敌的描边。**缺尖的永远是画面上靠后的那只角**（正脸时是左边那只），转身整张翻过来，不另画。

位图和坐标都画出来看过，照抄最省事；换别的笔法也行，守住三点、尺寸、颜色和动作卡就好。

下面的字：a 亮、b 中、c 暗、h 和 i 是角、k 墨线（盾顶正脸上的 k 是星光白的眼睛）、w 星光白、e 和 E 是喉咙的两级橙、y 下巴；角盔上的 a、b、c 是红铜三级。

```text
头，闭着嘴      头，张着嘴      身子
.........hh..   .........hh..   ..aaaaa....
..h.....hhi..   ..h.....hhi..   .aabbbbaa..
.hh.....hi...   .hh.....hi...   aabbbbbbbe.
.ihaaaahhi...   .ihaaaahhi...   abbbbbbbEEe
..aabbbbaa...   ..aabbbbaaa..   cbbbyyyyEe.
.aabbwkbbbaa.   .aabbwkbbbbab   .ccyyyyyc..
.abbbkkbbbbkb   .abbbkkbbbbbb   ..cb..cb...
.cbbbbbbbbbbb   .cbbbbbkccccc   ..cc..cc...
..cebbccccccc   ..cebkkkEEe..
...EEbyyyyy..   ..EEEkEEEe...
....ccyyy....   ...cbkyyyy...
                ....cbyyyy...
```

```text
盾顶的正脸      角盔        滚翻的角盔
............h   h.......h   .hh......hh..
...........ih   hi.....hi   ..hh....hh...
hi..aaaaa.ih.   .hi...hi.   ...hi...ih...
hhiaaabbbaih.   ..aaaaa..   ....hi.hi....
..aakbbbkab..   .aaabbbc.   ....aaaaa....
..aabbbbbbc..   aaabbbbcc   ...aabbbbc...
..abcccccbc..   akkkbkkkc   ...abbbbbc...
....wcccw....   .abbbbcc.
                ..bb.cc..
```

- **解放**（头的左上角在 2,-13，身子的在 -5,-4，原点是身子正中；张嘴那张头多一行）：
  - 尾巴五截，每截 3 宽，左上角和高：（-7,0）4、（-10,1）4、（-12,1）3、（-14,0）3、（-16,-2）3，每截上面一行亮、最下一行暗。尾巴尖一簇火，3×6，左下 `#ff8a2a`、里面 `#ffc266`、芯一粒星光白，每 0.1 秒高矮变 1 像素。
  - 翅膀两张轮着，0.16 秒一张，飞得快时 0.08。点的先后是根、肘、尖，再沿着后沿回来。抬着：（-1,-3）（-5,-12）（-16,-14）（-12,-9）（-12,-4）（-7,-5）（-5,0）；扇下去：（-1,-3）（-8,-5）（-15,5）（-10,3）（-7,8）（-4,3）（1,2）。膜是这个多边形；骨头三根，根到肘 3 粗收到 2、肘到尖 2 收到 1、肘到后沿中间那个点 1；肘上一粒 1×2 的小爪。远的那只往右挪 6，整个暗一档，画在身子后面；近的画在身子前面、头后面。
  - 平时：在主角肩后 24 像素，身子正中离地 38，2 秒上下浮一个来回，各 2 像素；主角一转身，它 0.25 秒绕到另一边；主角动，它晚 0.15 秒跟上。地上一小块影子 10×3。房间边上、门口停在画面里面，不出画。
  - 主角站住 1.2 秒，它绕到身前 27 像素、正中离地 31，脸朝主角，下巴搁在他手上（待机四帧）；主角一动，0.15 秒飞回肩后。站够 6 秒，它落到身前地上（正中离地 7），头低 3 像素舔爪子，主角换回骑士的待机。打着架、有敌人在 200 像素以内，不过来。
  - **补一口**（盾砸打中后 0.16 秒）：身子拉直，翅膀用扇下去那一张，一道红影扑过去，后面拖三个 `#c8322a` 的剪影（0.5、0.3、0.15 透明）；咬到时用张嘴的头，伤口上两道交叉的 6 像素短痕（星光白）；0.2 秒回来。
  - **喷火**：飞到目标头顶上面 26 像素，头往后缩 3 像素、喉咙整块变 `#ffc266`（0.1 秒），再张嘴往下喷。火柱从嘴到地面，上头 8 宽、落地 34 宽，地上一圈扁的火（半径 34，压到 0.45）；三层，外 `#c8322a`、中 `#ff8a2a`、芯星光白，嘴边 0.74，从敌人头顶往下压到 0.24，芯收到一成多宽（试玩改：原来照龙息，小怪整个被盖住），站在里面的敌人抬手看得见。火里每 0.125 秒往下跑一道亮的，一跳一道。喷着时换了样子：嘴那个位置留一团 6 像素的火接着往下喷，烧完就散。
  - **扑击**：同“补一口”，影子拖四个，路是一道往下压的弧（0.2 秒）。落在小怪头上，两只前爪按住，翅膀每 0.25 秒扇一下，小怪被压低 4 像素、身子左右扭 1 像素；按到时间一蹬飞回来。首领、霸体的只咬一口就弹开，不停在身上。
- **盾形**（鸢形龙盾，16 宽、24 高，连墨线 18 宽；盾心往上 13、往下 11；记号照动作卡的“盾”）：
  - 火裹在他自己的圆盾外面，所以圆盾不用收，也不会多出一面。盾身 16 行，从盾心上面 5 行起，每行的半宽：6、7、8、8、8、8、8、8、7、7、6、6、5、4、3、2。边 1 像素暗，里面中色；鳞片四行，3×1 的亮条，下面两角各一粒暗，行距 3，单双行错开 2 像素，像瓦。盾尖往右卷一小截尾巴（3×1 中、2×2 亮）。
  - 盾心偏下一点露着他那盏小灯笼（4×4，上下各一条暗金），**还礼照旧看它，三档亮法不变**，鳞片不盖住。
  - 盾顶是正脸（左上角在 -6,-13）。平时 2 秒张一下嘴再合上（嘴那一行中间 3 粒换成 `#ff7a3a`），喘气。一喷火就换成侧脸张着嘴（左上角在 -4,-15），下巴用 `#d39a74`，脸朝前；喷完 0.1 秒转回来。看得见的盾面不到 0.6（侧过去）时只画 5×7 的侧脸：一只角、一粒眼、半张嘴。
  - 盾尖不画到地面以下：转得小于 0.3 时，盾心最低在 -12；比整面大时只放宽、不放高，放宽的量打六折。
  - 踩在脚下（坠盾）：24 宽、3 高，亮、中、暗各一行，前头多 5×4 的龙头侧影，一只角。
  - **盾砸带的火**：拍出去以后 0.04 秒，盾面前一口火，长 22、高 20，0.12 秒散掉，不往前飞。
  - **盾焰喷射**：火从龙嘴里出来（盾心前 7、上 9），0.15 秒长到 110，近处 6 高、远处 30 高，下沿贴到地；颜色、透明照喷火。按得越久，盾上的鳞片从上往下一行行变成 `#ffd36b`，到满 1.8 秒四行全亮；松手从下往上 0.2 秒暗回去。脚后跟起灰，人不往后滑（能走）。
  - **龙盾击**：盾面前一弯火，37 高，中间往前鼓 9 像素，红、橙、黄、星光白四层；上下两头往后吹成长火舌，最长 74；身后拖三个龙盾的红影（试玩改：原来是一堵直的热浪，像根木桩）；两脚贴地犁出两道灰。撞到墙：墙上掉三块碎石，龙头闭一下眼。
  - **完美举盾反喷**：龙头往前一探 4 像素，一口火 0.06 秒冲到 96，30 高，0.25 秒散；照旧先有“叮”和小波纹，火从波纹中间穿出来。
- **换形的火**（0.18 秒；施放速度快了，整段跟着快）：
  1. 0–0.04：旧样子缩成一团火，三层圆点堆，外 `#c8322a` 半径 8、中 `#ff8a2a` 6、芯星光白 2，不画描边。
  2. 0.04–0.13：那一团往新地方流，路比直线高 10 像素，后面跟四团越来越小的（6、5、3、2），隔 0.012 秒一团，掉 4 粒火星。落点：盾形是盾心，解放是肩后那个位置。
  3. 0.13–0.18：新样子出来，先整块 `#ff8a2a`，0.15 秒变 `#e06a50`，0.17 秒是本来的颜色；凝好时边上跳 4 粒火星。**不闪白，不画圈**：白边是无敌。
  - 上面三步是换成盾形的。**换成解放**反过来：0–0.12 龙盾还在手上，整面烧成 `#ff8a2a`；0.12（卡上抛到肩后那一下）火离开盾，手里剩下圆盾；0.12–0.15 飞到肩后那个位置；0.15–0.18 照第 3 步凝成它。
  - 换形不让人停住：主角走着、跳着时，火照样流，手上的姿势只画上半身（腿照走、跳的）。

**古斯塔夫**（约 46 高、90 长；罗兰的老龙，只在训练场，不战斗）
- 三点：灰红的老鳞，掉了一半；长长的白胡子，沾着草；一只眼睛睁着，一只闭着。
- 其余：趴在训练场的院墙上，墙被压塌一角；隔一会儿打个喷嚏，喷出一小团火，把墙上的灯吹灭；罗兰说话时它翻白眼。火花落在它头上，它装没看见。
- 配色：褪色的龙红加石墙灰、象牙白的胡子、喉咙一点暗橙。
- EN：`grumpy old dragon with faded half-shed red scales and a long white beard slumped over a courtyard wall, one eye open, sneezing a puff of fire`

## 落星镇的人

| 名字 | 高度 | 三点 | EN |
|---|---|---|---|
| 玛格 | 36 | 矮壮的中年妇人，灰发编成一条粗辫子；左臂是黄铜发条义肢；肩上扛着一根带钩子和火苗的长柄点灯杆 | `sturdy middle-aged lamplighter woman, grey hair in a thick braid, brass clockwork left arm, long lamplighting pole with a hook and flame on the shoulder, red scarf, patched coat` |
| 皮普 | 32 | 瘦小的少年，圆眼镜；斜挎一个塞满本子的大书包；口袋里露出一只裂了的小沙漏 | `skinny teenage scribe with round glasses, big satchel stuffed with notebooks, a cracked pocket hourglass, ink-stained fingers, faded star-tower blue scarf` |
| 奥娜 | 34 | 白发的老妇人，眼睛蒙着布；拄着一根望远镜改的手杖；坐在湖边的石头上 | `old blind stargazer woman with white hair and a cloth over her eyes, walking cane made from a telescope, sitting by a still lake` |
| 杜兰 | 40 | 秃顶的老剑客，独臂；腰间挂着一把磨亮的旧剑 | `old one-armed swordsman, bald, polished old sword at the hip, training yard` |
| 老霍克 | 40（首领 66） | 高大驼背的巡夜人；胸前挂一盏大灯；手持带灯钩的长戟。首领形态：皮肤发灰，爬满冷青色的纹路，夜雾从身上往下滴，胸前的灯就是弱点 | `tall hunched night watchman, big lantern hanging on the chest, long halberd with a lantern hook, red scarf` ／首领：`same watchman greyed out with cold cyan veins, ink-like darkness dripping from him, chest lantern glowing` |
| 布鲁诺 | 36 | 光头络腮胡的铁匠；一条胳膊粗一条胳膊细；手里一把小得可笑的锤子 | `bald bearded blacksmith, leather apron, one huge arm and one thin arm, comically small hammer, proud grin` |
| 蒂莉 | 24 | 十岁左右的小姑娘；背着比自己还高的货架，挂满糖袋和小灯；缺一颗门牙 | `ten-year-old candy seller girl with a missing front tooth, carrying a rack taller than herself hung with candy bags and tiny lanterns` |
| 芬恩、莉拉 | 36 | 一个抱鲁特琴，一个拍手鼓；都穿五颜六色的吟游诗人服 | `two bards, one with a lute, one with a hand drum, colorful minstrel clothes` |
| 格林 | 34 | 满脸油污、咧嘴笑的工头；护目镜推在额头上；腰上挂满扳手 | `grinning grease-smeared foreman, goggles pushed up on the forehead, belt full of wrenches` |
| 托比 | 26 | 瘦小的男孩；头上扣一只铁桶当头盔；胸前挂一面比他还宽的鼓 | `skinny boy drummer wearing a small iron bucket as a helmet, a drum wider than himself strapped to his chest` |
| 艾米 | 32 | 戴着歪掉的学徒帽的女孩；抱着一摞书；袖口上全是墨水 | `apprentice mage girl with a crooked cap, hugging a stack of books, ink-stained sleeves` |
| 奥德里克国王 | 40 | 熄灭在王座上的老国王，王冠歪在一边，袍子褪成灰色。点亮以后（落星镇，M4 起）：王冠照旧歪着（他不扶正）；长袍回到酒红 `#6e1a2a`，镶暗金边，袖口磨旧；佝着背坐在灯塔下的长凳上，膝上搭一条木褐色的旧毛毯（不用灰色，免得看成还没点亮） | `old king slumped on a throne, crown askew, robes faded grey, cold cyan veins, gothic sealed chapel` ／点亮以后：`frail old king with a crooked crown, worn wine-red robe with dull gold trim, a brown wool blanket on his knees, sitting hunched on a bench under a lighthouse at dusk` |

**奥娜在镜湖（M4 幕间《觉醒》）**：站起来，双手拄着望远镜改的手杖，面朝主角，不出招。主角打她的时候她用手杖一格一挡，杖头的镜片一亮，把打来的光收进去，过 0.6 秒（前摇：手杖举起、镜片越来越亮）从杖头弹回一团光，贴着地面慢慢飞向主角（速度约 140，看得清、躲得开）。那团光是主角自己的光，用星光白金（主角的颜色）。她这一场不挨打：照 `PILLARS.md`“状态提示”画白色描边，主角一看就知道打不疼她。

**落星镇（M4 起）**：第二章点亮的人回镇后站的位置（`data/people.json` 的 `town`）：艾米在冒险者公会门口，站在皮普旁边抱着一摞书；奥德里克国王在长明灯塔下的长凳上（黄昏和夜里都在，替玛格守灯）；赛琳娜站在镇口（x 436，托比左边），她的龙蜷在她脚边的街面上睡觉（x 406 到 450，见“赛琳娜的龙”）。从打通星塔到救回玛格，灯塔下玛格的位置空着，塔上的灯照旧亮。九到十二个人回来时整条街的窗户都亮（照 M2 的三档）。

## 导师和分支师父

杜兰、玛格、雷纳德、赛勒斯、维克多另有卡片。

| 名字 | 是谁 | 样子 | EN |
|---|---|---|---|
| 温蒂 | 魔法师导师 | 邋遢的流浪女法师，破帽子，口袋里装满会冒烟的小瓶子 | `scruffy wandering witch with a torn hat and pockets of smoking vials` |
| 独眼凯 | 刺客导师 | 戴眼罩的销赃贩子，大衣内侧挂满赃物 | `one-eyed fence with an eyepatch, long coat lined with stolen goods` |
| 戈德温 | 骑士导师 | 白胡子老骑士，盔甲旧得发暗，盾牌上的教会纹章被刮掉了 | `old white-bearded knight in dulled armor, the church emblem scraped off his shield` |
| 乌尔夫 | 血刃师父 | 北境长老，满脸血色刺青，披着狼皮 | `northern clan elder with red blood-tattoos on the face, wolf pelt cloak` |
| 莫甘 | 灵阵师师父 | 守墓人，灰袍，提着一盏魂灯，身后是插满剑的坟场 | `grave keeper in a grey robe holding a spirit lantern, a field of swords behind` |
| 凯瑟琳 | 剑圣师父 | 剑术院长，银发高髻，白蓝礼服，腰佩细剑 | `sword academy headmistress, silver hair in a high bun, white and azure formal coat, rapier` |
| 奥托 | 重炮手师父 | 满脸烟灰的炮匠，嘴里叼着烟斗 | `soot-faced cannon smith with a pipe` |
| 吉莉 | 发条师师父 | 矮个子的发条大师，头顶一架小黄铜飞机 | `short clockwork master with a tiny brass drone perched on her head` |
| 杰西 | 双枪客师父 | 荒野枪客，长风衣，叼着一根草 | `frontier gunslinger in a long duster chewing a straw` |
| 伊莎贝拉 | 元素师师父 | 星塔的元素导师，长发一半红一半蓝 | `star tower elemental master with hair half red half ice blue` |
| 卢恩 | 召唤师师父 | 召唤导师，肩上趴着一只光精灵 | `summoning master with a light sprite on the shoulder` |
| 渡鸦夫人 | 影舞者师父 | 鸦巢的主人，黑羽披肩，乌鸦面具 | `mistress of the thieves guild with a black feather shawl and a raven mask` |
| 多萝西 | 毒牙师父 | 蛇医，鸟嘴面具，腰间缠着一条活蛇 | `snake doctor wearing a beaked mask, a live snake around the waist` |
| 艾薇 | 猎人师父 | 灰林猎人，脸上涂着泥，背着一张长弓，腰间挂满陷阱 | `forest hunter with mud-painted face, longbow on the back, traps on the belt` |
| 罗兰 | 龙骑士师父 | 白发的龙骑士团长，红铜色铠甲，身边是一头脾气很坏的老龙古斯塔夫 | `white-haired dragon knight commander in red-bronze armor beside a grumpy old dragon` |

**M3 起的三张卡**（训练场里站着，不战斗；身上都不用星光白金，那是主角的颜色）

**乌尔夫**（约 42）
- 三点：满脸血红的刺青，白胡子编成两股辫；整张灰狼皮披在肩上，狼头当兜帽；背上一把缠着红绷带的锯齿大剑。
- 其余：光着两条粗胳膊，胳膊上也是刺青；站姿很宽，双手抱在胸前。
- 配色：血红刺青，狼皮用石墙灰和深靛（不用灰像灰，那是熄灭的人），皮带木褐，红绷带。
- EN：`northern clan elder with red blood tattoos across the face, white beard in two braids, a whole grey wolf pelt over the shoulders with the wolf head as a hood, a jagged greatsword wrapped in red bandages on the back`

**莫甘**（约 38）
- 三点：灰色长袍，兜帽压得很低，只露出苍白的下巴；手里提一盏幽蓝白的魂灯；背后插着一捆旧剑。
- 其余：袍子下摆沾着泥；魂灯里有一张半透明的小脸，慢慢转。
- 配色：石墙灰、深靛，魂灯幽蓝白 `#bcd7ff`（魂火不是灯火，不用灯火橙），旧剑锈褐。
- EN：`grave keeper in a low-hooded grey robe showing only a pale chin, holding a pale ghost-blue spirit lantern with a faint face inside, a bundle of old swords strapped to the back`

**凯瑟琳**（约 42）
- 三点：银发盘成高髻；白蓝两色的学院礼服，肩上一枚白冠纹章；腰间一把细剑。
- 其余：背挺得笔直，一只手搭在剑柄上；礼服下摆利落，不飘。
- 配色：象牙白、偏亮的星塔蓝、暗金纹章；银发用灰白，不用星光白。
- EN：`sword academy headmistress, silver hair in a high bun, white and azure formal coat with a white crown crest on the shoulder, rapier at the hip, very upright posture`

**M8 起的三张卡**（训练场里站着，不战斗；身上都不用星光白金）

**奥托**（约 40，很宽）
- 三点：满脸烟灰，只有眼圈是干净的（刚推上去的护目镜印子）；嘴里一只大烟斗，冒灯火橙的火星；肩上扛一根比人还长的炮管，像扛一根木头。
- 其余：两只耳朵塞着棉花，露出两撮白；圆肚子、短腿、皮围裙；一说话身子往前一顶。
- 配色：石墙灰、木褐皮围裙、灯火橙的烟斗；棉花用象牙白。
- EN：`stout soot-faced cannon smith with clean goggle marks around the eyes, cotton stuffed in both ears, a big pipe glowing orange, carrying a cannon barrel longer than himself on one shoulder, leather apron`

**吉莉**（约 28，矮）
- 三点：矮个子，头顶停着一架黄铜小飞机，螺旋桨慢慢转；一副大得盖住半张脸的圆护目镜；手里一直在拧一台巴掌大的小机器人。
- 其余：灰色短卷发炸开；围裙口袋里插满螺丝刀；站在一只工具箱上，才够得着和你说话。
- 配色：黄铜 `#c9a24a`、象牙白围裙、深靛工装；头发灰白，不用星光白。
- EN：`tiny clockwork master standing on a toolbox, a brass drone perched on the frizzy grey hair, oversized round goggles, apron pockets full of screwdrivers, tightening a palm-sized brass robot`

**杰西**（约 42，瘦长）
- 三点：长到脚踝的沙色风衣；嘴里叼一根干草，说话时上下晃；两把枪插在交叉的腰带上，手从来不放在枪上，插在兜里。
- 其余：帽檐压得很低，看不清眼睛；背靠着东西站，没有东西靠就歪着；马刺上缺一个齿。
- 配色：沙色（象牙白压暗一档）、木褐、暗金皮带扣；围一条褪了色的酒红领巾。
- EN：`lanky frontier gunslinger in an ankle-length sand duster, hat brim pulled low, a straw in the mouth, two revolvers on crossed belts, hands in pockets, leaning lazily`

**玛格在公会后院**（M8，开场「玛格教开枪」）：照“落星镇的人”的玛格，点灯杆靠在墙上，黄铜义肢叉着腰站在院子左边。她教完就站着看，不进画面中间，不开枪。

**M10 起的四张卡**（训练场里站着，不战斗；身上都不用星光白金）

**独眼凯**（约 37；开场「独眼凯的活儿」，也住在落星镇的公会后院）
- 三点：左眼一只皮眼罩，眼罩上钉着一枚旧铜币；一件大得不合身的长大衣，敞开时里面挂满怀表、勺子、别人家的门把手；背后一只小铁钩，挂着主角的钱袋。
- 其余：站着的时候脚尖朝着门；手里抛接一枚铜板，抛一下看你一眼。转身对着人，慢半拍。
- 配色：木褐大衣、酒红的衬里、赃物是黄铜和银灰；不用星光金。
- EN：`one-eyed fence with a coin nailed to the leather eyepatch, an oversized long coat lined with stolen pocket watches, spoons and doorknobs, flipping a coin, feet pointed at the door`

**渡鸦夫人**（约 43，瘦高）
- 三点：黑羽的高领披肩，肩头比人宽一倍；半张乌鸦面具，只到鼻梁，下面涂着深色的嘴；她脚下没有影子——影子在她身后的墙上，坐着（290：坐在她左边栅栏的横木上，离她半步，不被气泡盖住；晃着一只脚，平时看着别处，她说话时转头看她）。
- 其余：一只真乌鸦蹲在披肩上，她说完一句，乌鸦歪一下头；手里捻着一张折好的纸条。
- 配色：近黑的深夜蓝（不用夜墨）、鸦羽紫的反光、象牙白的纸条、酒红的嘴。
- EN：`tall mistress of the thieves guild in a towering black feather collar cloak with plum sheen, a half raven mask down to the nose, a live crow on her shoulder, her own shadow sitting apart on the wall behind her`

**多萝西**（约 36，矮胖）
- 三点：皮革的鸟嘴面具，嘴上架着一副小圆眼镜；腰间缠着一条活的大蛇，蛇头搭在她手背上，像一只镯子；围裙上一排大大小小的勺子。
- 其余：面具的嘴里塞着干草药，说话时草屑往下掉；时不时往蛇嘴里喂一颗糖。
- 配色：褪色的布灰、木褐皮面具、毒黄绿的蛇、药紫的瓶塞。
- EN：`short stout snake doctor in a leather beaked plague mask with small round spectacles perched on the beak, a large live green snake wrapped around her waist like a belt, an apron hung with spoons`

**艾薇**（约 41）
- 三点：脸上两道横着的泥印；背后一张比人高的长弓，弓弦上晾着一串兔皮；腰间一圈铁夹子，走一步响一声。
- 其余：蹲着的时候比站着多，看地上的脚印；和人说话时眼睛看着人的靴子（290：没人走近、也没在说话时蹲着，走近了站起来）。
- 配色：猎绿、木褐、灰白的毛领、泥。
- EN：`forest hunter crouching to read footprints, two horizontal streaks of mud across the face, a longbow taller than a person on the back with rabbit skins drying on the string, a ring of iron traps at the belt`

**M11 起的卡**（训练场里站着，不战斗；身上都不用星光白金）

**戈德温**（约 40；开场「戈德温的盾」，也住在落星镇的公会后院）
- 三点：雪白的大胡子，从护颈里翻出来；旧得发暗的板甲，胸口一块颜色浅，是揭掉纹章留下的印子；两手交叠按在一根练习用的木剑上。
- 其余：站得笔直，腰板比年轻人还硬；说一句，微微欠一下身；耳朵不好，听人说话把头侧过来。
- 配色：发暗的银灰、象牙白的胡子、木褐；不用教会的暗金。
- EN：`very upright old knight with a huge white beard spilling over the gorget, tarnished plate armor with a pale patch where an emblem was removed, both hands resting on a wooden practice sword`

**罗兰**（约 44）
- 三点：白发往后梳，被火燎掉一边；红铜色的旧鳞甲，肩上一块烧黑的皮垫（龙趴的地方）；手里永远拿着一只装肉干的小桶。
- 其余：说话对着龙，不对着人；古斯塔夫打喷嚏，罗兰头也不回往旁边挪一步。
- 配色：红铜、焦黑的皮、白发；一点龙红的内衬。
- EN：`white-haired dragon knight commander with hair singed on one side, worn red-bronze scale armor, a scorched leather pad on the shoulder, holding a small bucket of jerky`

**雷纳德、维克多在训练场**（照他们的首领卡画，雷纳德约 58、维克多约 60，不战斗）
- 雷纳德：塔盾靠在脚边，圣灯灭着；站得端正，有人看他就点头。
- 维克多：双手背在身后，罪匣关着、三道锁都扣上；脚边放着一只小一号的空匣子，是给你的。离雷纳德远远的，中间那块地谁也不踩。

## 首领

M1 的三个首领（老霍克、巴克、哈罗德）共用小样里首领的外形和招式，只换名字和配色；M2 起按下面的卡重画。

**M2 起的规矩**：每张首领卡写一行“招式”，列出每招从哪个部位发出（括号里的词）。`data/bosses.json` 里每招的 `part` 必须是这张卡上出现过的词，`parts` 里写这个部位画出来有多长（像素），近身招式的判定框不能比它长（测试检查）。弱点平时暗金，可打断的前摇时星光白闪烁，发怒后变红。首领身上除了弱点，不画星光白、星光金；首领前摇时头顶不再画白色闪烁，提示只靠弱点和抬手动作。

**老霍克**（首领形态约 66）
- 三点：高大驼背、灰皮肤上爬满冷青纹路的巡夜人；胸前一盏大灯（弱点）；一杆带灯钩的长戟（画出来约 100 像素长）。
- 其余：红围巾褪成灰色；夜雾从衣摆往下滴。每挨一下，身上的灰褪掉一小块（灰的面积跟着剩余生命走）；被点亮时灰一下子剥落，红围巾的颜色回来。
- 招式：横戟（长戟横扫）、突刺（长戟往前刺）、转灯（把胸前的灯挂上灯钩，抡一整圈）、落雾（发怒后，衣摆滴下的夜雾贴着地面往前爬，一滩接一滩）。
- EN：见“落星镇的人”里老霍克的首领形态。
- M1 配色（M2 照上下的首领卡重画后作废）：
- 老霍克：沿用小样首领的原配色。胸口发光的那块就是他的灯。
- “火桶”巴克：主体 `#7a4b2a`，亮部 `#a8703f`，暗部 `#4a2c18`，点缀 `#d92b2b`（红头巾）。
- 铁笼匠哈罗德：主体 `#3a4a8a`，亮部 `#5a6aa8`，暗部 `#252f52`，点缀 `#c9a24a`（黄铜）。

**“火桶”巴克**（约 66）
- 三点：铁桶头盔上开着两道眼缝；背上绑着一只引线点着的炸药桶（弱点）；手里一把巨大的木槌。
- 其余：红头巾，打满补丁的皮甲；腰带上挂着一串拳头大的小火药桶（扔出去的就是这些，背上那只大的不扔）。木槌画出来约 96 像素长（含手臂）。活人，没有熄灭：打输了跪地认输，然后抱着背上的炸药桶从右边跑出房间（剧情离场）。
- 招式：抡槌（木槌举过头顶往前砸）、扔火桶（从腰带上摘一只小火药桶抛过去）、火桶落地（点着背上的炸药桶引线，跳起来连人带木槌砸下，炸开一圈火浪；引线火星就是弱点在闪）、连环火桶（发怒后，一口气扔三只小火药桶）。
- 爆炸和火浪用灯火橙；引线火星不用星光金，用灯火橙，只有弱点（炸药桶上嵌着星核的那块铁箍）在可打断时变星光白。
- EN：`huge bandit chief wearing an iron bucket helmet with eye slits, a powder keg with a lit fuse strapped to his back, giant wooden mallet, red bandana, patched leather armor`

**铁笼匠哈罗德**（约 66）
- 三点：瘦高的工匠，星塔长袍破破烂烂；黄铜护目镜；一只巨大的铁手套，上面嵌着发光的调音水晶（弱点）。
- 其余：熄灭的灰色和冷青纹路。身后是那只巨大的铁笼（画在首领房的背景里，铁栏会从笼顶掉下来）。铁手套画出来约 64 像素长（含手臂）。
- 招式：铁拳（铁手套往前一拳）、调音光束（调音水晶蓄满，沿地面射出一道贯穿房间的冷青色光束）、铁栏（铁手套砸地，身后铁笼的铁栏从天上掉下来，落点先标在地上）、共鸣环（发怒后，调音水晶共振，从脚下推出一圈冷青色的声浪，跳起来能躲）。
- 光束和声浪用冷青 `#5fd0e0`，边缘夜墨；不用星光白。被点亮时灰和冷青纹路从手套那一侧开始褪掉。
- EN：`gaunt engineer in tattered star-tower robes, brass goggles, a huge iron gauntlet set with a glowing tuning crystal, greyed skin with cold cyan veins, a giant broken iron cage behind`

**大工头**（约 80，宽约 90）
- 三点：巨大的发条采矿机，两条冲压铁臂；肚子是一座锅炉（弱点）；驾驶舱里坐着熄灭的格林。
- 其余：脚下是矿车铁轨，身后的轨道上停着矿车（装着被困的人的那两辆在房间左边，见“物件”）。冲压铁臂画出来约 108 像素长，锅炉喷汽的范围约 112 像素。黄铜外壳，铆钉和管道，烟囱冒煤烟。
- 招式：冲压（一条冲压铁臂抬高，往身前狠狠压下；压下前锅炉发白闪烁，这时打断，它就松开一个被困的人）、矿车（从身后的铁轨上推出一辆空矿车，沿地上的瞄准线滚到墙边）、喷汽（发怒后，锅炉往身体两边喷出滚烫的蒸汽）。
- 蒸汽画成象牙白带灰的团雾，不用星光白。
- EN：`giant clockwork mining machine with two stamping iron arms, a glowing boiler belly, a cockpit with a greyed-out operator inside, rails and ore carts`

**“黄铜亲王”鲍尔**（人约 40，王座宽约 80）
- 三点：富态的商人，金牙，单片眼镜；描金的黄铜铠甲套在丝绸外面；坐在一架装着两门小炮的蒸汽王座上，王座下面的锅炉是弱点。王座冲撞时前缘画出来约 48 像素。
- 其余：金牙、描金和黄铜都用黄铜色 `#c9a24a` 和暗金，不用星光金。开战前坐在长桌尽头（见“物件”的长桌和上座）；打输了不下王座，坐着蒸汽王座从右边开走（剧情离场）。
- 招式：双炮齐射（两门小炮同时往前上方开炮，两发炮弹落在地上标出的圈里）、王座冲撞（蒸汽王座喷着蒸汽往前直冲，地上先画出瞄准线）、炮火覆盖（发怒后，两门小炮连开一排炮弹落满地面，只留两个空当；空当先在地上标出来）。
- 炮弹爆炸用灯火橙。
- EN：`plump merchant prince with gold teeth and a monocle, gilded brass armor over silk, riding a brass steam throne fitted with two small cannons, a glowing boiler under the throne, baroque decoration`

**星影**（重打地下城时的首领，大小同原首领）
- 三点：和原首领一模一样的剪影；身体是半透明的深靛色，边缘一圈冷青色的光；弱点照常（暗金，可打断时星光白闪烁）。
- 其余：没有表情，不说话，不会被点亮。被打倒时裂成夜墨和冷青色的碎片，星核的一点白金光从裂缝里透出来后散掉（星核是星屑，可以用星光金）。
- EN：`exact silhouette of the boss rendered as a translucent deep indigo husk with a cold cyan rim light, ink-like cracks`

**雷纳德**（约 62）
- 三点：年轻的圣骑士团长，短短的金发；白金色铠甲和白披风；塔盾上嵌着一盏圣灯（弱点）。
- 其余：M2 的“请帖”一场里他不战斗，站在落星镇门外。“白金色”铠甲画成象牙白配暗金，不用星光白金（那是主角的颜色）；圣灯熄着。
- M4（王道关首领）：腰间挂一把长剑，整场不出鞘（他不想伤你，所有招式都从塔盾上来）；塔盾画出来约 44 像素（含手臂往前推的长度）；圣灯在首领战里点着（暖白偏象牙白，不用星光白），可打断的前摇时变成星光白闪烁（弱点的规矩）。伸手的那 3 秒：塔盾立在脚边，右手往前伸开，不举盾。认输：单膝跪下，盾牌平放在地上；站起来以后站在原地，手扶剑柄（不拔）。
- 招式：盾推（塔盾往前一撞）、盾冲（举着塔盾往前冲一段，地上先画瞄准带）、圣灯照路（圣灯亮起，沿地面射出一道又宽又白的光，把人往后推；前摇时地上画到墙的瞄准带）、盾墙（发怒后，举着塔盾一步步往前推，地上先画瞄准带）。光用象牙白带暗金边，不用星光白。
- EN：`young earnest paladin commander with short blond hair, white and gold armor, white cape, tower shield set with a holy lantern`

**雷纳德的圣骑士**（约 40，“请帖”一场的背景人物，不战斗）
- 三点：象牙白配暗金的板甲；白披风；塔盾上一盏熄着的圣灯。四个人站成一排，动作整齐。
- EN：`a row of paladins in ivory and antique gold plate, white capes, tower shields with unlit holy lanterns`

**赛勒斯**（约 62）
- 三点：瘦高的大法师，长袍上是星图；半边脸和胡子是老的、白的，另半边是年轻的、黑的（时间实验留下的）；身后浮着一座巨大的沙漏引擎（弱点）。
- M4（星塔首领）：活人，没有熄灭。沙漏引擎约 40 像素高，浮在他背后偏上（弱点的框从他身体中线往后 30 像素，正面的重击也够得着）；首领房的背景是巨大的天文钟，时针、分针挂在墙上。法术的光用星塔蓝带一点奇术紫，不用星光白、不用冷青。倒转：沙漏整个翻过来，砂往上流，他身上的伤口和衣服的破口一处处合上（只是样子回去，人不挪位置）；被打断时沙漏卡住、砂撒一地。认输：坐在一地碎沙里，沙漏引擎裂开掉在身边。
- 招式：星弹（抬手射出一颗飞得慢的光弹）、时针（墙上天文钟的时针脱落，砸在主角脚下和两边，落点先标出来）、倒转（沙漏引擎翻转，回到几秒前受伤之前的样子；标志招式，可打断）、星环（发怒后，沙漏引擎往外推出一圈光环，跳起来能躲）。
- EN：`tall thin archmage in a robe of star charts, one half of his face and beard old and white, the other half young and dark, a huge floating hourglass engine behind him, astronomical clock gears`

**维克多**（约 64）
- 三点：光头带疤的大审判官，黑铁铠甲缠满锁链；背上的罪匣是弱点；一把行刑大剑。
- 夜罚者形态（约 80）：墨黑色、有翼的骑士，冷青色的眼睛，罪匣敞开着。
- M4（审判庭地牢首领）：活人。行刑大剑画出来约 76 像素（含手臂），锁链约 150 像素；罪匣在背上，缝里漏冷青光，是弱点（他转身时看得见）。化身夜罚者：罪匣打开，冷青色的长夜涌出来包住他，长出一对墨黑的翼（翼展约 64），0.8 秒，这段时间是霸体（红黄描边），不是无敌。首领房右边是刑台（见“物件”），玛格绑在上面。处刑斩：他转身面朝刑台，双手把行刑大剑举过头顶，背上的罪匣正对着身后，地上除了他背后那一块全铺满预警红；这一幕就是关键画面 K8。刑台上没人时（修炼场、玛格走了以后）他面朝主角举剑，空出来的照样是他背后那一块；他贴着墙、背后不够 90 像素时，空出来的那一块贴着墙平移进来，盖住他背后剩下的那一截和脚下、身前一小段，宽度不变（`SPEC.md` M4“内容”7）。认输：单膝跪下，行刑大剑插在地上。
- 招式：横斩（行刑大剑往身前横扫）、锁链（从手腕甩出长锁链，打中把人拽过来，地上先画瞄准带）、处刑斩（标志招式，可打断：举剑蓄很久，整片地面除了他背后都标出来）；夜罚者形态加：夜翼俯冲（展翼贴地往前冲，地上先画瞄准带）、罪匣开（罪匣往外喷一圈冷青的冲击环，跳起来能躲）。
- EN：`grand inquisitor with a scarred bald head, black iron armor wrapped in chains, a glowing reliquary box on his back, executioner greatsword, gothic crypt` ／夜罚者：`ink-black winged armored avatar with cold cyan eyes and an open glowing reliquary`

**守阶人赛琳娜**（约 64）
- 三点：熄灭的龙骑士，灰色铠甲；她的龙和她融在一起，化成背后的一对灰翼和手里的螺旋长枪；枪尖上龙的眼睛是弱点。
- M4（星阶首领）：螺旋长枪画出来约 84 像素（含手臂），灰翼单边约 62 像素。龙息是灰白带冷青的冷火（她熄灭了，龙火也冷了；不用灯火橙）。一招接一招，收招几乎不停，被打断时长枪垂下、灰翼收拢、整个人晃一下（硬直长）。被点亮：灰从枪尖往身上褪，灰翼和长枪重新变回一条红鳞的龙，落在她身边；她朝主角行一个骑士礼，带着龙往左走出房间。
- 招式：突刺（长枪往前刺，紧接着翼扫）、翼扫（灰翼往前后一扫）、螺旋冲（长枪平端往前冲一段，地上先画瞄准带）、龙息（枪尖上的龙眼张开，沿地面喷出一道冷火，前摇时画到墙的瞄准带；标志招式）、俯冲（发怒后，展翼飞起，落在主角脚下标出的圈里）。突刺以外的招式前摇时龙眼都发亮。
- EN：`greyed-out dragon knight woman, her dragon fused into grey wings on her back and a spiral lance in her hands, the dragon's eye on the lance glowing, cold cyan veins, crystal stairway`

**赛琳娜的龙（点亮以后，M4）**（约 22 高、44 长）
- 三点：一条红鳞的成年龙，比火花大一圈；一只眼睛上有一道旧疤（就是长枪上那只龙眼）；蜷着睡，喉咙一起一伏透出一点灯火橙（打呼噜）。
- 其余：在落星镇蜷在镇门里面的街面上，紧挨着赛琳娜：头朝镇里（左），尾巴搭过门槛（右）。身子占 x 406 到 450，头在左端，先于人物画（在人后面），赛琳娜和托比站在它后半身前面，头、带疤的眼和喉咙的光不被挡。不画在门楼上：菜单总挡着门楼。只在落星镇出现，不战斗。
- EN：`crimson adult dragon with an old scar over one eye, sleeping curled up on a cobbled street just inside a town gate, tail over the threshold, faint ember glow at the throat`

**大主教奥古斯丁**（约 60）
- 三点：须发皆白、腰板笔直的老人；素白长袍，没有任何装饰；手持摘星杖，杖头是一只空的笼形宝珠（弱点）。
- M4（观星台首领）：活人。摘星杖画出来约 72 像素（含手臂），笼形宝珠约 10 像素，平时暗金，可打断的前摇时星光白闪烁（弱点的规矩）。光用象牙白带暗金边（晨曦教会的白和金），不用星光白。问话的 3 秒：杖立在身边，一只手放下，看着主角，不摆任何架势。打输了：不跪，双手把摘星杖横着递出来，然后杖落在他脚前的地上（见“物件”的摘星杖）。
- 招式：杖击（摘星杖往前一点）、晨光（笼形宝珠一亮，三道象牙白的光柱落在主角脚下和前后，落点先标出来）、摘星（标志招式，可打断：笼形宝珠的笼门打开，把主角往他身前拽，再合上炸一下；前摇时从主角脚下到笼形宝珠画一条瞄准带）、晨曦（发怒后，笼形宝珠举起，光柱铺满地面，只留两个空当，空当先标出来）。
- EN：`upright white-bearded archbishop in a plain white robe, holding a tall staff topped with an empty cage-shaped orb, ruined gothic observatory floating in the sky`

**你的影子**（终幕，约 120）
- 三点：一个和主角一模一样的巨大影子，墨黑色、边缘发冷青色的光；红围巾变成一缕黑烟；胸口是一个星形的空洞（弱点，吸气时发光）。
- 其余：剪影跟着玩家当前的职业和分支变化（血刃的破斗篷、灵阵师的长大衣、剑圣的马尾），头发是一团往上飘的墨；没有脸，只有两点冷青的眼睛。脚下没有影子。
- M6（天洞首领）：画法是主角自己的精灵放大约 3 倍、整个涂成夜墨，外面一圈冷青细边，动作比主角慢、每一帧停得久。影剑画出来约 120 像素（含手臂），影手能伸到 150 像素，围巾的黑烟约 90 像素。胸口的空洞约 14 像素，四角星形：平时是夜墨里一圈暗金细边，可打断的前摇和被灯光照着时变成星光白闪烁（弱点的规矩），发怒后边缘变红。一举一动都是主角的招放大了的样子（每一招怎么放见 `SPEC.md` M6 的表“影子放出来的招”）。
- 招式：大横斩（影剑，往身前横扫）、烟鞭（影围巾，黑烟从身后甩过来，前后都扫到）、夜潮（胸口的空洞，标志招式，可打断：弯下腰吸一大口气，场上的雾和墨色波纹都往空洞里流，再吐出来，一圈贴着地面的夜潮推到墙边）、学来的招（影剑、影手、影子本体、胸口的空洞；枪手的影枪、影腿；魔法师的影杖；刺客的影匕、影链、影弓，跟着玩家放得最多的三个技能，见 `SPEC.md` M6“影子放出来的招”、M8“影子放枪手的招”、M9“影子放魔法师的招”、M10“影子放刺客的招”）。
- 倒下以后（生命打空）：转向房间宽的那一侧单膝跪下，一只手撑地，另一只手缩在身前；全场的墨色都往它胸口流，空洞是暗的。主角停手以后三处一起亮：那只手往前伸开放到地上，空洞发白，天上垂下星光，见“物件”的天洞的星光、影子的手。它自己不再动，挨打掉墨点，不出数字。
- 百星井里的星影：照“星影”卡，深靛半透明；会放学来的招和夜潮，没有举灯的人；打倒了照样碎掉，没有三处可以打的地方。
- EN：`gigantic ink-black shadow of a teenage adventurer with cold cyan edges, the scarf turned into black smoke, a star-shaped hollow in its chest glowing faintly, inside a hole in the night sky`

## 小怪

| 名字 | 大小 | 三点 | EN |
|---|---|---|---|
| 夜泥怪 | 20×14 | 一团被长夜泡透的黑泥；顶上一层硬壳；两点冷青色的眼睛 | `blob of ink-black mud with a hard crust, two cold cyan eye glints` |
| 骷髅兵 | 16×38 | 古战场的骨头被长夜拼了起来；关节里冒着黑烟；生锈的剑 | `skeleton soldier with wisps of black smoke at the joints, rusty sword, cold cyan eye sockets` |
| 炸弹小鬼 | 14×22 | 火做的小鬼，抱着一颗点着的炸弹；咧着嘴 | `small fire imp hugging a lit bomb, mischievous grin, orange flames` |
| 灰狼 | 28×16 | 灰色的狼，身后拖着黑烟；冷青色的眼睛 | `grey wolf trailing black smoke, cold cyan eyes, lunging` |
| 夜蝠 | 12×8 | 成群的黑蝙蝠，翅膀边缘是冷青色 | `swarm of black bats with cold cyan wing edges` |
| 石像鬼 | 24×30 | 教堂屋檐上的石像鬼被长夜唤醒；石头翅膀，长角 | `stone gargoyle awakened by darkness, stone wings, horns, cracks glowing cold cyan` |
| 晶甲虫 | 22×14 | 背上长着星屑结晶的甲虫；结晶就是弱点，打碎就会晕 | `armored beetle with white-gold crystal growths on its shell` |
| 失控发条兵 | 18×30 | 失控的黄铜采矿机器人；一只钻头手；冒着蒸汽（M6：背后一把会转的发条钥匙，蒸汽从头顶的歪烟囱冒） | `runaway brass mining robot with a drill hand, leaking steam` |
| 劫匪喽啰、火枪劫匪 | 16×36 | 星屑劫匪：破皮甲，红头巾，木棒或火枪（活人，打倒后跪地认输） | `scruffy bandits with red bandanas, clubs or muskets` |
| 夜魇（精英） | 30×44 | 没有固定形状的影子，只有一只冷青色的眼睛 | `shapeless shadow wraith with a single cold cyan eye, ink dripping` |
| 星骸魔像（精英） | 32×48 | 坑里的岩石堆成的魔像，胸口嵌着一块星核（弱点） | `rock golem built from crater stones, a glowing star shard core in its chest` |
| 晨曦卫兵、审判官 | 16×40 | 白金铠甲的教会卫兵；黑铁锁链的审判官（活人，打倒后认输）。M4 照下面两行画 | `church guards in white and gold armor` ／`inquisitors in black iron with chains` |
| 晨曦卫兵（M4） | 16×40 | 象牙白配暗金的板甲（不用星光白金）；一杆长枪；左手一面挂着熄灭小灯的圆盾。活人 | `church guard in ivory and antique gold plate, a spear, a small round shield hung with an unlit lantern` |
| 审判官（M4） | 16×40 | 黑铁甲，身上缠着锁链；右手一截长锁链拖在地上，左手一把短锤；兜帽压到眼睛。铁甲底下是酒红色的长袍（M6）。活人 | `inquisitor in black iron with chains wrapped around, a long chain dragging from the right hand, a short mace, low hood` |
| 星塔傀儡 | 20×40 | 星塔的魔法傀儡，身体是黄铜和水晶；头顶悬一圈铜环（M6） | `arcane construct of brass and crystal` |
| 时之残影 | 16×38 | 半透明的紫色人影，动作会倒着放 | `translucent violet afterimage of a mage moving in reverse` |
| 墨影（M6） | 16×38 | 长夜站成的人形，全身夜墨，边缘往下滴；没有脸，两点冷青的眼睛；手里一把墨做的长剑，剑尖一直拖着一滴墨 | `humanoid figure of dripping ink with no face, two cold cyan eye glints, a long blade of black ink dripping at the tip` |

### 小怪的招式（M2 起）

和首领一样，每招从看得见的部位发出；体型小的不放大范围攻击。数值在 `data/monsters.json`。

| 名字 | 招式（部位） | 备注 |
|---|---|---|
| 夜泥怪 | 扑咬（整团身体扑过去） | M2 起照卡重画：夜墨色黑泥、顶上一层灰褐硬壳、两点冷青眼睛；不再是绿色 |
| 骷髅兵 | 挥砍（生锈的剑） | M2 起眼眶改成冷青，关节冒黑烟；剑身画成锈褐 |
| 炸弹小鬼 | 扔炸弹、贴身砸弹（抱在怀里的炸弹） | 眼睛改成灯火橙（不再是星光金）；炸弹平时抱在怀里，扔之前举过头顶 |
| 劫匪喽啰 | 抡棒（木棒） | 活人：打输了跪地认输，然后消失 |
| 火枪劫匪 | 开枪（火枪，地上先画一条瞄准线）、枪托（主角贴身时用枪托往前捅） | 活人；贴身时不后退，改用枪托 |
| 灰狼 | 飞扑（整个身子扑过去） | 三只一群 |
| 失控发条兵 | 钻击（钻头手往前钻，连续两下） | 冒蒸汽；打碎后掉一地齿轮 |
| 星骸魔像（精英） | 砸地（石头拳头往身前砸）、掷石（从身上掰下一块石头扔过去，落点先标在地上） | 精英：前摇和出手时有霸体，提示见“特效”的精英霸体；胸口星核是弱点，霸体前摇被重击打中会打断 |
| 夜蝠（M4） | 俯咬（整个身子扑下来咬） | 三到四只一群，飞在主角胸口的高度，判定照地面的怪算（普攻打得到）；能被浮空 |
| 石像鬼（M4） | 石爪（前爪往前抓）、角冲（低头用石角往前冲一段，地上先画瞄准带） | 石头做的，被打时掉石屑；裂缝里透冷青光 |
| 晨曦卫兵（M4） | 突刺（长枪往前刺）、盾推（圆盾往前一撞，推得远、不疼） | 活人：打输了跪地认输，然后消失 |
| 星塔傀儡（M4） | 光弹（额头的水晶蓄光，射出一颗飞得慢的光弹）、铜拳（黄铜拳往前捶） | 光弹用星塔蓝带一点奇术紫，不用星光白；身体是黄铜和水晶 |
| 时之残影（M4） | 倒放（短杖往前敲一下，0.5 秒后整个动作倒着放一遍，在同一个地方再敲一下） | 第一下打完，地上的预警一直留着到第二下；半透明的奇术紫人影，手里一根短杖。M9：奇术师的旧我也是“过去的人再做一遍”，两样要分得开，见“旧我”那张卡；它自己的画法不变。M10 改（306b）：它和奇术师本人都是紫袍带杖，身子往灰紫压暗一档（`#6a5a96`），头顶浮着半圈倒着走的刻度（七道，三道里一道长，淡紫带深边；有描边时不画）；动作、判定不变 |
| 审判官（M4） | 锁链（长锁链往前甩直，地上先画瞄准带；打中把主角往他身前拽一段）、短锤（短锤往前砸） | 活人；贴身时用短锤，不后退 |
| 夜魇（M4，精英） | 影爪（身体伸出两只影爪往前一扫）、墨潭（冷青的眼睛一眯，主角脚下冒出一滩墨，落点先标出来） | 精英霸体照旧；眼睛是弱点（冷青，不是星光白：夜魇身上没有星核，霸体前摇照样能被重击打断） |
| 墨影（M6） | 连斩（墨剑往前两下，第二下慢半拍）、影跃（整个身子化成一道贴地的墨，往前窜一段，地上先画瞄准带） | 不是人变的，打散了化成一摊墨回到波纹里；影跃窜过主角以后停在背后，接着转身打，不跑开；能被浮空、击倒 |
| 晶甲虫（M4） | 冲撞（低头用甲壳往前冲一段，地上先画瞄准带） | 背上的星屑结晶（星光金，星屑可以用）被重击打中就碎掉，甲虫晕 1.5 秒；每只只碎一次 |

## 场景

每个场景三层：远景（夜空和天洞）、中景、地面。室外都能看见天洞往下滴墨。

| 地点 | 画什么 | EN |
|---|---|---|
| 落星镇 | 心坑边上的哥特式小镇，石头房子和木梁，家家挂灯；中央一座长明灯塔；一条摆满灰像的小巷；镇外夜雾在爬，镇里是暖色。M2 画法见下 | `gothic frontier town of stone and timber at night, lanterns on every door, a tall beacon tower in the square, an alley lined with grey statues, cold mist crawling outside, warm light inside, a vast crater beyond` |
| 黑泥洼 | 被长夜泡烂的洼地，枯树，黑泥，倒塌的小礼拜堂 | `rotten hollow of black mud and dead trees, a collapsed small chapel, will-o-wisps` |
| 旧矿坑 | 废弃的星屑矿，木头支架，矿车铁轨，墙里嵌着发光的星屑，劫匪的营火和赃物 | `abandoned mine with timber supports, ore cart rails, glowing star shards in the walls, bandit campfire and loot` |
| 灰烬林 | 烧成灰白色的林子，树像骨头一样；深处躺着一只巨大的铁笼 | `forest of ash-white bone-like trees, a giant broken iron cage lying deep inside` |
| 发条矿场 | 星坑里的工业矿场，巨大的齿轮、管道、蒸汽、传送带，坑底闪着星屑 | `industrial mine inside a crater, huge gears, pipes, steam, conveyor belts, star shards glowing at the bottom` |
| 黄铜大厅 | 齿轮港行会总部，巴洛克式的黄铜大厅，水晶吊灯，长桌，空着的上座 | `baroque brass hall with crystal chandeliers, a long banquet table with one empty seat of honor, gilded gears` |
| 镜湖 | 一片平得像镜子的黑湖，倒映着满是黑洞的星空；岸边一座小石屋 | `mirror-still black lake reflecting a starry sky full of black holes, a small stone hut on the shore` |
| 王道关 | 两座山之间的哥特式关城，城门高耸，教会的白金旗帜 | `gothic fortress gate between two cliffs, towering portcullis, white and gold church banners` |
| 星塔 | 海崖上的尖塔，内部是巨大的天文钟和旋转的星图，正中是时之引擎 | `spire on a sea cliff, interior with a giant astronomical clock and rotating star charts, a huge hourglass engine at the center` |
| 晨曦大教堂·审判庭地牢 | 白冠城的大教堂，玫瑰窗；地下是审判庭的墓穴和刑台，锁链和罪匣 | `grand gothic cathedral with rose windows, below it crypts and an execution platform, chains and reliquary boxes` |
| 封死的礼拜堂 | 大教堂深处，蛛网和蜡烛，王座上坐着熄灭的国王 | `sealed gothic chapel with cobwebs and candles, a greyed-out king on a throne` |
| 心坑 | 落星镇旁边最大的星坑，坑壁上全是发光的星屑，坑底长出一道水晶阶梯 | `enormous crater with walls full of glowing star shards, a crystal stairway rising from the bottom` |
| 星阶 | 一道盘旋向上的水晶阶梯，脚下是整片大地，头顶的天洞越来越近 | `spiraling crystal stairway into the sky, the whole land far below, a huge black hole looming above` |
| 观星台 | 被水晶托在半空的哥特式观星台废墟，仪式的铁架和断链 | `ruined gothic observatory held aloft by crystal, broken iron ritual frames and snapped chains` |
| 天洞 | 洞里面没有地面，只有一层层悬浮的墨色波纹，远处是星光 | `inside a hole in the sky, no ground, layers of floating ink ripples, distant starlight` |

**落星镇（M2 画法）**：一张 480×270 的静止画面，菜单放在右边，画面主体在左半边。从左到右：灰像巷（一排灰像，凉透的没有光，每尊前面一盏小灯）、冒险者公会（皮普站在门口）、长明灯塔（画面中央偏左，玛格站在塔下）、铁匠铺（炉火）、糖摊、修理摊、坠星酒馆（窗里有人影）、镇口（拱门，门外是夜雾）。点亮的人回来后站到自己的位置上：老霍克在街上提灯走来走去，布鲁诺在铁匠铺，蒂莉在糖摊，哈罗德和格林在修理摊，芬恩和莉拉在酒馆门口，托比在镇口。窗户的灯按点亮人数分三档亮起（0 到 3 人约四成，4 到 8 人约七成半，9 到 12 人全亮）。夜空有星星和天洞，没有月亮。（M6，183d：天上的天洞挪到灯塔和菜单之间，约 (209, 48)，半宽 29，横屏手机上菜单也不挡住它。）

**镇门（M2 的“请帖”一场）**：落星镇的拱门外，一个和地下城一样能走能打的房间：左边是镇门和举着灯的镇民，右边是雷纳德，身后四个圣骑士站成两排两列，中间立着旗杆和请帖。

**训练场（M3 的“三位师父”一场，也是修炼场的背景）**：冒险者公会后院的沙土场，一个能走能打、没有怪的房间。木栅栏围着；靠墙一排兵器架，架上有巨剑、太刀、短剑（M3.6 照新名字改）；地上三根木桩（师父各站一根的左边）；栅栏上挂着几盏灯（灯火橙）；栅栏后面是镇子的屋顶和长明灯塔；夜空有星星和天洞，没有月亮；最右边是回公会的木门。
- M3.6 起：木门左边钉一块木牌（约 16×12，木褐底、暗金钉子），还不能拜师时牌子上方浮一行界面小字（`STORY.md`“M3.6 用的文案”），能拜师以后不写字。木牌是背景，打不坏，不挡路。
- EN：`sandy training yard behind a guild hall at night, wooden fence, weapon racks holding greatswords katanas and short swords, three straw training posts, lanterns hanging on the fence, rooftops and a tall beacon tower beyond, a wooden door on the right`

**第一章的房间（M6，180）**：五座各画各的，每座三层（远景走得最慢，地面跟着人走），三间的布置都不一样，首领房多一样东西。四座室外的，天洞在横屏里不管镜头走到哪都看得见（竖屏只看得见画面的一段，走到房间两头时可能在画面外），往下滴墨；没有月亮。地面都压在暗的一档，预警红、掉落、描边画在上面一眼看得清；背景里没有星光白，星光金只画星屑。
- 黑泥洼：远景是矮山和歪着的尖塔；中景是垂着枝条的枯树、歪墓碑、陷进泥里的木栅栏；地面是黑泥、积水、垫脚的木板。光是冷青的鬼火，慢慢飘。首领房：倒塌的小礼拜堂（三扇空的尖拱窗、滑下来的屋梁、半埋在泥里的钟）。
- 旧矿坑：塌了顶的矿坑，从缺口看得见夜空和老矿坑的台阶；中景是岩壁、木头支架、挂着的提灯、石缝里的星屑、矿车和木箱；地面是踩实的土和矿车铁轨。光是营火橙。首领房：劫匪的营火和一堆赃物（木箱、麻袋、烛台、画框）。
- 灰烬林：远景是一排排越来越淡的树干；中景是骨头一样的树、像肋骨的倒木、铁链吊着的小铁笼；地面是积灰和烧焦的树根。光是灰白，灰一片片往下飘。首领房：大铁笼周围的树都折断了，地上一道拖痕，头顶垂着断链。
- 发条矿场：远景是星坑的边沿、烟囱和工棚，坑底闪着星屑；中景是会转的大齿轮、管道和气压表、走着矿石的传送带、炉子；地面是铆钉铁板和铁栅。光是炉火和蒸汽里的橙。首领房：最大的一组齿轮、大一圈的炉子、坑边的一堆星屑。
- 黄铜大厅（室内，没有天洞）：远景是酒红墙板和高窗；中景是镀金的柱子、帷幔、历任会长的画像、座钟、水晶吊灯；地面是棋盘大理石和一条暗酒红的长毯（比预警红暗得多）。光是吊灯的暖金（黄铜色）。首领房：长桌背后的墙上一枚行会的大齿轮徽。
- 门框跟着换：黑泥洼、灰烬林是石头，旧矿坑是木头，发条矿场、黄铜大厅是黄铜。
- 百星井里：中景和地面照这里画，远景照旧是井壁，火都灭着（营火、提灯、炉子、吊灯）；混进来的剪影从新画的中景里剪（枯树、支架、骨树、齿轮、柱子）。

**第二章的房间（M4）**：照上面场景表的画法，每座三层（远景夜空和天洞、中景、地面），没有月亮。首领房各加一样东西：
- 王道关：关城的城门洞在画面中间偏右，铁闸门吊在半空，雷纳德站在门洞前；两边城墙上挂教会的白金旗（象牙白配暗金）。
- 星塔：塔里，背景一面墙是巨大的天文钟（时针、分针看得清，赛勒斯的“时针”就是从这里掉下来的），地上一圈圈星图刻线。
- 审判庭地牢：墓穴的石拱，地上铺黑石板；右边是刑台（见“物件”），刑台后面墙上挂着一排罪匣。
- 封死的礼拜堂（审判庭地牢第 3 间，没有怪）：蛛网、烧剩一半的蜡烛、碎了一角的玫瑰窗；正中是王座上的国王（见“物件”）。整间比别的房暗一档，没有任何指引的光。
- 镜湖（幕间，没有怪）：湖面平得像镜子，倒映着满是天洞的星空；左边是岸和奥娜的小石屋，奥娜站在湖边的石头前；右边是出口（一条岸边小路）。主角能在湖边浅水里走，脚下泛一圈圈涟漪。
- 星阶：盘旋的水晶阶梯，画成一层层水晶平台；远处是整片大地和点点灯火，头顶的天洞一间比一间大。
- 观星台：被水晶托在半空的观星台废墟，仪式的铁架和断链；首领房正中是当年吊铁笼的铁架，头顶就是最大的天洞（往下滴墨）。

**第二章的房间，加细（M6，181）**：画法照“第一章的房间（M6，180）”（三层、三间不一样、地面压暗、没有月亮），上面列的东西都在，另外：
- 王道关：远景是两座山崖夹着的主堡尖塔；中景是带垛口的城墙、突出来的塔楼、教会的旗、铁火盆、长枪架；地面是被车轮压出辙的石板路。第一间的城墙塌了一段。光是火盆的橙。首领房：尖拱城门、半吊的铁闸，门洞尽头看得见一线夜空。
- 星塔（室内，没有天洞）：远景是塔壁和一排尖拱高窗，窗外是夜里的海；中景是蓝石柱、书架、会转的浑天仪、大望远镜、钉着的星图；地面是深蓝大理石，刻着星图的圈和星座。光是窗外的冷蓝和小铜灯。首领房：直径约 150 的天文钟，时针和分针会走。
- 审判庭地牢（室内，没有天洞）：远景是一重重的拱顶；中景是束柱和尖拱、放骨头的壁龛、石棺上的骑士像、空镣铐；地面是黑石板，有些刻着看不清的名字。光是墙脚几丛蜡烛。首领房：刑台后面一整排罪匣，缝里漏冷青。
- 封死的礼拜堂：玫瑰窗碎了一角，看得见外面两三颗星；烂掉的酒红帷幔；柱头两边的蛛网；蜡烛有一半灭了，离王座都远。
- 星阶：远景的天洞一间比一间大，脚下是大地、河和村子的灯；中景是绕着水晶柱盘上去的阶梯；地面是切成大块斜面的水晶。光是水晶里的冷蓝。首领房：断成两截的水晶门。
- 观星台：远景是天洞、云和很远的大地；中景是断掉的尖拱、塌了的穹顶肋骨、仪式的铁架和断链、抓着基座的水晶；地面是磨旧的石板，刻着仪式的圈。首领房：当年吊铁笼的大铁架，头顶是最大的天洞。
- 门框：王道关、审判庭地牢、观星台是石头，星塔是黄铜镶蓝石，星阶是水晶。
- 镜湖：天上六个大小不一的天洞，水里倒着六个；岸上是奥娜的小石屋（尖顶、圆窗、屋檐下晾着星图）、枯树、芦苇；右边是上坡的小路和一根挂着灭灯的木桩。奥娜杖头的镜片平时是旧象牙色，不用冷青。
- 训练场：木板栅栏、三个兵器架（巨剑、太刀、短剑）、草捆、圆盾、木桶；栅栏后是一片屋顶和亮着的灯塔；沙地有耙过的纹和踩出来的坑。
- 镇门：带垛口的城墙、一座塔楼、敞开的拱门，门里是亮灯的街；门外的土路有车辙。雷纳德和圣骑士照重画后的首领和晨曦卫兵画。
- 落星镇：位置照 M2 画法不动，房子、瓦顶、木梁、石墙都加细；公会的屋顶立一枚黄铜四角星。镇上的人各加一圈酒红黑的轮廓。赛琳娜在镇上约 42 高（战斗里照旧 64），菜单挡不住任何人的头。
- 百星井：第二章五座的剪影也从新画的中景里剪；第 1、2 层的井口画在管道和吊链前面，外圈砌一圈石头；第 10 层以后的矿脉短一些、暗一档。

**百星井（M5.5，`WORLD.md`“百星井”）**：不是一张固定的图。每间房是从已有地下城的房间拼来的，就照那一座的中景和地面画，再换掉远景、加上井里才有的几样东西。
- 远景：换成井壁。深靛和夜墨的粗石，一道道木褐的支架斜撑着；石缝里嵌着星屑（星光金小点），越往下越多、越亮：第 1 层零星几点，第 5 层连成细线，第 10 层以后是一条条发光的矿脉。第 1、2 层画面顶上能看见井口外的一小块夜空（一圈星，正中一个小天洞，没有月亮）；第 3 层起看不见天。
- 两边：画面左右边缘各一条竖着的井壁（约 16 像素宽），钉着掘井队的旧灯钩，大多是灭的。
- 越往下越乱：第 4 层起，中景的一半（左或右，由这一层的种子定）换成另一座地下城的中景剪影，交界处一道竖着的冷青细裂缝；第 8 层起，地面的纹样也是两座拼在一起的。层的横幅下面一道冷青细线（见下面“界面”的“下井的 HUD”）。
- 越往下越危险：第 4 层起画面最下沿一直有一层薄薄的夜雾（照特效“夜雾”），越往下越厚，最厚不超过 12 像素（不挡脚，人和预警都画在雾上面）。捞星的夜雾涨上来时见特效“夜雾（捞星，M5.5）”。
- 首领房：照这个首领原来的首领房画（星影的样子），剧情物件一律不画（铁笼的锁柱、上座、矿车里的人、刑台上的人、王座上的国王、摘星杖）；远景照样换成井壁。
- 每层最后一间：打完以后左半边的井灯亮起来，最右边放下井口的吊笼；巡井的那几层，中间浮起三团残光（见“物件”）。
- 三点（480×270 下认得出）：左右两条井壁和斜撑的木架；石缝里的星屑矿脉；深处画面下沿的夜雾。
- 配色：井壁 夜墨、深靛、石墙灰；木架 木褐；星屑 星光金、星光白；夜雾 夜墨、冷青；灯火只在井灯和旧矿灯上（灯火橙）。
- EN：`vertical mine shaft deep underground, rough dark stone walls with slanted timber supports, glowing star-shard veins in the cracks growing brighter with depth, fragments of other ruined places bleeding through a thin cyan crack, ink-black mist creeping along the floor, no sky, no moon`

**天洞（M6，终幕）**：三间，都没有天、没有墙、没有月亮。
- 远景：夜墨里一层层横着的墨色波纹，慢慢往外荡，波纹的边是冷青细线；很远的地方零星几点小星光（剩下的星星，2 像素以内，星光白）。
- 中景：悬着几块从星阶带上来的碎水晶，倒着的一截观星台铁架。
- 地面：一片平的墨，踩上去、打上去都泛开一圈冷青的细波；往下看得见一小片灯火（落星镇，灯火橙的小点，跟着点亮的人数变多，约画面宽的五分之一，一直在正下方）。
- 首领房：波纹朝正中的影子收拢；天洞的边沿在画面最上面围成一圈冷青。
- 三点（480×270 下认得出）：一层层墨色波纹；脚底下那一小片灯火；踩出来的冷青波圈。
- 百星井混进来时的中景剪影：几道叠着的波纹弧线。
- EN：`inside a hole in the night sky, no ground, layered ink-black ripples with faint cyan edges, floating broken crystal and an upside-down iron frame, a tiny cluster of warm town lights far below underfoot, a few distant stars, no moon`

只在设定里出现的地方（以后的职业和地区用）：北境雪原（雪、狼、血誓部的帐篷）、剑冢（插满剑的古战场）、龙脊山（火山和龙巢）、鸦巢（下城区的地下迷宫）、灰林猎人小屋（林中木屋，挂满兽皮和陷阱）。

## 物件（M2 起）

剧情和地下城里会被打、被站上去、会动的东西。都用代码画。

| 物件 | 大小 | 三点 | 用在哪 | EN |
|---|---|---|---|---|
| 灰像 | 和本人一样高 | 本人的剪影，全身灰像灰 `#8d8f99`；身上爬着冷青色的细纹；胸口透出一点暗金色的微光（还温着） | 旧矿坑的布鲁诺、灰烬林的蒂莉。敲三下点亮 | `grey stone statue of a person with faint cold cyan veins and a dim warm glow in the chest` |
| 木桩 | 约 36 | 一根插在地上的木桩，横着一根木条当手臂；裹着草垫，草垫上缠一圈红布 | 吸收星核后出现在首领房，试招用；不还手，不会倒 | `wooden training post with a crossbar arm, wrapped in straw padding and a strip of red cloth` |
| 铁笼（首领房） | 约 120 高、160 宽 | 一只倒在地上的巨大铁笼，栏杆弯折；笼顶有黄铜铰链和星塔的圆环纹样；笼门敞着 | 灰烬林首领房的背景；打完哈罗德后，笼子前面那根黄铜锁柱可以敲三下砸烂 | `giant toppled iron cage with bent bars, brass hinges and star-tower ring motifs, door hanging open` |
| 图纸 | 约 10 | 一卷发黄的纸，一角盖着两个印（太阳纹、圆环纹） | 哈罗德被点亮后掉在地上 | `rolled yellowed blueprint with two wax seals, a sun and a ring` |
| 矿车（装人） | 约 24 高、32 宽 | 一辆生锈的矿车，车斗里坐着一个人（芬恩抱鲁特琴、莉拉抱手鼓），车轮被一只铁夹扣在铁轨上 | 发条矿场首领房左边，两辆 | `rusty ore cart on rails clamped in place, a bard sitting inside` |
| 长桌和上座 | 桌约 200 宽 | 一张铺着酒红桌布的长桌，摆满黄铜餐具和烛台；靠近门的这头空着一把高背椅（上座），椅背上镶着行会的齿轮纹 | 黄铜大厅首领房的背景；走进上座站一下就是坐下；站进上座时椅子前面地上画一圈黄铜色（`#c9a24a`）进度，1 秒填满 | `long banquet table with a wine-red cloth, brass tableware and candelabra, an empty high-backed seat of honor with a gear crest` |
| 旗杆和请帖 | 杆约 90 | 一根白色木杆，顶上挂着教会的白金小旗，杆身中段钉着一封盖着太阳纹火漆的信 | 章末“请帖”，落星镇门外。打旗杆三下把请帖砍下来，或者跳起来够到请帖收起来。主角离旗杆 90 像素内、还没做选择时，请帖每 1.5 秒左右轻轻晃一下（左右 2 像素），提示它可以拿 | `white wooden banner pole with a small church pennant, a sealed letter nailed halfway up` |
| 星核 | 约 8 | 一块棱角分明的大星屑，星光金，中心星光白 | 首领被打赢后从弱点里飞出来（吸收星核） | `large faceted star shard glowing white-gold` |
| 木桩·精英（M3） | 约 48 | 比木桩粗一圈，两根木条手臂，腰上箍一圈铁 | 修炼场 | `thick wooden training post with two crossbar arms and an iron band` |
| 木桩·首领（M3） | 约 66 | 一根粗木柱，横木双臂；胸口钉一枚暗金的铁结（弱点：还手的前摇时变成星光白闪烁） | 修炼场；首领体型的木桩 | `massive wooden training pillar with crossbar arms and an antique gold iron knot nailed to the chest` |
| 瓶子（M8） | 约 9 高 | 三个绿玻璃空瓶，排在一根横木上（横木架在两只木桶上，离地约 24）；瓶口塞着布 | 枪手开场的训练场。打中一下就碎成七八片绿玻璃碴，不能复原；近战也打得碎 | `three empty green glass bottles lined up on a plank between two barrels` |
| 泡泡（M9） | 约 12 | 三个烟灰色的大泡泡，里面卷着一点颜色，晃晃悠悠飘在离地 30 到 50 的地方，会自己慢慢躲开一点 | 魔法师开场的训练场。飞弹追着它拐弯，打中就“噗”地散成一缕烟；近战也打得破 | `three smoky grey soap bubbles drifting slowly, a swirl of color inside` |
| 冒烟的瓶子（M9） | 约 7 | 温蒂从兜里摸出来扔的小玻璃瓶，拖一条黄绿的烟；落点照敌人的预警画一圈预警红 | 炸开只有一团烟，不掉血；没躲开的，主角脸上黑 1 秒 | `small glass vial trailing yellow-green smoke` |
| 草人（M10） | 约 34 | 麦草扎的人，套一件破围裙，胸口画着歪歪扭扭的靶子；插着飞刀会晃，被打散了自己立起来 | 刺客开场的训练场，两个 | `straw practice dummy in a torn apron with a crooked target painted on the chest` |
| 钱袋（M10） | 约 8×11，连描边 | 一只打着补丁的小皮袋，比大衣亮一档，深描边（283 试玩：约 6 像素、颜色接近大衣时 1 倍下看不见），挂在独眼凯大衣背后的钩子上，跟着他转身晃；拿到时“叮”一声飞回主角腰上 | 开场的道具，不是掉落物，不发光 | `tiny patched leather coin pouch dangling from a hook` |
| 捕兽夹（M10） | 张着 16×5，合上 10×9 | 两排铁牙往外张着，中间一块踏板，边上缠着苔草；苔草是猎绿的亮面，踏板上一点星光金（自己人的记号） | 张好以前两排牙慢慢撑开（0.2 秒）；踩中的一瞬间合上，铁屑飞起来，夹在敌人脚上直到松开 | `open iron bear trap with two rows of teeth, moss tied around the rim, a small golden dot on the plate` |
| 爆炸陷阱（M10） | 14×6 | 一只埋了一半的陶罐，罐口一圈红绳，绳头连着一根绷着的细线 | 踩中先“嗤”地冒一下火星，再炸开灯火橙的一圈，碎陶片乱飞 | `half-buried clay pot tied with red cord, a taut tripwire` |
| 营火（M10） | 18×20 | 三根柴搭成的小火堆，火苗随着剩下的时间变矮；火边的草地映出一圈暖色 | 火是灯火橙；半径 70 的那一圈只有很淡的暖光，和敌人的预警红分得开 | `small campfire of three crossed logs, warm glow on the grass` |
| 毒雾、毒沼（M10） | 半径 70（蛇医 3 件 95）／ 95 | 雾：毒黄绿的薄烟贴地翻卷，三成不透明；沼：地上一滩冒泡的深绿，边上一圈亮的毒黄绿 | 压在人物和预警下面；雾里的敌人看得见轮廓 | `low rolling sickly green mist` ／ `bubbling dark green puddle with a bright toxic rim` |
| 转靶（M11） | 约 44 高，横臂 50 长 | 一根柱子顶着一条横臂，一头钉着一面破圆靶，一头吊着一只打补丁的沙袋；沙袋上画着一张气鼓鼓的脸 | 骑士开场的训练场；打一下靶子，沙袋转过来还你一下，转来以前横臂先往后荡 | `quintain training post with a spinning crossbeam, a cracked round target on one end and a patched sandbag with an angry painted face on the other` |
| 墙头（M11） | 宽 34、高 40（朝左的这一头） | 院子右边伸出来的一截矮石墙，后面接到栅栏，不是孤零零立着一块：几层旧石头，顶上一块压顶石，墙脚有青苔，左边磕白了几块 | 骑士开场里把草人推上去的墙；人和草人都穿不过去，从下面绕；去门口的直路不挨着它 | `short end of an old low stone wall running back into a wooden yard fence, a coping stone on top, moss at the foot, pale scuffs on one side` |
| 圣域（M11） | 半径 90 的扁圆 | 地上一圈手画似的烛纹，十二支小蜡烛的影子围成一圈；平时很淡，每亮一下从中心往外推一道晨曦杏的光 | 圣骑士铺的地；画在所有预警下面 | `faint circle of twelve candle silhouettes drawn in light on the floor, a ring of apricot light pulsing outward` |
| 地上的裂缝（M11） | 宽 14、长 160 | 一道曲曲折折的缝，两边的石板翘起来；缝里一线星光金，很快凉掉 | 重锤 | `jagged floor crack with tilted slabs and a cooling gold glow inside` |
| 光路（M11） | 宽 26、长到冲过的地方 | 地上一条晨曦杏的带子，边上毛毛的，走在上面脚印会亮 | 光之冲锋身后，四秒 | `soft-edged ribbon of apricot light along the floor` |
| 刑台（M4） | 约 70 高、60 宽 | 一座黑铁高台，三级台阶；台上一根立柱，锁链把人绑在柱上；台边挂着两只小罪匣，缝里漏冷青光 | 审判庭地牢首领房的右边，玛格绑在上面（照“captive”：打断处刑斩就松开）；敌人打不到它，不挡路。刑台是房间的摆设，玛格在不在都画：她松了绑走掉以后、重打时已经救回，台上只剩立柱，柱上垂着一截断开的锁链（2026-12-14 补） | `black iron execution platform with three steps, a post with chains binding a person, two small reliquaries leaking cold cyan light` ／空的：`empty black iron execution platform, a broken chain hanging from the post` |
| 王座上的国王（M4） | 约 48 高、28 宽 | 一把褪色的高背王座，王座上坐着熄灭的奥德里克国王（灰像的画法：灰像灰、冷青细纹，胸口一点暗金微光，还温着）；王冠歪在一边 | 审判庭地牢第 3 间（封死的礼拜堂）的正中；敲三下点亮，没有任何提示。点亮时灰从王冠往下剥落，袍子回到酒红（见“落星镇的人”的国王），他站起来往左走出房间。王座是礼拜堂的摆设：国王走了以后、重打时已经点亮，都留着一把空王座，椅面上落着一层灰（2026-12-14 补） | `faded high-backed throne with a greyed-out old king slumped on it, crown askew, faint warm glow in the chest` ／空的：`empty faded high-backed throne covered in dust, sealed gothic chapel` |
| 摘星杖（M4） | 约 72 | 一根细长的白木长杖，杖头是一只空的笼形宝珠（暗金，笼门敞着）；平放在地上时一头微微翘起 | 观星台首领打输以后落在他脚前；主角走过去碰到就拿起来 | `tall pale wooden staff topped with an empty open cage-shaped orb, lying on the floor` |
| 弹回来的光（M4） | 约 10 | 一团贴着地面慢慢飞的星光白金光球，后面拖一截光尾 | 镜湖，奥娜用手杖弹回来；主角的光，所以可以用星光白金 | `slow glowing white-gold orb of light skimming over still water with a short trail` |
| 井灯（M5.5） | 约 44 | 一根黑铁灯柱，顶上一只弯钩，旁边从上方垂下一根绳（连到井口的绞车）和一只小吊笼；钩上挂一盏掘井队的矿灯（灯火橙，玻璃罩上一圈铁丝）；灯下地上一圈暖光（半径 30，压扁成椭圆） | 百星井每层最后一间的左半边。没打完时灯是灭的、没有光圈；打完点亮。站进光圈：光圈外沿一圈灯火橙的进度，1 秒填满就回镇（照黄铜大厅上座的进度画法）。打不坏，不挡路 | `black iron lamp post with a hooked arm holding a caged miner's lantern, warm orange light pooling on the ground` |
| 井口（M5.5） | 约 48 宽、40 高（BACKLOG 150 起黑洞拉到整条可走纵深，和判定对齐，见 DECISIONS 2026-12-21） | 地上一个方形的黑洞，木框；洞口上方一个木头绞车架和一根绳；一只黄铜边的铁笼吊在洞口（下井的吊笼） | 百星井每层最后一间的最右边。没打完时只有空绳；打完吊笼放下来，主角走进去：吊笼往下沉，画面暗一下（不超过 0.6 秒），进下一层 | `square shaft opening in the floor with a timber frame, a wooden winch and rope above, a brass-rimmed iron cage lift hanging at the mouth` |
| 残光（M5.5） | 约 10 | 一片尖角的星光碎片（三角形，星光白芯、星光金边），慢慢上下浮；里面一个 3×3 的小记号（枪手的几个在同样大小里画 5×5，227；每种残光一个，见“残光的特效”）；身后一截短光尾 | 巡井每层最后一间打完以后，中间浮起三团，间隔约 60 像素。被打中：碎片碎成一串光点钻进主角胸口的印记（0.4 秒，不锁操作），另外两团往下沉进井口散掉。主角的光，所以可以用星光白金；不挨打、不画描边 | `small floating shard of white-gold starlight with a faint trailing glow and a tiny glyph inside` |
| 旧矿灯（M5.5） | 约 84（从箱脚到灯顶；箱子站得比井灯靠前，画 84 才比井灯高一截，BACKLOG 156） | 比井灯高一截的灯柱，两盏矿灯；灯下一只铁皮箱（木褐、暗金包角、一把挂锁）；箱盖上一层薄灰 | 探底每 5 层的最后一间，井灯旁边。敲三下：挂锁掉下来，箱盖弹开，蹦出东西（掉落照常有光柱）。敲过的箱子开着，不再给 | `tall old lamp post with two miner's lanterns, an iron-bound wooden chest with a padlock at its foot, dusty` |
| 影子孩子（M6） | 约 20 | 主角缩小一半的墨影，两点冷青小眼睛；学主角的动作，慢半拍；每学会一个技能，胸口多亮一个星光白小点（一共三个）；背后一团很淡的冷青光，暗墙角里也看得见；手机上摇杆压着它时照首领的规矩变淡 | 旧矿坑到观星台每座一间，怪清完以后从离门远的墙角冒出来（一摊墨往上长出来），从墙角第一次进画面算起约 8 秒后缩回去。学完三个：跑过来钻进主角脚下的影子里，主角的影子边缘亮一圈星光白细线，以后每多一块碎片这一圈多亮一点。打不到、不挡路、不画描边 | `tiny ink-black child silhouette copying the hero's pose half a beat late, two small cyan eyes, up to three white light dots on the chest` |
| 举灯的光（M6） | 约 30 宽、90 高 | 一道从脚下的灯火里照上来的暖光柱（灯火橙往上渐淡），柱底一盏小提灯的影子；柱子两边的夜潮分开绕过去 | 终幕夜潮推到主角跟前时，或者影子吸气时被重击打断的那一刻（171），亮在主角站的地方，亮一次就灭（1 秒里往下收）。高矮跟着还亮着几盏（171）：60 + 2.5 × 盏数，12 盏约 90，最后一盏约 60。影子挡在前面时（吸气被打断，主角多半正贴着它），在影子前面再画一层淡的光柱，高矮和站在光里的主角都看得出来（171 试玩）。柱脚边写举灯的人的名字。灯火橙，不是星光白 | `a warm lantern-orange column of light rising from far below through dark ripples, a black tide parting around it` |
| 天洞的星光（M6） | 光柱约 24 宽，星约 14 | 从画面最顶上垂下来的一道星光白光柱，离地 60 像素的地方悬着一颗慢慢转的四角星，星下面几粒往上飘的光点 | 影子倒下、主角停手以后，出现在影子身前约 240 像素（房间宽的那一侧）。跳起来的攻击、挑天斩这类够得高的招打得到；打中一下就是《归天》 | `a shaft of white-gold starlight falling from above with a slowly turning four-pointed star hanging in it, motes rising` |
| 影子的手（M6） | 约 40 宽、26 高 | 影子往前伸开放在地上的一只大手，掌心朝上，墨从指缝往下滴；掌心一点暗金的微光（还温着，和灰像一样）；碎片不到 5 块时是攥紧的拳头，没有光 | 影子倒下、主角停手以后，放在它身前约 120 像素。摊开的手敲三下，每一下灰墨褪一截、露出银灰；第三下就是《新月》。拳头敲上去只掉墨点，攥得更紧 | `a huge ink-black open hand resting palm up on dark ripples, a faint warm glow in the palm` ／攥着的：`a huge clenched ink-black fist` |

木桩还手（修炼场，M3）：横着的木条手臂往后拧、再往前扫（小怪和精英体型是近身单体，首领体型是近身大范围，前摇时木条抬起、首领体型的铁结发白）。判定不超过木条画出来的长度（40 / 52 / 70 像素）。

**M9 起的四张卡**（训练场里站着，不战斗；身上都不用星光白金）

**温蒂**（约 36；开场「温蒂的课」，也住在落星镇的公会后院）
- 三点：一顶塌了尖的破宽檐帽；斗篷上缝着十来个口袋，每个口袋塞一只小瓶，有几只在冒烟；一边眉毛烧没了。
- 其余：歪歪斜斜靠着训练场的草捆，打哈欠；没有法杖（给你了），两只手插在口袋里。
- 配色：褪色的星塔蓝、木褐、瓶子各种暗色；烟用石墙灰和毒黄绿，淡。
- EN：`scruffy wandering witch slouching against a hay bale, a collapsed pointed hat, a cloak with a dozen stitched pockets full of small smoking vials, one eyebrow burnt off, yawning`

**伊莎贝拉**（约 42）
- 三点：长发从正中分成两半，左红右冰蓝，被两股风往两边吹；一只手套焦黑，一只手套结霜；胸前一枚星塔的铜徽，被她掰弯了。
- 其余：站不住，脚尖一直点地；说急了（她说话的时候），她身后的草捆一头冒烟、一头结霜。手套和徽章画大一档，底下垫墨色（272）。
- 配色：酒红偏亮的红发、幽蓝白的蓝发、深靛长袍、暗金徽章；不用披风红。
- EN：`impatient star tower elemental master, long hair split down the middle into fiery red and ice blue blown apart by two winds, one scorched glove and one frosted glove, a bent bronze tower badge`

**卢恩**（弯着腰也有约 48，三位师父里只比赛勒斯矮；272 从约 40 加高）
- 三点：很瘦很高，弯着腰，像怕碰到门框；左肩趴着一只光精灵，他说话前先侧过头听它；胡子编成一条细辫，辫梢系着一只小音叉。
- 其余：袍子上全是抓痕和牙印；脚边常有一只火蜥蜴在打盹。
- 配色：翠绿滚边、褪色的苔绿袍、象牙白的光精灵（照敌我规矩不用星光金）。
- EN：`very tall stooped summoning master tilting his head to listen to a small light sprite on his shoulder, beard braided into one thin plait with a tuning fork at the end, robe full of claw marks`

**赛勒斯在训练场**（M9；约 62，就是他的首领画法，背后不带沙漏引擎，不战斗）
- 三点：一半黑一半白的脸和胡子、星图长袍照他的首领卡；背后没有沙漏引擎，手里托着一只巴掌大的小沙漏；两只手很干净，像刚下课。
- 其余：站得很直，离另外两位远一点（272：两两的间距 230 和 320）；小沙漏流完了，他就轻轻翻过来，一直这样。
- EN：`tall thin archmage standing calmly in a training yard, half his face and beard old and white, half young and dark, star chart robe, turning a palm-sized hourglass over in one hand`

## 剑士的史诗武器

都是大剑，约 30 像素长。M5 补齐十把的配色和 EN（饿狼、不眠、剑匣是 M5 新加的卡）。史诗是掉落物、也是主角的东西，可以用星光白金；不用冷青和夜墨（那是长夜和敌人的）。

| 名字 | 三点 | 配色 | EN |
|---|---|---|---|
| 流星雨 | 深蓝色的剑身里嵌着星星点点的星屑；挥动时洒下星光；剑格是一颗四角星 | 深靛剑身、星光金的星屑点、星光白的剑格 | `deep indigo greatsword with glittering star shards set in the blade, a four-pointed star crossguard, starlight falling as it swings` |
| 雷鸣 | 剑脊上一道闪电状的银线；剑身周围爬着细小的电弧 | 石墙灰剑身、象牙白的闪电线、星光白的细电弧 | `grey greatsword with a zigzag silver line along the spine, tiny pale arcs of lightning crawling over the blade` |
| 回旋 | 剑身细长，绕着三道不落地的光环 | 象牙白剑身、暗金剑格、三道星光金的细环 | `slender ivory greatsword circled by three floating rings of golden light` |
| 破绽 | 通体乌黑，平时没有任何光；只有打断成功时整把剑亮一下 | 深夜蓝近黑的剑身（不用纯黑）、酒红的握柄；亮的那一下是星光白 | `matte near-black greatsword with no shine at all, a wine-red grip, flaring white for a single instant` |
| 饮血者 | 暗红色的剑身上有血槽，血槽里的血会流动 | 酒红剑身、血红的血槽（一格格往下流）、暗金剑格 | `dark wine-red greatsword with a blood groove, crimson blood flowing slowly down the fuller` |
| 饿狼（M5） | 剑身宽而短，刃口一排锯齿像狼牙；护手是两颗弯弯的獠牙；剑柄缠着一圈灰狼皮 | 石墙灰剑身、象牙白的獠牙护手、木褐和灰白的狼皮 | `broad short greatsword with a serrated edge like wolf teeth, a crossguard of two curved fangs, grip wrapped in grey wolf fur` |
| 镇魂 | 剑身上刻满符文，剑柄挂着一串魂灯 | 深靛剑身、幽蓝白的符文、三盏幽蓝白小魂灯 | `greatsword etched with runes, a string of small pale ghost-blue soul lanterns hanging from the hilt` |
| 不眠（M5） | 宽刃长剑，剑尖沾着土（像沃伦那一把）；剑格正中镶一枚睁开的眼形宝石，一直亮着 | 石墙灰剑身、木褐的土、幽蓝白的眼形宝石 | `broad longsword with earth caked on its tip, an open eye-shaped pale blue gem set in the crossguard, always glowing` |
| 千刃 | 剑身像是由许多片薄刃叠成的，挥动时会散开再合拢 | 象牙白的薄刃一片叠一片、暗金的铆钉 | `greatsword made of many thin overlapping blades that fan apart and close again as it swings` |
| 剑匣（M5） | 剑身宽厚像一只长匣，侧面一道缝，缝里露出另一把剑的剑尖；匣面暗金包边 | 象牙白匣身、暗金包边、缝里一点星光白的剑尖 | `thick box-like greatsword with a slit along its side revealing the tip of a second hidden blade, antique gold trim` |

**拿在手里（M5）**：主角身上照旧不换装（防具、首饰不画），只有史诗武器画在主角手里：剑身照上表的配色和三点（30 像素里只画剑身颜色、一两处纹样和特色的光）。剑圣换成太刀、双刀、光剑时，那把兵器的刀身换成这把史诗的剑身颜色，特色的光照旧。普通、高级、稀有、神器的武器照旧画主角原来的那把剑。

## 枪手的史诗武器（M8）

都是转轮手枪或短铳，约 14 像素长（双枪客两只手各一把，画成一对；重炮手觉醒里不画在手上，画在胸架内侧的枪套里）。规矩照剑士的史诗：可以用星光白金，不用冷青和夜墨。

| 名字 | 三点 | 配色 | EN |
|---|---|---|---|
| 礼花 | 枪管是一截彩纸糊的短筒；枪口像花瓣一样翻开；枪托上系一条彩带 | 围巾红、暗金、象牙白的彩纸条 | `short flare pistol wrapped in festive paper stripes, petal-shaped muzzle, a ribbon tied to the grip` |
| 惊雷 | 枪管上盘着一道锯齿形的银线；弹巢周围爬着细电弧；枪身石墙灰 | 石墙灰、象牙白的闪电线、星光白的细弧 | `grey revolver with a zigzag silver inlay along the barrel, tiny pale arcs crawling around the cylinder` |
| 流萤 | 弹巢是透明的，里面六点光慢慢转；枪身细长；枪口一颗小光飘进飘出 | 象牙白枪身、星光金的六点光 | `slender ivory revolver with a clear cylinder holding six drifting points of golden light` |
| 冷枪 | 通体乌黑、不反光；枪管特别长；只有打断成功时整把亮一下 | 深夜蓝近黑、酒红缠布；亮的那一下是星光白 | `long-barreled matte near-black revolver with a wine-red wrapped grip, flaring white for a single instant` |
| 焚城 | 枪管三道散热环，环里一直透着橙；枪口烧得发黑；握把包着焦皮 | 石墙灰、灯火橙的环、焦褐 | `heavy pistol with three glowing orange heat rings on the barrel, scorched muzzle, charred leather grip` |
| 闷雷 | 又短又粗，枪口能塞进一只拳头；枪身鼓着，像憋着气；侧面一只小表盘 | 深靛铁、黄铜表盘 | `stubby hand mortar with a fist-wide muzzle, bulging barrel, a small brass pressure dial on the side` |
| 蜂后 | 枪身是一格格的蜂巢纹；扳机护圈是一只黄铜蜂；枪口周围总有两三个小点在飞 | 黄铜 `#c9a24a`、暗金的巢格 | `brass pistol with honeycomb engraving, a bee-shaped trigger guard, two or three tiny specks buzzing at the muzzle` |
| 发条心 | 枪柄侧面开一扇小窗，里面一颗齿轮心脏在跳；窗沿一把小钥匙；枪管细 | 黄铜、星光金的心 | `revolver with a small window in the grip showing a beating heart of gears, a tiny wind-up key beside it` |
| 六响 | 六根枪管捆成一把；第六根比别的长、镶星光金；弹巢上刻着六个数字的刻痕（画成六道长短不一的槽） | 石墙灰、第六根星光金 | `pepperbox pistol with six bundled barrels, the sixth longer and inlaid with gold` |
| 回头客 | 枪管弯成一个小小的钩，像问路的手势；枪身木头磨得发亮；枪口朝回看 | 木褐、暗金箍 | `polished wooden pistol with a gently hooked barrel, antique gold bands` |

## 魔法师的史诗武器（M9）

都是法杖，约 26 像素长，杖头不一样。规矩照剑士、枪手的史诗：可以用星光白金，不用冷青和夜墨。水晶三个面的亮法照旧看得见：杖头换成别的形状，三格就画成杖头上的三个亮点。

| 名字 | 三点 | 配色 | EN |
|---|---|---|---|
| 星尘 | 杖头是一只敞口的小碗，里面盛着会往外溢的星屑；杖身细白；挥动时洒一路 | 象牙白杖身、星光金的星屑 | `slender ivory staff topped with a small open bowl spilling glittering stardust` |
| 晴雷 | 杖头两根往上翘的叉，中间一直跳着一小段电弧；杖身缠铜线 | 石墙灰、黄铜线、象牙白的弧 | `forked grey staff wrapped in copper wire, a small arc of lightning jumping between the two prongs` |
| 行星 | 杖头托着一颗带环的小石头，慢慢转；石头上有小坑；背包图标里环从左下斜到右上，前半圈压在石头上，后半圈被石头挡住（306b；308 环改细，两头伸出去） | 木褐、石墙灰的石头、星光金的环 | `wooden staff cradling a small pitted stone planet with a golden ring slowly turning` |
| 哑钟 | 杖头吊着一口裂了的黑钟，没有钟舌；不反光；只有打断成功时整口亮一下 | 深夜蓝近黑、酒红的吊带；亮的那一下是星光白 | `matte near-black staff with a cracked clapperless bell hanging from its head, flaring white for a single instant` |
| 三相 | 杖头三根小枝，一根烧着、一根结冰、一根跳电；轮到谁，谁亮 | 灯火橙、幽蓝白、麦黄、木褐 | `staff branching into three twigs, one burning, one frozen, one crackling, lighting up in turn` |
| 避雷针 | 又细又长的一根铁杖，顶上是尖的；杖身焦了三道；底下拖一截链子 | 石墙灰、焦褐、麦黄的尖 | `thin tall iron rod staff with a sharp tip, three scorch marks, a short chain trailing from the bottom` |
| 共鸣宝珠 | 杖头一颗半透明的大珠子，里面四个小影子（蜥蜴、狼、鸟、石头）慢慢转；珠子外面一圈银箍 | 翠绿、银灰、星光金的芯 | `staff topped with a large translucent emerald orb holding four tiny drifting spirit silhouettes, a silver band around it` |
| 引路灯 | 杖头弯成一个钩，挂一盏小灯；灯里没有火，坐着一只光精灵；钩上缠着草绳 | 木褐、象牙白的光、苔绿 | `hooked wooden staff with a small lantern hanging from it, a winged mote of light sitting inside instead of a flame` |
| 倒悬沙漏 | 杖头嵌着一只倒过来的沙漏，砂往上流；两头包暗金；杖身有一圈圈刻度 | 奇术紫、暗金、象牙白的砂 | `staff with an upside-down hourglass set in its head, sand flowing upward, antique gold caps, ruler marks along the shaft` |
| 回音 | 杖头是一只螺旋形的大海螺；挥动时后面跟着一个淡一格的影子；螺口发亮 | 象牙白的螺、奇术紫的内壁 | `staff topped with a spiral seashell with a violet glowing mouth, a faint second image of itself lagging behind` |

## 刺客的史诗武器（M10）

八把是匕首，一对算一件，约 11 像素长，正手那把细节多、反手那把是它的影子色；猎人的两把画成弓，约 36 像素。规矩照前三个职业的史诗：可以用星光白金，不用冷青和夜墨。毒牙的刃尖照旧挂一滴毒黄绿。猎人拿着通用的四把时，刃绑在弓梢上。

| 名字 | 三点 | 配色 | EN |
|---|---|---|---|
| 星钉 | 刃是一根四棱的长钉，从柄到尖一样粗；柄头是一颗小四角星；挥动时尖上掉一粒光 | 银灰、星光金 | `pair of four-sided nail-like daggers with tiny star pommels, a mote of light dripping from the tip` |
| 旱雷 | 刃身是折线，一折一折往前；柄上缠着焦黑的布；刃边偶尔跳一下 | 石墙灰、焦褐、象牙白的弧 | `pair of zigzag-bladed daggers with scorched cloth grips, a faint arc along the edge` |
| 燕子 | 刃从中间分叉，像燕尾；柄细，两侧各一片薄薄的翅形护手；挥出去带一道小弧 | 深靛、象牙白的刃、星光金的弧 | `pair of swallow-tailed forked daggers with thin wing-shaped guards` |
| 袖里刀 | 没有护手，只有一条窄刃贴着小臂，两道酒红的绑带；出招时才从袖口伸出来，近黑、不反光；打断成功时整条亮一下（292） | 深夜蓝近黑、酒红的绑带；亮的那一下是星光白 | `narrow guardless blades strapped flat along the forearms, nearly black, flaring white for an instant` |
| 影之牙 | 正手一把是实的，反手一把是它的影子：深靛、边上一线星光金；挥动时两把会换过来 | 银灰、深靛、星光金 | `one real steel fang dagger and its flat shadow twin edged in white-gold` |
| 无灯巷 | 刃是磨砂的，不反光，只在上沿留一线哑灰（305：不然看不见刃；门牌的底是象牙白）；柄做成一条窄巷子的门牌形，上面一盏灭了的小灯；影杀得手时小灯亮一下 | 深夜蓝、暗金的门牌、亮的那一下是灯火橙 | `matte light-swallowing daggers with grips shaped like an alley house plate and one tiny unlit lantern` |
| 蝎尾 | 刃往后弯成一个钩，一节一节像蝎子的尾巴，节与节之间一道深缝；尖上一滴，数到第五下变亮；柄缠旧绳 | 暗酒红的节、毒黄绿的尖 | `pair of hooked daggers segmented like scorpion tails, a drop of venom brightening at the tip` |
| 药罐子 | 刃短而宽，像一把药铲；刀背上靠近护手的地方绑一只小玻璃罐（305b：原来在柄头，站着时被拳头和肩膀挡住），里面的药水换颜色，凑齐几种就几层 | 褪色布灰、毒黄绿、药紫、灼烧的橙 | `short spatula-like blades with a small glass jar of layered colored potions strapped to the back of the blade` |
| 追星 | 弓身弯成一道流星的尾巴，弓把上嵌着一粒星屑；拉满时弦上出现三个光点 | 木褐、星光金 | `longbow curved like a meteor tail with a stardust chip in the grip, three points of light on the drawn string` |
| 罗网 | 弓身缠着一张收起来的细网，两头弓梢各垂一只小铅坠；射出去时网抖一下 | 猎绿、灰白的网线、铅灰 | `longbow wrapped in a folded fine net with small lead weights hanging from both tips` |

## 骑士的史诗剑盾（M11）

十把都画成一套：右手的剑约 20 像素，左手的盾约 15 像素，样子主要在盾上（盾大，认得出）。规矩照前四个职业的史诗：可以用星光白金，不用冷青和夜墨。圣骑士拿着时盾长到塔盾那么高，龙骑士换成盾形、剑形时手里的史诗挂到背上，露出盾面。

| 名字 | 三点 | 配色 | EN |
|---|---|---|---|
| 星雹 | 盾面砸出一排排小坑，每个坑里嵌着一粒星屑；剑尖是钝的，像一小截流星 | 银灰、星光金的坑 | `round shield dented with rows of small pits each holding a stardust chip, a blunt-tipped sword` |
| 滚雷 | 盾是一面蒙皮的鼓，边上一圈铁钉；敲中时鼓面抖一圈 | 木褐、象牙白的鼓皮、焦痕 | `drum-shaped shield with stretched hide and iron studs, scorch marks` |
| 回力盾 | 盾上套着一面小盾，扔出去的是小的那面；边沿磨得发亮 | 深靛、亮银的边、星光金的弧 | `round shield with a smaller detachable buckler nested in its center, polished rim` |
| 缺口 | 盾的右上角缺了一大块，断口像牙印；整面乌黑不反光；打断成功时断口亮一下 | 深夜蓝近黑；亮的那一下是星光白 | `matte black round shield with a large bite-shaped notch missing, the broken edge flaring white` |
| 曙光 | 塔盾上半是一轮刚露头的圆光，下半是地平线，一共七道直的光芒（不画弯弧）；圣灯嵌在正中 | 象牙白、晨曦杏、星光金 | `tower shield engraved with a half risen sun of seven straight rays above a horizon line` |
| 晨钟 | 盾就是一口压扁的铜钟，中间吊着一只小钟舌；完美举盾时钟舌撞一下，一圈波纹 | 暗金、铜绿 | `flattened bronze bell used as a shield with a small clapper hanging in the middle` |
| 判罪 | 剑宽而平头，剑身刻满划掉的名字；盾是一块铁告示牌，四角钉着钉子 | 黑铁、镣铁蓝、酒红的封蜡 | `flat-tipped broad sword covered in crossed-out engraved names, a shield like an iron notice board` |
| 空匣子 | 剑柄末端是一只掀开盖的小铁匣；盾面是一扇带栅栏的小窗，里面空的；变回来那一刻窗里往外喷 | 黑铁、镣铁蓝 | `sword with a tiny open iron box as the pommel, a shield shaped like a barred cell window` |
| 龙牙 | 剑是一颗打磨过的大龙牙，根部还留着锯齿；盾是半片蛋壳，边沿参差 | 象牙白、龙红、灯火橙的根 | `sword carved from a huge serrated dragon tooth, a shield made of half a broken red eggshell` |
| 火种 | 盾心一个铁笼似的小炉子，里面一点火从来不灭；剑身从根往上红到一半 | 黑铁、灯火橙、龙红 | `round shield with a tiny caged ember furnace at its center, a sword glowing red halfway up` |

## 装备图标和材料（M3.5 起）

普通、高级、稀有的装备不单独画：主角身上的样子不跟着装备变（纸娃娃换装不做），背包和栏位里每件画它部位的图标，图标外面一圈 1 像素的品级色边（品级色见“调色板”），右下角小字写档位（“5”“10”……；神器、史诗跟着主角长过以后写照算的等级，见“界面”的“照算的等级”）。史诗武器另有自己的卡（上一节）。图标约 12×12，代码绘制，轮廓深夜蓝，不用纯白、纯红、纯黄（那是状态描边的颜色）。

| 部位 | 三点 | 配色 | EN |
|---|---|---|---|
| 武器 | 斜放的一把大剑，剑格横出两截，剑尖朝右上 | 石墙灰的刃、暗金的剑格、木褐的握柄 | `tiny pixel icon of a diagonal greatsword with a crossguard` |
| 武器（枪，M8） | 一把侧面的转轮手枪，枪口朝右上；弹巢是一个小圆；枪托往左下弯 | 石墙灰的枪身、暗金的弹巢、木褐的枪托 | `tiny pixel icon of a revolver in side view pointing up right` |
| 武器（法杖，M9） | 斜放的一根木杖，杖头朝右上；顶上一颗菱形的水晶，亮着一个面；杖身中间缠一圈布条 | 木褐的杖身、星塔蓝的水晶带一点星光金、暗金的箍 | `tiny pixel icon of a diagonal wooden staff topped with a faceted crystal` |
| 武器（匕首，M10） | 两把短刃交叉成一个斜的叉，一把刃朝上、一把刃朝下；柄上缠布条 | 银灰的刃、木褐的柄、暗金的护手一点 | `tiny pixel icon of two crossed daggers, one pointing up and one reversed, cloth-wrapped grips` |
| 武器（剑盾，M11） | 一面圆盾，后面斜插着一把单手剑，露出剑柄和剑尖；盾心一颗铆钉 | 银灰的盾、暗金的护手、木褐的柄 | `tiny pixel icon of a round shield with a short sword slanted behind it, a single rivet at the center, bold silhouette, dark outline` |
| 上装 | 一件有肩的上衣，正面一道竖扣 | 深靛衣身、暗金扣子 | `tiny pixel icon of a padded tunic with shoulders and a front clasp` |
| 下装 | 一条裤子，两条裤腿分开，腰上一道带子 | 木褐、深靛 | `tiny pixel icon of trousers with a belt` |
| 头盔 | 一顶圆顶的盔，前面一条横缝 | 石墙灰、暗金镶边 | `tiny pixel icon of a round helmet with a visor slit` |
| 鞋子 | 一只侧面的高筒靴，鞋尖朝右 | 木褐，鞋底深夜蓝 | `tiny pixel icon of a tall boot in side view` |
| 手套 | 一只张开的手套，五指分开 | 木褐、暗金腕扣 | `tiny pixel icon of an open leather glove` |
| 手镯 | 一个斜着的圆环，上面一颗小钉 | 暗金、黄铜 | `tiny pixel icon of a bracelet ring with a stud` |
| 项链 | 一条弯成 U 形的细链，底下挂一颗小坠 | 暗金链、灯火橙小坠 | `tiny pixel icon of a necklace with a small pendant` |
| 戒指 | 一个小圆环，顶上一颗方石 | 暗金环、按特色上色的石头（冷却缩减深靛、技能范围象牙白、持续伤害强化灯火橙） | `tiny pixel icon of a ring with a square gem` |

**材料**（约 8×8，强化和分解面板里用，旁边写“×{数量}”）

| 材料 | 三点 | 配色 | EN |
|---|---|---|---|
| 铁屑 | 三四片不规则的碎铁片 | 石墙灰 | `tiny pixel icon of iron scraps` |
| 精铁 | 一块梯形的铁锭，上面一道亮边 | 石墙灰、象牙白高光 | `tiny pixel icon of a small iron ingot` |
| 星铁 | 一块深色铁锭，嵌着两三粒星光金的小点 | 深靛、星光金 | `tiny pixel icon of a dark ingot flecked with glowing star shards` |
| 星晶 | 一块竖着的多面晶体 | 神器粉 `#ff7ab8`、星光白高光 | `tiny pixel icon of a faceted pink crystal` |
| 星砂 | 一小堆砂，顶上一颗四角星的闪光 | 星光金、星光白 | `tiny pixel icon of a small heap of glowing golden sand with a four-pointed sparkle` |

材料是掉落物和主角的东西，可以用星光金（颜色规矩里“掉落物”那一条）。

**神器（套装的件，M5 起）**：照上面的部位图标画，品级边用神器粉 `#ff7ab8`；图标左下角一枚 3×3 的套装记号（实心小方块），颜色照下表，看一眼知道是哪一套。史诗武器的图标照它自己的卡缩成 12×12（剑身颜色和一处特色）。分支专属的装备，图标右上角一个 2×2 的分支色小点（血红、幽蓝白、星光白）。

| 套装 | 记号颜色 | 套装 | 记号颜色 |
|---|---|---|---|
| 巡夜者 | 围巾红 `#e8551f` | 血誓部、狼牙 | 血红 `#b3202a` |
| 灰烬 | 石墙灰 `#4a4a5a`（加 1 像素象牙白的灰点） | 守墓人、剑冢 | 幽蓝白 `#bcd7ff` |
| 黄铜 | 黄铜 `#c9a24a` | 剑术院、白冠 | 星光白 `#fff6d8` |
| 晨曦 | 象牙白 `#efe3c8` | | |

枪手的六套（M8）：攻城营、炮匠灯火橙 `#ff8a2a`，发条工坊、钥匙串象牙白 `#efe3c8` 中间一点黄铜（和通用套装的黄铜、晨曦分开），荒野、赌徒披风红 `#c8455a`。右上角的分支小点照各派颜色（灯火橙、黄铜、披风红）。

魔法师的六套（M9）：天气房、三色麦黄 `#e6d98a`，立约人、音叉翠绿 `#3fcf6e`，钟楼、怀表奇术紫 `#9b6bff`。右上角的分支小点照各派颜色。
刺客的六套（M10）：鸦羽、断链鸦羽紫 `#b0679f`，蛇医、五味毒黄绿 `#b6e04a`，灰林猎人、诱饵猎绿的亮面 `#86a35c`。右上角的分支小点照各派颜色。
骑士的六套（M11）：晨祷、烛台晨曦杏 `#f2b48a`，铁律、判词镣铁蓝 `#7d92c4`，红鳞、缰绳龙鳞亮面 `#e06a50`。

同一派的防具套和首饰套用同一个颜色；防具套的记号是实心方块，首饰套的是一个空心小环（3×3 去掉中心一点）。记号不用纯白、纯红、纯黄。

**Lv45、Lv50 的装备（M5.5，`CLASS.md`“百星井的装备”）**：只有普通、高级、稀有，照上面的部位图标和品级色边画，右下角写“45”“50”，不另画卡。捞星的袋子小图见“界面”的“下井的 HUD”。

## 剑士的动作（项目主人 2026-12-25 定）

项目主人试玩的感受：角色动作的力度和丰富度都不够，剑士只会垂直挥剑，剑和身体的运动轨迹都可以更丰富、更有力；枪手这方面做得不错。

- 现在的问题：剑士的动作还是小样留下的那一套。每一招只是持剑的手臂从一个角度转到另一个角度（`src/render/heroPose.ts` 的 `SW` 表），所以几乎都是竖着劈，身体不转，重心不走。枪手的动作（`src/render/gunner.ts`）好得多，照它的水平做。
- 每一招至少三个关键姿势：预备（蓄）、发力（挥出的那一下，剑有拖影）、收招（身体还带着惯性）。越重的招，预备越明显、收招越长。
- 剑的轨迹要多样：竖劈、横扫（2.5D 里画成贴地的扁弧，往画面里外扫）、斜斩、上挑、突刺、反手回拉、回旋。剑尖走过的路线就是拖影的形状。
- 身体跟着发力：肩和腰跟着转，踏步、跨步、下蹲、起跳，重心往挥的方向走；披风、围巾、头发跟着甩；空着的那只手也有动作（护在身前、往后甩、按住剑柄）。
- 普攻三段各不相同（例子，designer 可以改）：第一下横扫，第二下反手斜斩，第三下高举竖劈（重劈）。冲刺斩是突刺，空中斩是往下的斜斩。
- 四把兵器各有挥法：巨剑慢、大弧，整个身体压上去；太刀拔刀一闪再收刀；双刀左右交替快砍，带转身；光剑长弧、轻快，带光。
- 三派各有味道：血刃凶狠、大开大合；灵阵师把剑插地、画阵、举剑指挥；剑圣利落、行云流水。
- 只改画法：判定框、时间、位移、伤害都不动（`npm run balance:same` 照旧相同）。画面上剑扫过的地方要盖住判定框，对不上就改画法，不改判定。
- 每一招的动作卡写在下面这一节里：三个关键姿势、剑尖路线、身体、拖影、四把兵器的区别。

### 动作卡：共用约定（237）

一行一张卡。卡上的数照现在的数据写（`data/moves.json`、`skills.json`、`branches.json` 的 `saint.core.weapons`、`sets.json`）；数据以后改了，关键姿势跟着打中的那一刻走，不另抄数。

**坐标、角度、秒**（和 `heroPose.ts`、`gunner.ts` 一样）
- 里、外：里是离镜头远（画面靠上），外是离镜头近（画面靠下）。原点在脚底，朝右画：x 往前为正，y 往上为负，单位像素。角度是弧度：0 正前，-1.57 正上，1.57 正下，±3.14 正后。
- 秒是招式自己的钟 `h.mt`，不是真实的秒：攻击、施放速度快了，姿势自动跟着快。例外写在卡上：起跳的招看 `h.vz` 和 `h.slammed`；受击、倒地、按住的招看 `h.st`。
- “判定”一栏：打中的秒 · 判定框（前面到哪 / 纵深上下各多少 / 高到哪；不从 0 起的写全）· 长（`dur`）和能接下一招的秒（`cancel`）。

**一个关键姿势怎么写**：`0.09 平0 伸14 倾4 沉3 扭0 腿10/-8 手-4,-24`

| 记号 | 意思 | 现在的 `Pose` |
|---|---|---|
| 平、竖、斜落、斜挑、刺、插 | 剑在哪个面上（见下表），后面的数是剑在这个面上的角度 `u` | `arm` 只有竖面，其余新加 |
| 伸 | 肩到手多远，不写是 9；缩着蓄力 4–8，全伸开 14 | 新加（现在一直是 9 上下） |
| 倾、沉 | 上身往前倾（负是往后仰）；身子往下蹲（负是踮起来） | `lean`、`crouch` |
| 扭 | 肩和腰的转，-1 到 1。-1：持剑的肩退到后面，胸口朝镜头，印记看得全；1：持剑的肩送到前面，背朝镜头，看见围巾和披风的背面。画法：持剑的肩前后移 3×扭，另一边反着移，胸口的扣子、印记跟着移 2×扭 | 新加 |
| 腿、提 | 前脚/后脚往前伸多少；离地多少 | `legA/legB`、`liftA/liftB` |
| 手 | 空着的手离胸口多远；写“双”是两只手一起握剑 | `far`（枪手已经在用） |
| 握 | 不照“伸”算，手就在这个位置 | 新加 |

**剑尖路线（词表）**：六种面都是同一个算法——肩心 C =（2+0.6×倾+3×扭，-高+沉），剑尖 = C + 把（L·cos u，k·L·sin u）转 θ，L = 伸 + 刃长；手在同一条线上、离 C 一个“伸”；胳膊用两段骨头从肩连到手（枪手的 `reachArm`）。

| 路线 | 面 | k（压扁多少） | θ | 高 | 画出来 |
|---|---|---|---|---|---|
| 竖劈 | 竖 | 1 | 0 | 26（肩） | 和现在一样立着的弧；剑尖最低到地面，不画进地里 |
| 横扫 | 平 | 判定的纵深 ÷ 前面到哪（普攻约 0.34；没有判定框的用 0.34） | 0 | 18 | 贴着地面的扁弧：`u` 负是往画面里，正是往画面外（离镜头近）。样子参照枪手的枪舞那一圈 |
| 斜斩 | 斜落 | 0.6 | 0.4 | 26 | 里面高处 → 外面低处 |
| 上挑 | 斜挑 | 0.6 | -0.4 | 24 | 外面低处 → 里面高处 |
| 突刺 | 刺 | 1 | 0 | 26 | 角度不动，“伸”从 4 到 12 |
| 回拉 | 任何一面 | – | – | – | 出招以后剑原路收回来，或者反手带回去，比出招慢一半，不画拖影 |
| 回旋 | 平 | 判定的纵深 ÷ 前面到哪 | 0 | 20 | `u` 一直转，整圈扁椭圆 |
| 插地 | 插 | – | – | – | 剑竖直，尖扎在前方 x 处的地面，两手在剑柄（x，-30）。蹲着撑剑、手要放低的（起身）不写“插”，写成 `握15,-21 竖1.57`：手在写的位置，剑尖到地面为止，多出来的那截算扎进土里 |

- 卡上写“高 N”“k N”的，用卡上的（高已经算上“沉”）。刃长（手到剑尖）：旧剑、锯齿大剑、符文长剑和史诗 30，巨剑 33，太刀 25，短剑 19，光剑 20（出招时伸长，见“光剑”）。
- 前后：平、斜落、斜挑的剑在里侧（`sin u` 小于 0）时剑身画在身体后面，在外侧画在前面。竖面的剑画在前面，只有扛在肩上的例外（写了“握”、剑尖朝后上方：走路，240 的巨剑待机和巨剑拔刀术蓄力）：剑身画在头和身体后面，不从脸前面穿过去。持剑的胳膊一直画在胸前。剑冲着镜头或背着镜头时会缩短，最短画 10 像素。

**时间怎么走**
- 从上一招停下的样子（或待机）0 秒起，缓缓收到“预备”；从“预备”到“收招”是发力，越来越快，剑刚好在打中的那一刻过正前方（或砸到地面），和现在的 0.09 秒一挥一样快；“收招”以后停住，身子再往前带一点，到 `cancel`；从 `cancel` 到 `dur` 慢慢回待机。
- 顿帧时钟不走，姿势和拖影一起定住，不要继续淡。

**两个姿势之间怎么过渡**
- 一招之内：k、θ、高（已经算上沉）、伸、`u` 和身体各数都直线过渡，换面也一样，不用先转回正前方。“刺”按竖、“插”按 `竖1.57` 算；“握”和“插”的手直线移到下一个手的位置。
- `u` 照卡上的数从前一个走到后一个，不折回、不取近路。要绕过身后的，卡上直接写绕过去的数：6.28 是一整圈，所以 `竖3.58` → `竖6.48` 是从身后低处绕过头顶劈到身前（6.48 就是多转一圈的 0.2）。正前方是 0，也是 6.28。
- 从别的姿势（待机、上一招停下的样子）进“预备”：先把现在的 `u` 加减整圈，落到离预备最近的地方，再直线走过去。卡上的预备都留了余地，从待机和上一段进来不会一样远。
- 中途剑尖碰到地就贴着地走：剑尖的 y 夹在地面，x 不变，剑看着是拖在地上。地面：竖、刺、插是 0；平、斜落、斜挑往镜头这边，最低 17；换面途中按 k 从 0.6 到 1 之间直线算。空中的招不夹。

**拖影**
- 形状就是剑尖刚走过的那一段：从手边一直填到外沿，手边最淡（两成），越往外越实；外沿一条月牙形的亮边，头上最厚、往尾巴收细（241），尾巴按透明度慢慢淡掉，不断成几道（血刃的散成锯齿，灵阵师的散成几点）；不往身后画的，靠肩那一边 12 像素里淡进来，没有一刀切的直边。四把兵器的光不一样厚：巨剑整片都实、亮边 5 像素，重击 4，普通 2.6；太刀只有外面五分之一是亮的、里面一层薄气；双刀短一截、更淡（273：两样都再细再淡一点）；旋刃靠镜头那半圈淡，腿和下摆前面几乎不画（273）；光剑整片发亮。内沿一直在手边，不往外收，收了就盖不住判定。外沿 = 判定框前面那条边（从 `h.move` 里读，所以技能范围、巨剑、灰烬 3 件自动跟着大），剑够不到的那几像素由剑光补；没有判定框的招，外沿就是剑尖。流光连斩、轮斩的亮边外面再加一条 1.4 像素的暗线，一群敌人同时闪白时也分得出剑光（242）。
- 只在发力时画，停下以后 0.1 秒收完（重击 0.16 秒）。判定框只在前面的招，身后那一段不画拖影，只画剑。
- 颜色：芯一律星光白 `#fff6d8`（不用纯白，纯白是无敌）；身子——普通一下象牙白 `#efe3c8`，重击 `#ffcf8a`，血刃的技能血红 `#b3202a`，灵阵师的技能幽蓝白 `#bcd7ff`，剑圣的白金 `#ffe9b0`。它是光：画在人物那张图外面，不描轮廓，不进状态描边。
- 现在打中时画的弧（`arcFx`）换成它，两样不同时画：`fx.ts` 的 `slashFx`（连同白冠 3 件那层影子，改成沿新拖影淡淡画一层）、`wheel.ts` 的轮斩和旋刃、流光连斩、`blood.ts` 的裂骨斩、`setMoves.ts` 约 122 行的灰烬 5 件收尾、`projectiles.ts` 约 50 行主角自己放剑光时的那一道。
- 不能删的：`arcFx` 这个函数和 `arc` 的画法要留着。枪手的上踢（`gunner.ts` 约 176 行）用它画脚尖的弧，灰烬收尾那一行枪手走的是另一半（`ashRing`）；`projectiles.ts` 那一道，统领的亡灵版本和残光「剑鸣」也在用（不是主角自己挥的），照旧画。

**衣服和手**：围巾、披风、马尾照旧用 `follow` 跟速度，再加“剑往哪甩、布晚 0.05 秒往反方向甩”；卡上写“掀”的，下摆多掀起来（枪手的 `flare`）。空着的手每一招都有事做：护在前面、往后甩、按剑柄、扶剑身。

**盖住判定怎么查**（238 的逐帧对照用）：打中那一帧前后各 2 帧里，剑身加拖影（手边到外沿，淡的也算）扫过的地方合起来算——外沿到得了判定框前面那条边（差不超过 2 像素），也不超过它 8 像素；竖劈、斜斩、上挑盖住判定框正面（前后 × 高）的五成以上，横扫盖住判定框地面（前后 × 纵深）的五成以上（圆的盖方的，最多七成八）。照卡上的数直线算，每张卡都到五成五。突刺只查前后够得到；旋刃按一整圈算。判定不是剑打的（法阵、剑气、冲击波、手抓），只查剑光从剑尖或手上出来，不查盖住。

### 动作卡：普攻和通用动作（238）

普攻三段连起来是一笔：横扫从外往里，剑不停，从背后绕回外侧低处，顺势往上撩；撩到头前上方，再往后荡到背后，抡过头顶竖劈。前两下和荡到背后都是同一个转向，只有最后那一劈掉头。

| 动作 | 判定 | 预备 | 发力（打中） | 收招 | 剑尖、拖影、身体 |
|---|---|---|---|---|---|
| 普攻一 横斩 `atk1` | 0.09 · 44/15/42 · 0.34，0.17 | `0.04 平2.5 伸8 倾-3 沉3 扭-1 腿5/-6 手10,-23` | `0.09 平0 伸14 倾4 沉3 扭0 腿10/-8 手-4,-24` | `0.13 平-2.7 伸12 倾5 沉2 扭1 腿9/-7 手-11,-22` | 横扫，外 → 里。腰先转、剑后到；前脚踏出去，空手从前面指着敌人甩到身后。剑一直带到背后才停，从身后露出大半截，正好接回斩。拖影是贴腰的扁弧 |
| 普攻二 回斩 `atk2` | 0.10 · 46/15/42 · 0.36，0.19 | `0.05 斜挑2.3 伸8 倾4 沉5 扭-1 腿7/-5 双` | `0.10 斜挑0 伸14 倾6 沉3 扭0 腿11/-8 手-4,-24` | `0.14 斜挑-1.0 k0.9 伸14 倾5 沉1 扭1 腿10/-8 手-11,-21` | 上撩，外面低处 → 里面高处。剑从背后绕回来，两手在胯边一收，再单手甩上去，空手往后一甩；剑停在头前上方，剑尖朝天，不挡脸。比挑天斩轻一档：半蹲就起，两脚不离地，上身一直往前压，剑不甩到脑后，地上不起土 |
| 普攻三 重劈 `atk3`（重击） | 0.20 · 54/17/46 · 0.56，0.38 | `0.14 竖3.58 伸8 倾-6 沉-1 扭-0.5 腿9/-4 提6/0 双` | `0.20 竖6.48 伸13 倾8 沉4 扭0 腿13/-9 双` | `0.25 竖6.74 伸12 倾9 沉7 扭0.5 腿14/-10 双` | 竖劈。剑从头前上方往后荡到背后，再抡过头顶，前脚离地，整个人跟着砸下去；剑砸在地上弹一下再压住，停到 0.38 才起身。拖影宽一倍，落地溅一小撮土 |
| 冲刺斩 `dash` | 0.08 · 40/15/40，0.17 · 42/15/40 · 0.46，0.30 | `0.03 刺0.1 伸4 倾3 沉5 扭-1 腿9/-9 手12,-23` | `0.08 刺0 伸9 倾6 沉5 扭0.5 腿13/-11 手-12,-24` ▸ `0.13 平-2.8 伸8 倾7 沉5 扭0.6 腿13/-11 手-10,-22` ▸ `0.17 平0 伸11 倾5 沉5 扭0 腿12/-10 手-3,-24` | `0.21 平2.4 伸11 倾4 沉6 扭-1 腿13/-9 手10,-22` | 突刺，收到里侧身后，再翻腕往外横抹，一直抹到身后外侧（正好接横斩）。刺的拖影是一条又直又尖的线，抹的是扁弧；0.21 秒前脚蹬住急停，脚下一溜土 |
| 空中斩 `air` | 0.08 · -4 到 40/16/-30 到 40 · 0.40，0.40 | `0.03 斜落-2.4 k0.9 伸9 倾-4 扭1 腿5/2 提9/7 手-8,-31` | `0.08 斜落0.2 k0.9 伸14 倾6 扭0 腿2/-6 提5/9 手6,-30` | `0.13 斜落1.3 k0.9 伸14 倾8 扭-1 腿-2/-8 提4/10 手-12,-30` ▸ `0.32 斜落0.8 k0.9 伸12 倾4 扭-0.5 腿4/-7 提7/9 手-13,-26` | 往下的斜斩，过头顶砍到脚底外侧，两腿往后收。拖影下半截拉长到脚下 30（判定比剑低，见“要注意的”）；斩完剑在下面慢慢荡回身前，往下落的时候腿往前够地，落地接一蹲 |
| 跳 | 无 · 看 `h.vz`：起跳 330，0.33 秒到顶，0.67 秒落地 | `竖2.4 倾3 腿5/-7 提10/0 手8,-33`（起，`vz` 大于 150） | `平2.0 倾0 沉-1 腿4/-1 提9/8 手-9,-28`（顶） | `竖4.08 倾2 腿6/-5 提3/5 手-11,-32`（落，`vz` 小于 -150）；落地算重新进姿势，0.08 秒：剑从头后往身后放下 `竖2.5 倾3 沉6 腿8/-8 手10,-15`，再拖着地收到身前（不从头顶往前劈，241）；剑本来就在身前的（空中斩以后）用 `竖0.4 倾3 沉5 腿7/-7 手-9,-20` | 起：后腿蹬直、膝盖顶起来，剑拖在身后。落：剑举过头，正好接空中斩；围巾、下摆往上翻 |
| 后跳 `back` | 无；无敌 0–0.24 · 0.32，0.30 · 顶在 0.15，落地 0.30 | `0.03 平1.2 倾-2 沉5 扭-1 腿9/-3 手8,-22` | `0.15 竖-0.6 倾-7 腿9/4 提9/11 手-13,-28` | `0.30 平2.2 伸10 倾4 沉7 扭-1 腿9/-10 手9,-12` | 前脚一蹬，收着膝盖往后飘，剑横在身前护着；落地低身、手指点地。不画拖影，围巾往前翻过肩 |
| 前滚翻 `roll` | 无；无敌 0–0.24 · 0.32，0.30 | `0.03 平2.6 伸8 倾9 沉9 腿4/-11 手8,-16` | 0.04–0.26 照旧缩成一团滚一整圈（0.15 秒时头朝下） | `0.29 平2.3 伸10 倾5 沉7 扭-1 腿9/-9 手10,-14` | 手先撑地扑出去；从滚里站起来时剑已经在身后外侧，正好接横斩。现在整招都是一团，没有扑和起 |
| 受击 `hurt` | 看 `h.st`，长短是敌人给的硬直 | `0.03 竖2.5 伸10 倾-7 沉1 扭-1 腿6/-5 手6,-25` | 到一半：`竖2.2 倾-4 沉4 扭-0.5 腿7/-7 手4,-19` | 最后 0.08 秒：`竖0.63 倾1 沉2 腿5/-5 手7,-21` | 头和肩先被打出去，剑往身后下方甩开、剑尖拖到地上，再捂着胸口弓下去。从背后挨打（`h.vx` 和朝向相同）时倾反过来，往前扑。白闪照旧 |
| 被打飞、倒地、起身、陨落 | 倒地 0.6 秒，起身 0.3 秒，起身无敌 0.6 秒（看 `h.st`） | 飞：上升时后仰、四肢往前甩，到顶放平，往下落时背朝地，剑拖在后面 | 砸地：0–0.10 弹起 3 像素再落下；躺着 `握-8,-20 竖1.82 腿3/-2 手6,-16`，剑斜着落在身子和镜头之间的地上，不压在人身上（241），围巾摊在地上 | 起身：0.10 `握15,-21 竖1.57 倾6 沉9 腿9/-6 双`（单膝，撑着剑，剑在脸前面一拳远，不挡脸）；0.20 `握15,-23 竖1.57 倾3 沉4 腿7/-7 双`；0.30 剑往外一甩回待机 | 陨落照倒地那一下，剑从手里松开，掉在手边，然后照“陨落和重燃” |
| 待机 | 无 | 吸气：`竖0.60 倾0 沉0 腿4/-4 手6,-19` | 平：`竖0.63 沉1 扭-0.3 腿4/-4 手6,-18` | 呼气：`竖0.65 沉1 扭-0.4 腿4/-4 手5,-18` | 一圈 2.1 秒、4 帧照旧。侧身站，前脚朝前、膝盖微弯，剑尖斜着离地 1–4 像素；空手虚握在腰前，不再直直垂着 |
| 走、跑 | 无 | 走：剑扛在肩上 `握4,-22 竖-2.3 倾1 手8,-19`，6 帧照旧，肩跟着步子一顶一顶；剑身在头后面，胳膊在前 | 跑：`平2.6 高12 伸10 倾6 沉2 扭-0.6`，剑拖在身后外侧，剑尖离地 5 像素，6 帧照旧 | 急停（从跑到站）：0.1 秒 `平2.2 倾-3 沉3 腿10/-6 手10,-22` | 走就是主角卡上的“扛着大剑”。跑的空手前后摆，和前腿相反 |

**三派打普攻和共用技能的味道**（在上表上加减，剑圣照“四把兵器”）：

| 谁 | 加减 |
|---|---|
| 没转职 | 照上表 |
| 血刃 | 凶狠、大开大合。预备再往后 0.3、倾多 2、沉多 1；收招多甩 0.3，收得晚半拍；空手攥成拳，绷带上的符文亮一下；破斗篷大片地甩。拖影的尾巴是锯齿的 |
| 灵阵师 | 端正、像在写字。倾少 2，肩少转一半；左手（符文手臂）一直半抬在 `手9,-28`，掌心朝前，跟着剑走；拖影的尾巴散成两三点幽蓝白 |

### 动作卡：共用技能（239）

| 动作 | 判定 | 预备 | 发力（打中） | 收招 | 剑尖、拖影、身体 |
|---|---|---|---|---|---|
| 挑天斩 `rise`（重击） | 0.10 · 48/17/48 · 0.48，0.30 | `0.05 平2.5 高8 伸9 倾3 沉8 扭-1 腿11/-8 手9,-20` | `0.10 竖-0.2 伸14 倾4 沉2 扭0 腿10/-8 手-8,-18` | `0.15 竖-1.1 伸13 倾-3 沉-2 扭1 腿5/-5 提0/3 手-11,-16` | 上挑：剑尖贴地从身后外侧拖过来，再往上掀过头顶。整个人从深蹲顶到踮脚。拖影从地面起，越往上越宽；脚下一条土；挑完剑停在头前上方，不挡脸 |
| 坠星斩 `meteor`（重击，整招霸体） | 落地那一刻（0.60）· 两边各 72/30，另有冲击波 · 0.86，0.74 | 往上（`vz` 大于 0，约 0.3 秒）：`竖-2.75 伸8 倾-5 腿3/-3 提10/8 双` | 往下：`握14,-36 竖1.5 倾6 腿-4/-9 提8/12 双`；落地（`h.slammed`）：`握19,-22 竖1.57 倾8 沉9 腿14/-13 双` | 0.74 还压着；0.86 前拔出来 `竖0.6 倾2 沉3 腿8/-7 双` | 突刺，朝下：到顶时在空中把剑倒过来，剑尖朝下扎进地里（和断头台的竖劈分开）。下落时剑尖拖一条竖的光，头顶上方几道竖的气流、越快越长；圈和冲击波照旧 |
| 旋刃 `spin`（整招霸体） | 0.08–1.2 每 0.11 · -34 到 38/18/44 · 1.3，1.2 | `0.03 平2.8 高20 伸10 倾2 沉5 扭-1 腿7/-7 手10,-24` | `0.08 平0 高20 伸10 倾0 沉4 腿7/-7 手-12,-25`，之后每 0.22 秒转一圈（`u` 一直减，一圈打两下） | `1.25 平1.9 伸11 倾3 沉6 扭-1 腿12/-9 手10,-22`（顺着转的方向转到最近的 1.9） | 回旋：贴地的扁椭圆。身子跟着转，一圈四个朝向（正、背、反过来的正、背，用 `flip`；剑挥到里侧时画背面：看得见后脑的头发和大衣背缝，没有脸、扣子和印记，241）；一脚为轴，另一脚离地 4；下摆、斗篷甩成一圈，收招时再多甩半圈。拖影是四分之三圈的环 |
| 弧光斩 `arc` | 0.12 剑光出去（18/34）· 0.42，0.28 | `0.06 平-2.75 高22 伸8 倾-2 沉3 扭1 腿6/-5 手-10,-18` | `0.12 平0 高22 伸14 倾5 沉2 扭0 腿11/-8 手4,-24` | `0.17 平2.1 高22 伸12 倾4 沉3 扭-1 腿10/-8 手11,-28` | 反手横扫，里 → 外，齐胸高，整个人从背对镜头转开。剑过正前方时弧光从剑尖甩出去 |
| 格挡 `guard` | 按住；无敌 0–0.2，不是剑打的 | `0.04 握7,-16 竖-0.6 倾2 沉2 腿5/-5 手8,-22`（剑从下往上一架） | 架住：`握9,-13 竖-1.25 倾-1 沉3 扭-0.3 腿7/-6 手15,-28`（空手托着剑身） | 挡下一下的 0.12 秒：`握6,-14 竖-1.35 倾-5 沉4 腿9/-9 手12,-28`；完美格挡以后 0.15 秒：`竖-1.9 伸13 倾3 沉1 扭1 腿9/-6 手-9,-24`（把来的东西往上磕开） | 剑斜着横在身前，从腰一直挡到头顶，两只手撑着，看得出在用力。剑身的白金光照新的剑身位置画（现在照 `arm` 画） |

### 动作卡：六个基础技能（239）

| 动作 | 判定 | 预备 | 发力（打中） | 收招 | 剑尖、拖影、身体 |
|---|---|---|---|---|---|
| 裂骨斩 `cleave`（重击，霸体 0–0.24） | 0.22 · 58/18/50 · 0.62，0.46 | `0.12 竖2.78 伸9 倾-6 沉3 扭-0.8 腿6/-6 双` ▸ `0.17 竖4.38 伸12 倾-3 沉-3 腿9/-3 提7/4 双` | `0.22 竖6.43 伸14 倾10 沉5 扭0 腿14/-10 双` | `0.28 竖6.72 伸12 倾11 沉8 扭0.6 腿15/-11 双` | 竖劈，抡一整圈：剑从身后低处绕过头顶砸到身前，中间两脚离地。血红的宽拖影占半圈多；停到 0.46，剑拔出来时带一条血线 |
| 冰魂阵 `iceCircle` | 0.16 阵出现（身前 50，半径 46/16）· 0.40，0.30 | `0.07 握9,-39 竖1.5 倾-2 沉-1 腿4/-4 双` | `0.16 插16 倾6 沉6 腿9/-8 双` | `0.28 竖0.3 伸9 倾2 沉2 扭-0.4 腿7/-6 手11,-34` | 倒握着剑往下一插，阵从剑尖往前铺开；拔剑时空手慢慢抬起来，阵圈跟着亮。拖影只有一条往下的短线 |
| 炎魂阵 `fireCircle` | 0.16 阵出现（同上）· 0.40，0.30 | `0.06 平-2.65 高4 伸12 倾7 沉8 扭1 腿12/-9 手-8,-22` | `0.16 平1.7 高4 伸14 倾8 沉8 扭-0.6 腿13/-10 手6,-24` | `0.24 竖-1.3 伸12 倾-2 沉0 扭0.4 腿8/-6 手10,-36` | 剑尖贴着地面从里到外画一个半圆，火从划过的地方起来，最后往上一挑，火苗跟着窜。拖影贴地，后面跟火星 |
| 拔刀术 `draw` | 0.26 · 从起点到停下的整条路/16 · 无敌 0.02–0.16 · 0.50，0.40；蓄力另算 | 蓄力（`charge`，看蓄了几成）：`握-4,-17 竖2.9 倾3 沉4 扭-1 腿8/-9 手4,-18`，越蓄越低，满时 `握-4,-14 竖2.9 倾3 沉7 扭-1 腿8/-9 手4,-15`、不动了，出刀从这里起；压进一道剑气，手在剑格上一按 | `0.08 平0 伸14 倾11 沉6 扭0 腿15/-13 手-13,-24` ▸ `0.14 平-2.85 伸14 倾10 沉7 扭1 腿15/-12 手-12,-20`，定住到 0.26 | `0.34 平2.2 伸10 倾2 沉4 扭-1 腿10/-8 手5,-17` | 回拉出鞘，横着一刀冲过去（外 → 里），冲完背着身停一拍，敌人身上裂开的那一刻才把剑从身前带回来（不画拖影）。白金细线和斩痕照旧，剑自己的拖影只画出鞘那半圈 |
| 夺血 `drain` | 0.12 抓 · 36/14/44 · 抽在 0.42、0.72、1.02，甩在 1.12 · 1.25，1.15；抓空 0.35 就完 | `0.05 平2.4 倾-3 沉2 扭1 腿5/-6 手-5,-20` | `0.12 平2.5 倾9 沉4 扭-1 腿13/-9 手17,-26`；抓着时往回带到 `倾1 沉3 手12,-31`，每抽一口肩往后一挫（倾 -5，0.1 秒）；甩开前 1.08 秒把手抡到肩后 `倾-2 手-13,-27` | `1.12 平2.0 倾6 沉3 扭0.6 腿11/-9 手19,-19`；抓空：0.35 前往前踉跄半步 `倾7 沉5 手14,-14` | 不挥剑：剑压在身后，左手像爪子一样扑出去、拎起来，最后抡胳膊甩开。血红的手形光从手到判定框前面那条边 |
| 剑气斩 `slash` | 0.10 剑光出去（10/40）· 0.36，0.24 | `0.05 平-2.75 高9 伸8 倾4 沉6 扭1 腿8/-6 手-9,-18` | `0.10 平0 高9 伸14 倾7 沉6 扭0 腿12/-10 手3,-22` | `0.14 平2.1 高9 伸12 倾5 沉5 扭-1 腿11/-9 手10,-27` | 低低的反手横扫，贴着地面，里 → 外；上身几乎不动，全靠腰和手腕，比弧光斩小一圈、干脆一倍 |

### 动作卡：血刃（239）

凶狠、大开大合：预备都往后拧到头，发力整个人扑进去，收招身子压在剑上喘一下。

| 动作 | 判定 | 预备 | 发力 | 收招 | 剑尖、拖影、身体 |
|---|---|---|---|---|---|
| 暴走 `frenzy`（整招霸体） | 0.20 拽人（四周 130/40）· 0.60，0.50 | `0.12 平2.2 高5 伸9 倾8 沉8 扭0.5 腿7/-8 手4,-20` | `0.20 平2.4 高24 伸13 倾-7 沉2 扭-1 腿10/-10 手-14,-31` | `0.42 平0.9 伸11 倾4 沉5 扭-0.4 腿11/-9 手8,-18` | 弓着身子抱住缠绷带的手臂，然后胸口猛地挺开、仰头吼（头往后移 2），两只手往后甩开，斗篷全掀；吼完剑在身前一荡。拖影不画，圈照旧 |
| 饮血突进 `bloodRush`（霸体 0.04–0.30） | 0.04–0.28 · -10 到 20/16/44，冲约 130 · 0.45，0.36 | `0.03 平2.7 高10 伸8 倾6 沉8 扭-1 腿10/-10 手12,-22` | `0.05 平1.1 高16 伸14 倾12 沉6 扭-0.6 腿15/-14 手-13,-26`，冲的时候一直这么横着 ▸ `0.26 平-0.6 高18 伸14 倾9 沉5 扭0.6 腿14/-11 手-12,-22` | `0.31 平-2.6 伸12 倾3 沉6 扭1 腿13/-9 手-8,-18` | 剑平伸在身侧犁过去，最后一下往里抡，脚蹬住地转半圈停下。拖影是一条和冲刺一样长的血红长带，加现在的残影 |
| 鲜血链接 `bloodLink` | 0.15 连上最近的（200/40 之内）· 0.45，0.35 | `0.08 握7,-26 竖-0.1 倾-1 沉2 扭-0.5 腿6/-6 手13,-27` | `0.15 平2.6 伸10 倾6 沉3 扭0.6 腿12/-9 手18,-29` | `0.28 平2.4 倾-2 沉3 扭0 腿9/-8 手10,-24` | 剑刃在左掌上一抹（一闪血红），左手把血甩出去变成血线，再攥拳往回一扯，线绷直。剑只是往后让开 |
| 断头台 `guillotine`（重击，霸体 0–0.55） | 落地那一刻（0.57）· 60/22/30，只在前面 · 0.80，0.66 | 往上（`vz` 大于 0，约 0.28 秒）：`竖2.6 伸8 倾-8 腿-2/-8 提12/14 双` | 往下：`竖4.88 伸13 倾3 腿4/-6 提8/11 双`；落地（`h.slammed`）：`竖6.70 伸13 倾11 沉9 扭0.3 腿15/-12 双` | 到 0.66 跪压着，拧一下剑 `竖6.72 伸12 倾11 沉9 扭0.6 腿15/-12 双`；0.80 拔出 `竖6.80 伸9 倾4 沉4 腿10/-8 双` | 竖劈：人在空中弯成一张弓，剑垂到背后，落地时连人带剑砸下去。血红拖影从头顶一直拉到地上；剑够不到的那一截由地上的竖缝补 |
| 血星 `bloodStar`（觉醒，无敌 0–0.6） | 没有判定 · 0.64，0.50 | `0.14 握11,-24 竖-1.3 倾3 沉5 扭0.6 腿7/-7 手9,-25` | `0.30 竖-1.15 伸14 倾-5 沉-1 扭1 腿8/-8 手-14,-28` | `0.50 竖0.4 伸11 倾3 沉3 扭-0.3 腿10/-8 手-9,-20` | 弓着身把剑竖在脸前，血从缠绷带的手臂顺着剑身往上爬；仰头把剑举过头顶，血在剑尖上凝成星；再把剑放下来指着前面 |
| 血星坠（解放，整招霸体） | 拽 0–0.6，每 0.2 一口；0.80 炸（身前 120，半径 90）；血浪每 0.25 一圈 · 1.40 | `0.12 竖-1.6 伸14 倾-4 沉-1 扭-1 腿8/-8 手14,-34` | 拽：0.2、0.4、0.6 各往回扯一下 `平-3.98 倾-5 沉5 扭0 腿11/-10 手6,-26`，中间手伸回 `手18,-30`；0.70 举剑 `竖-2.4 伸12 倾-6 沉-2 双`；`0.80 竖0.40 伸13 倾11 沉9 腿15/-12 双` | 压到 1.25，每推一圈血浪身子一震（沉多 2，0.08 秒）；1.40 起身 | 左手隔空把敌人往回扯，最后双手一剑砸地，血星跟着这一剑砸在前面。剑只碰自己脚前，伤害在星落的地方，砸地时补一条血红的地裂连过去 |

### 动作卡：灵阵师（240）

端正、从容：剑是画阵的笔、也是指挥的旗。左手（符文手臂）每一招都有手势，符文跟着亮。

| 动作 | 判定 | 预备 | 发力 | 收招 | 剑尖、拖影、身体 |
|---|---|---|---|---|---|
| 降灵 `possess` | 0.15 收阵 · 0.35，0.25 | `0.08 竖0.5 伸12 倾6 沉5 扭0 腿10/-7 手9,-16` | `0.15 平1.9 伸10 倾-3 沉1 扭-1 腿7/-6 手3,-26` | `0.22 握12,-28 竖-1.45 倾0 沉0 扭-0.3 腿5/-5 手5,-30` | 剑尖和左手一起朝地上的阵一点，然后猛地往胸口收，光团跟着手进来；最后剑竖在脸侧，冰、火、毒爬上剑身 |
| 镇魂斩 `requiem`（重击，霸体 0–0.22） | 0.18 · 56/18/50，0.20 引爆所有阵 · 0.62，0.48 | `0.12 竖-2.45 伸13 倾-2 沉-1 扭-0.4 腿6/-6 手9,-28` | `0.18 竖0.15 伸14 倾6 沉3 扭0 腿12/-9 手10,-24` | `0.22 竖0.45 伸12 倾7 沉7 扭0.4 腿13/-9 双` | 竖劈，直上直下，不抡圈：举剑时左手抚过剑身，符文亮；剑尖磕地的那一下阵全炸，左手跟着往剑柄上一按。拖影幽蓝白、窄而直 |
| 亡骑召唤 `deathKnight`（整招霸体） | 0.30 骑士出现 · 0.60，0.50 | `0.15 插16 倾4 沉4 扭0 腿7/-6 双` | `0.30 握15,-32 竖-1.35 倾-3 沉-1 扭-0.6 腿8/-7 手-11,-22` | `0.42 竖0 伸13 倾5 沉2 扭0.3 腿11/-8 手-9,-24` | 插剑、低头，再拔剑举高（骑士从身后升起来），最后剑往前一指，骑士跟着看过去。指挥的动作，剑停得住，不画拖影 |
| 瘟魂阵 `plagueCircle` | 0.16 阵出现（同冰魂阵）· 0.40，0.30 | `0.07 握6,-27 竖-0.1 倾0 沉2 扭-0.5 腿6/-6 手12,-29` | `0.16 平2.4 伸10 倾10 沉10 扭-1 腿14/-11 手14,-9` ▸ `0.22 平2.4 伸10 倾10 沉11 扭-1 腿14/-11 手14,-7` | `0.28 平2.0 倾2 沉3 扭-0.6 腿9/-7 手13,-34` | 左手沿剑身抹到剑尖，整个人压下去，把一团毒按进地里，手停在地上 0.06 秒，手底下挤出一圈毒黄绿（273），剑甩到身后；起身时左手五指张开往上提，毒泡跟着冒 |
| 统领降临 `commander`（觉醒，无敌 0–0.6） | 没有判定 · 0.64，0.50 | `0.16 插14 倾5 沉8 扭0 腿9/-7 双` | `0.35 插14 倾-2 沉2 扭0 腿7/-6 手-12,-37` | `0.50 握13,-29 竖-1.45 倾0 沉0 扭-0.3 腿6/-6 手-9,-22` | 单膝压着剑柄，大阵在身后亮；剑还插着，左手往身后上方一请，统领升起来；拔剑立在脸侧，和统领同一个姿势 |
| 全军冲锋（解放，整招霸体） | 从按下就开始冲，全屏三排，1.2 秒 · 0.80 | `0.06 竖-1.7 伸13 倾-3 沉-1 扭-0.6 腿7/-7 手-10,-24` | `0.16 竖0 伸14 倾8 沉3 扭0.4 腿14/-11 手-13,-26` | `0.60 竖0 伸13 倾6 沉3 扭0.3 腿13/-10 手-12,-24`，0.80 放下 | 剑往前一劈，直直指着，指住不放；骑兵从身后冲过去，带起的风把大衣和围巾往前吹（掀）。骑兵按下就动，预备只能这么短 |

### 动作卡：剑圣（240）

利落、行云流水：预备短，出剑快，收得干净，一招的收尾就是下一招的起手。手里是什么兵器，刃长照那一把；卡上写“双”的，太刀和光剑单手做，空手往反方向甩；双刀放单手的招时，短剑晚半拍跟着划同一条路线。

| 动作 | 判定 | 预备 | 发力 | 收招 | 剑尖、拖影、身体 |
|---|---|---|---|---|---|
| 换剑 `swap` | 没有招式：面板开着是待机，选好以后剑鞘闪 0.25 秒（`sheathFlash`） | 面板开着：剑垂低 `竖0.54 倾1 沉2 腿5/-5 手-4,-19`，空手摸向指着的那一把（巨剑：肩后 `手-12,-40`；太刀：腰前 `手13,-13`；双刀：胸前 `手12,-25`；光剑：后腰 `手-14,-17`） | 换上的 0.08 秒：旧的往鞘里一送，新的抽出来 `竖-0.9 伸13 倾3 扭-1 腿8/-6 手-10,-22` | 到 0.25 秒：剑花一抖，回这把兵器的待机 | 只画，不占时间，任何一招都能打断。空手摸哪，玩家就知道选的是哪 |
| 裂空波 `rift`（霸体 0–0.32） | 0.32 剑光出去（22/60）· 0.70，0.55 | `0.22 平2.6 高10 伸9 倾5 沉8 扭-1 腿12/-10 手11,-20`，停住蓄到 0.27，刃上的白金光往剑尖跑 | `0.32 竖-0.3 伸14 倾2 沉0 扭0.4 腿11/-8 手-10,-18` | `0.38 竖-2.2 伸13 倾-5 沉-3 扭1 腿6/-6 提0/5 手-12,-14` | 上挑：从身后低处贴地撩到头顶，人跟着拧起来踮脚。拖影从脚前一直立到头上，那道高剑光就从拖影里飞出去 |
| 流光连斩 `flurry` | 0.06–0.96 每 0.09（战斗按 1/60 秒一步数，实际每 0.1 秒一下，一共 9 下；画的跟着真打中的那一刻走，攻击速度变了也一样，241）· 46/16/44，收尾 1.00 · 50/16/46 · 1.10，1.00 | `0.025 平1.7 伸9 倾-2 沉1 扭-1 腿6/-6 手10,-23` | 四种路线轮着，八成时间挥、两成时间停，打中时过正前方：① `平` 外 → 里（1.7 到 -1.7）② `斜落`（-1.9 到 1.6）③ `斜挑`（1.6 到 -1.8）④ `竖` 小竖劈（-2.2 到 0.5），打中时 `伸13 倾8 沉5 腿14/-10`，停下时 `伸11 倾5 沉4`，每一下身子都一起一伏，扭跟着翻面；最后接收尾的横扫 | `0.98 斜挑-1.6 伸9 倾2 沉3 扭1 腿9/-8 手-10,-22` ▸ `1.00 平0 伸14 倾6 沉4 扭0 腿13/-10 手3,-24` ▸ `1.05 平2.4 伸12 倾4 沉4 扭-1 腿12/-9 手10,-26`（里 → 外一记最大的横扫，人被带着转一整圈才停） | 上一下停在哪，下一下就从哪起，相邻两下没有同一条路线；剑画着连笔的横 8 字，不是来回摆。脚照走的步子走（10 次一秒），上身不停。拖影每下一道细弧，最多留三道 |
| 轮斩 `wheel`（霸体 0–1.0） | 见右 · 1.20，1.10 | 每一下换兵器前 0.06 秒，旧的甩回身上、新的抽出来（背上和腰间的剑鞘各闪一颗小星） | 巨剑 0.12 · 64/22/56：`0.06 竖-2.3 伸8 倾-7 沉-1 扭-0.6 腿8/-5 提5/0 双` ▸ `0.12 竖0.2 伸12 倾10 沉5 腿14/-10 双` ▸ `0.17 竖0.40 伸12 倾11 沉8 腿15/-11 双`；太刀 0.34 · 70/14/46（往前 5）：`0.28 平2.8 高17 伸5 倾5 沉6 扭-1 腿10/-10 手3,-16` ▸ `0.34 斜挑0 伸14 倾9 沉5 腿15/-12 手-13,-24` ▸ `0.39 斜挑-1.5 伸12 倾5 沉3 扭1 腿12/-9 手-12,-22`；双刀 0.50–0.80 每 0.06（实际每 0.067 秒一下，5 下，同上）· 46/16/44：左右交替，路线依次是右平、左斜落、右斜挑、左平、右斜落、左斜挑，两把剑都不甩到身后去（起落不超过 1.4，273），打中时 `伸14 倾9 沉6 腿14/-11`，每一下往前压；光剑 0.90 · 120/10/46：`0.86 刺0 伸4 倾2 沉4 扭-1 腿6/-8 手13,-25` ▸ `0.90 刺0 伸14 倾9 沉5 扭0.6 腿16/-12 手-14,-24` | `1.00 刺-0.05 伸12 倾6 沉3 腿13/-10 手-12,-22`，1.10 起换回手里的兵器 | 四下四种路线：砸（竖劈）、拔（上挑）、乱斩（左右交叉）、一刺。刺的那一下光刃和白金直线一起伸到 120。中间不回待机，一口气转下来 |
| 剑域 `swordField`（觉醒，无敌 0–0.6） | 没有判定 · 0.64，0.50 | `0.14 握7,-24 竖-1.57 倾0 沉1 扭-0.3 腿3/-3 手6,-26` | `0.32 平0.8 高22 伸14 倾-2 沉1 扭-1 腿9/-8 手-15,-27` | `0.50 竖0.62 伸9 倾0 沉0 扭-0.3 腿4/-4 手-6,-20` | 剑竖在脸前行一个剑礼，然后两臂往两边一展，一圈剑从身上浮出来；剑往下一垂，圈开始转。不抡、不吼，最安静的一个觉醒 |
| 万剑齐发（解放，整招霸体） | 飞剑从按下起 1.5 秒里落完 · 1.00 | `0.10 竖-0.9 伸9 倾2 沉4 扭0.5 腿7/-6 手6,-22` | `0.22 握15,-32 竖-1.4 倾-3 沉-3 扭-0.6 腿7/-7 手-11,-20`，指着天停到 0.45 ▸ `0.55 竖0.1 伸14 倾5 沉2 扭0.3 腿12/-9 手-11,-25` | `0.80 竖2.5 伸9 倾0 沉1 扭-0.6 腿6/-6 手3,-17`，背过半身收剑，剑还在落 | 剑指天，剑圈跟着升上去；往前一指，剑雨换个方向落；人先收剑，伤害还没落完 |

### 动作卡：四把兵器（240）

普攻、冲刺斩、拔刀术、剑气斩各有各的挥法；空中斩、跳、滚这些照通用的卡，只换手里的兵器。巨剑的秒是通用的 ×1.1，前面到哪 ×1.15（数据里现算，别抄）。

| 兵器 | 待机 | 一句话 |
|---|---|---|
| 巨剑 | 扛在肩上 `握4,-22 竖-2.3 沉1 腿6/-5 手9,-20` | 慢、大弧，剑带着人走：预备拖得久，发力两脚离地，收招剑嵌在地上、人压着。碎屑每下都有 |
| 太刀 | 单手垂在身侧，刀尖朝后下 `平2.3 高16 倾1 腿5/-5 手4,-17`。收刀以后手按着刀柄站着 `平2.9 高17 伸5 倾1 沉2 扭-0.6 腿8/-7 手3,-17`，过 0.5 秒才重新抽出来；刀在鞘里时腰上画刀鞘和刀柄 | 一闪就完：出鞘、一刀、归鞘。拖影又细又长（宽 2），0.08 秒就没（普攻三是重击，照重击的 0.16 秒）。收刀时鞘口一点白金 |
| 双刀 | 一前一后、膝盖弯着，前刀平举、后刀反握 `竖0.2 沉3 腿7/-6 左竖2.6` | 左右交替，手停脚不停；每段都带转身，拖影两道，前手白金、后手象牙白，都细 |
| 光剑 | 侧身，光刃斜指地面，轻轻闪 `竖0.6 倾0 腿4/-4 手-7,-20` | 轻：手腕带着走，身子几乎不沉；光刃出招时伸长到判定框前面那条边，收招时缩回来，拖影是一整片发亮的长弧 |

“左”是双刀后手的短剑：同样的面，肩心换成（-2+0.6×倾-3×扭，-26+沉），刃长 19，“伸”打中时 14、别的时候 9；空着的手就是握短剑的这只。通用的卡没写“左”：出招时短剑晚 0.04 秒跟着同一条路线（旋刃在正对面），站、跑、受击时反握垂在身后 `左竖2.6`，格挡时两把在身前交叉。

| 动作 | 判定 | 预备 | 发力（打中） | 收招 | 剑尖、拖影、身体 |
|---|---|---|---|---|---|
| 巨剑 · 普攻一（全部重击） | 0.10 · 51/15/42 · 0.37，0.19 | `0.05 斜落-2.5 伸8 倾-5 沉0 扭1 腿7/-4 双` | `0.10 斜落0 伸12 倾9 沉4 扭0 腿13/-9 双` | `0.15 斜落1.3 伸11 倾9 沉7 扭-0.8 腿13/-9 双` | 从肩上斜着砸下来。剑重，肩先沉、剑后到 |
| 巨剑 · 普攻二 | 0.11 · 53/15/42 · 0.40，0.21 | `0.06 平2.7 伸8 倾3 沉6 扭-1 腿9/-8 双` | `0.11 平0 伸12 倾8 沉5 扭0 腿13/-10 双` | `0.16 平-2.6 伸12 倾6 沉5 扭1 腿11/-9 双` | 剑从地上拖起来横扫一大圈（外 → 里），人被带得转过去；拖的时候地上一溜火星 |
| 巨剑 · 普攻三 | 0.22 · 62/17/46 · 0.62，0.42 | `0.15 竖-2.9 伸8 倾-9 沉-2 扭-0.6 腿9/-6 提9/5 双` | `0.22 竖0.2 伸12 倾12 沉5 扭0 腿15/-11 双` | `0.28 竖0.40 伸12 倾13 沉9 扭0.4 腿16/-12 双` | 跳起来竖劈，全身压上去；落地一圈石墙灰的碎屑往前喷到 62，嵌住到 0.42，脚蹬着才拔出来 |
| 巨剑 · 冲刺斩 | 0.09 · 46/15/40，0.19 · 48/15/40 · 0.51，0.33 | `0.03 刺0.25 伸5 倾6 沉7 扭0.5 腿10/-10 双` | `0.09 刺0 伸8 倾8 沉6 扭0.6 腿14/-12 双` ▸ `0.14 斜挑1.5 伸9 倾7 沉7 扭-0.6 腿13/-11 双` ▸ `0.19 斜挑0 伸12 倾6 沉3 扭0 腿12/-9 双` | `0.24 斜挑-1.0 伸12 倾-2 沉-1 扭1 腿8/-7 双` | 剑顶在肩前连人撞过去，再从下往上掀 |
| 巨剑 · 拔刀术 | 照拔刀术，纵深 24，重击 | 蓄力：剑扛在肩后 `握2,-24 竖-2.75 倾2 沉5 扭-0.8 腿9/-10 双`，越蓄越低 `握2,-21 竖-2.75 倾3 沉8 扭-0.8 腿10/-11 双` | `0.10 竖-3.4 伸12 倾13 沉7 扭-0.8 腿16/-14 双`，剑拖在身后冲 ▸ `0.18 竖-2.8 伸12 倾4 沉1 扭-0.6 腿11/-7 提4/0 双` ▸ `0.26 竖0.42 伸12 倾12 沉8 腿15/-12 双` | `0.36 竖0.42 伸11 倾9 沉7 腿14/-11 双`，拔起来扛回肩上 | 冲的时候剑在后面拖，停下的惯性把剑甩过头顶砸在前面，斩痕同时裂开（宽 1.6 倍） |
| 巨剑 · 剑气斩 | 0.10 出去（26/70，慢）· 0.36，0.24 | `0.05 竖-2.2 伸8 倾-5 沉1 扭-0.5 腿8/-5 双` | `0.10 竖0 伸12 倾9 沉5 扭0 腿14/-10 双` | `0.15 竖0.42 伸12 倾10 沉8 腿14/-11 双` | 竖劈，像把一堵墙推出去；宽剑光从拖影里长出来，高 70，和剑划过头顶的高度差不多 |
| 太刀 · 普攻一 | 0.07 · 46/14/42 · 0.28，0.14 | `0.03 平2.8 高17 伸5 倾3 沉4 扭-1 腿7/-7 手3,-17` | `0.07 斜挑-0.1 伸14 倾6 沉3 扭0 腿12/-9 手-10,-20` | `0.10 斜挑-1.5 伸13 倾4 沉1 扭1 腿10/-8 手-12,-20` | 出鞘上挑，外面低处 → 里面高处；空手扶着鞘往后一带 |
| 太刀 · 普攻二 | 0.08 · 48/14/42 · 0.30，0.15 | `0.04 斜落-1.9 伸9 倾2 沉1 扭1 腿8/-5 手-8,-20` | `0.08 斜落0 伸14 倾7 沉4 扭0 腿13/-10 手-6,-22` | `0.11 斜落1.5 伸13 倾7 沉5 扭-1 腿12/-9 手9,-24` | 翻腕斜斩，里面高处 → 外面低处 |
| 太刀 · 普攻三 | 0.14 · 54/15/44 · 0.44，0.30 | `0.10 平2.9 高17 伸5 倾6 沉7 扭-1 腿10/-10 手3,-16` | `0.14 平0 伸14 倾10 沉5 扭0 腿16/-12 手-13,-22` | `0.18 平-1.8 伸13 倾8 沉5 扭1 腿15/-11 手-12,-20`；0.26 收刀归鞘 `平-3.38 高17 伸5 倾1 沉2 扭-0.6 腿8/-7 手3,-17`（-3.38 就是 2.9 少转一圈：从身后收回来，不再从身前扫一遍） | 低身一步，横着一刀过去，停一瞬，“咔”地收刀，鞘口一闪 |
| 太刀 · 冲刺斩 | 0.08 · 44/14/40 · 0.40，0.26 | `0.03 刺0.05 伸4 倾6 沉6 扭-1 腿10/-10 手12,-24` | `0.08 刺0 伸14 倾10 沉5 扭1 腿16/-13 手-14,-23` | `0.14 刺-0.05 伸11 倾7 沉5 扭0.5 腿14/-11 手-12,-22`，0.22 往外一甩血 `平0.8 伸12 倾3 沉4 扭-0.6 腿11/-9 手-6,-22` | 又长又直的一刺，人和刀一条线 |
| 太刀 · 拔刀术 | 照拔刀术，蓄 0.5 秒就满，冲远三成 | 蓄力：刀在鞘里 `平2.9 高15 伸4 倾5 沉6 扭-1 腿9/-11 手2,-16`，一动不动，只有拇指推刀；整把刀连鞘横在腰上：前面是缠着带子的柄和推开一线的金刀镡，后面是亮蓝的鞘，看得清（241） | `0.06 斜挑0 伸14 倾12 沉6 扭0 腿16/-14 手-13,-21` ▸ `0.14 斜挑-1.3 伸14 倾9 沉5 扭1 腿15/-12 手-13,-20` | `0.26 平-3.38 高17 伸5 倾1 沉3 扭-0.8 腿9/-8 手3,-17` | 人已经到了，刀已经收了，敌人身上才裂开：归鞘的那一响正好在 0.26 |
| 太刀 · 剑气斩 | 0.10 出去（8/40，最快）· 0.36，0.24 | `0.05 平2.8 高14 伸5 倾4 沉5 扭-1 腿8/-8 手3,-16` | `0.10 平0 高12 伸14 倾8 沉5 扭0.3 腿13/-11 手-12,-21` | `0.13 平-0.9 高14 伸13 扭0.8 倾6 沉4 腿12/-10`；0.20 归鞘 `平-3.38 高17 伸5 倾1 沉2 扭-0.6 腿8/-7 手3,-17` | 只出一小段就收，看见的是一根线，不是弧 |
| 双刀 · 普攻一（两下） | 0.07、0.13 · 42/15/42 · 0.27，0.14 | `0.03 平2.0 伸8 倾2 沉3 扭-1 腿7/-7 左斜落-1.8` | `0.07 平0 伸13 倾5 沉3 扭0.4 腿10/-9 左斜落-2.2` ▸ `0.10 平-1.4 伸11 倾5 沉3 扭0.9 腿10/-9 左斜落-2.0` ▸ `0.13 平-1.8 伸9 倾5 沉3 扭-0.2 腿11/-9 左斜落0` | `0.17 平-2.6 伸8 倾4 沉3 扭-1 腿10/-8 左斜落1.2` | 右手横扫，左手跟着斜劈，右肩一拧，右手的刀从身后绕回外侧。能边走边砍：上身照卡，腿走步子（`moveAtk`） |
| 双刀 · 普攻二（两下） | 0.08、0.14 · 44/15/42 · 0.29，0.15 | `0.03 斜挑2.1 伸8 倾3 沉5 扭-1 腿8/-8 左平-1.9` | `0.08 斜挑0 伸13 倾5 沉2 扭0.6 腿11/-9 左平-2.3` ▸ `0.11 斜挑-1.5 伸11 倾5 沉2 扭0.9 腿11/-9 左平-2.2` ▸ `0.14 斜挑-1.7 伸9 倾6 沉3 扭-0.1 腿11/-9 左平0` | `0.18 斜挑-1.8 伸8 倾4 沉3 扭-1 腿10/-8 左平1.5` | 右手上挑，肩一翻，左手接着横抹（里 → 外） |
| 双刀 · 普攻三（三下） | 0.12、0.18 · 46/15/44，0.26 · 50/17/46 重击 · 0.45，0.30 | `0.07 斜落-2.0 伸8 倾-1 沉1 扭0.6 腿6/-5 左斜挑1.5` | `0.12 斜落0 伸13 倾5 沉3 扭0 腿10/-8 左斜挑1.8` ▸ `0.15 斜落1.4 伸11 倾5 沉3 扭-0.9 腿10/-8 左斜挑1.8` ▸ `0.18 斜落1.5 伸9 倾5 沉3 扭-0.1 腿10/-8 左斜挑0` ▸ `0.22 竖3.9 伸9 倾-2 沉-1 扭-0.4 腿8/-6 提4/2 左竖-2.4`，这 0.04 秒身子转一整圈 ▸ `0.26 竖6.48 伸13 倾9 沉5 扭0 腿14/-10 左竖0` | `0.31 竖6.80 伸12 倾9 沉7 腿14/-10 左竖0.6` | 右、左、转身、两把一起从头顶交叉砸下（拖影是个 X） |
| 双刀 · 冲刺斩（三下） | 0.07、0.13 · 40/15/40，0.19 · 42/15/40 · 0.46，0.30 | `0.03 刺0.1 伸5 倾6 沉6 扭-1 腿10/-10 左平-2.2` | `0.07 刺0 伸12 倾8 沉6 扭0.8 腿14/-12 左平-2.7` ▸ `0.13 斜挑2.2 伸9 倾8 沉6 扭-0.3 腿13/-11 左平0` ▸ `0.16 斜挑1.9 伸9 倾7 沉6 扭-0.9 腿13/-11 左平1.8` ▸ `0.19 斜挑0 伸13 倾7 沉4 扭0.2 腿13/-10 左平2.3` | `0.23 斜挑-1.0 伸11 倾4 沉3 扭1 腿12/-9 左平2.0` | 三种路线：右手刺、左手横抹（里 → 外）、右手从外面低处往上撩，冲着打完 |
| 双刀 · 拔刀术（四刀） | 照拔刀术，0.26 起每 0.05 一刀 | 蓄力：两把交叉抱在身后 `平2.7 高18 伸7 倾5 沉6 扭-0.6 腿9/-11 左平-2.9`，越蓄越低 `平2.7 高18 伸7 倾6 沉8 扭-0.6 腿10/-12 左平-2.9` | `0.08 平0 伸13 倾12 沉6 扭0 腿16/-14 左平-2.6`，冲的路上身子转两圈，两把刀甩成一条拧着的带 | `0.26 平2.4 伸11 倾3 沉6 扭-1 腿12/-10 左平-0.5`，背对敌人，一把拖在身后、一把留在身前；0.41 第四刀时两把一起一甩 `平2.8 伸13 倾-2 沉5 扭-1 腿12/-10 左平-0.1` | 四道交叉的斩痕照旧，每裂一道，肩小小一顿（`倾0`，0.02 秒，再回来） |
| 双刀 · 剑气斩（两道） | 0.10 出去（上下各 6，在 160 处交叉）· 0.36，0.24 | `0.05 平-2.0 伸8 倾2 沉3 扭0.3 腿8/-6 左平2.0` | `0.10 平0 伸13 倾6 沉3 扭0 腿12/-9 左平0` | `0.14 平2.3 伸12 倾5 沉3 扭-0.4 腿11/-8 左平-2.5` | 两臂先在胸前交叉，再往两边一剪，左右各甩出一道 |
| 光剑 · 普攻一 | 0.08 · 56/11/42 · 0.32，0.16 | `0.04 斜挑1.5 伸8 倾0 沉1 扭-0.6 腿6/-5 手8,-24` | `0.08 斜挑0.1 伸13 倾3 沉1 扭0 腿10/-7 手-8,-24` | `0.12 斜挑-1.4 伸12 倾1 沉0 扭0.6 腿9/-6 手-11,-23` | 手腕一带，往上撩；光刃出去的时候甩长 |
| 光剑 · 普攻二 | 0.09 · 58/11/42 · 0.34，0.18 | `0.04 竖-2.0 伸9 倾-1 沉-1 扭0.4 腿7/-4 手-9,-22` | `0.09 竖0 伸13 倾4 沉1 扭0 腿11/-7 手-9,-24` | `0.13 竖0.55 伸12 倾4 沉2 扭-0.3 腿11/-7 手-8,-23` | 单手竖劈，一条长长的立弧，落点轻，不砸地 |
| 光剑 · 普攻三（重击，定身久） | 0.16 · 66/11/44 · 0.50，0.34 | `0.10 刺-0.05 伸4 倾-4 沉3 扭-1 腿4/-7 手14,-25` | `0.16 刺0 伸14 倾7 沉4 扭1 腿16/-10 手-14,-27` | `0.20 刺0 伸14 倾8 沉5 扭1 腿17/-10 手-14,-28`，停到 0.34，光刃一截截缩回来 | 弓步长刺，空手往后上方一扬。刺中的那一下光刃亮一档。刺盖不住上下，靠光刃外面一圈宽的光（见“要注意的”） |
| 光剑 · 冲刺斩 | 0.08 · 52/11/40 · 0.46，0.30 | `0.03 平2.4 伸8 倾4 沉3 扭-1 腿9/-9 手10,-24` | `0.08 平0 伸13 倾6 沉3 扭0 腿13/-11 手-8,-24` | `0.13 平-3.1 伸14 倾4 沉3 扭1 腿12/-9 手-12,-24`，0.22 前滑着收住 | 滑步，光刃贴着身侧横带过去，扁得像一条线（纵深只有 11） |
| 光剑 · 拔刀术（人不冲） | 0.02 剑光射出去（纵深 16，260–400 远）· 0.50，0.40 | 蓄力：单手把光刃收在腰后 `平2.9 高16 伸5 倾2 沉4 扭-1 腿8/-8 手12,-25`（蓄满 `平2.9 高16 伸5 倾2 沉5 扭-1 腿9/-8 手12,-25`），空手平伸瞄着前面；光从剑柄往刃尖爬 | `0.02 刺0 伸14 倾6 沉3 扭1 腿15/-10 手-13,-26` ▸ `0.05 刺0 伸12 倾4 沉3 扭1 腿15/-10 手-13,-26`（后坐）▸ 0.10 回到上一个，停到 0.20 | `0.30 平2.4 伸10 倾0 沉1 扭-0.6 腿7/-6 手-6,-20` | 剑光 0.02 秒就出去，所以没有拔的过程：松手就已经在刺的姿势里，后坐往后一挫（倾少 2，0.08 秒） |
| 光剑 · 剑气斩 | 0.10 出去（10/40，飞到房间边）· 0.36，0.24 | `0.05 竖-1.7 伸9 倾-2 沉0 扭-0.4 腿7/-5 手9,-25` | `0.10 竖0 伸14 倾5 沉1 扭0.2 腿12/-8 手-10,-25` | `0.14 竖0.3 伸13 倾5 沉2 扭0.3 腿12/-8 手-11,-25` | 往前一甩，光刃离手似的飞出去，手里那截暗一下再亮回来 |

### 动作卡：套装多出来的一下（240）

| 动作 | 判定 | 预备 | 发力 | 收招 | 剑尖、拖影、身体 |
|---|---|---|---|---|---|
| 巡夜者 5 件 跺剑（坠星斩以后再按，霸体） | 0.08 圈放出（半径 110、150）· 0.30，0.24 | `0.04 握14,-40 竖1.57 倾1 沉0 腿6/-6 提5/0 双` | `0.08 插16 倾6 沉7 腿11/-10 双` | `0.16 插16 倾5 沉5 腿10/-10 双` | 剑提起来再往地上一戳，前脚跟着跺；第二下不蹲：剑举得更高，抬膝停一拍，再整个人往前扑，后腿在地上拖直，剑插得更远（275，273 那一版还是和第一下像）：`0.02 握-2,-47 竖1.3 倾-6 沉-3 扭-0.8 腿12/-4 提16/0 双` ▸ `0.05 握4,-47 竖1.5 倾-5 沉-3 扭-0.6 腿14/-4 提17/0 双` ▸ `0.08 插26 倾13 沉6 扭0.7 腿8/-19 双` ▸ `0.16 插26 倾12 沉5 扭0.6 腿8/-19 双` |
| 灰烬 5 件 收尾一斩（旋刃以后，霸体） | 0.15 · -40 到 44/20/48 · 0.30 | `0.11 平2.8 高20 伸9 倾-4 沉6 扭-1 腿9/-9 手11,-24` | `0.15 平0 高20 伸14 倾9 沉7 扭0 腿16/-12 手-12,-24` | `0.19 平-3.0 高20 伸14 倾6 沉8 扭1 腿14/-12 手-10,-20` | 顺着旋刃的惯性再抡大半圈，比旋刃宽一圈，外面再跟一道绕身的灰弧（273）；身后也有判定，所以这一下的拖影过了背后也画，按重击的颜色和厚度，一整圈都亮；灰烬绕身溅开一圈 |
| 剑术院 5 件 斩回来（拔刀术以后再按） | 照拔刀术，反方向 · 0.50，0.40 | 0–0.02 原地拧身 | 照手里兵器的拔刀术，路线反过来（`u` 正负对调，扭也对调） | 照拔刀术 | 两道斩痕交叉成 X，人也一来一回 |

### 要注意的（判定和模型对不上、画不圆的地方）

- **剑比判定短**：剑够不到判定框前面那条边，差的几像素靠剑光补，不要把剑画长。打中那一刻差 5 像素以上的：

  | 招 | 判定到 | 剑尖到 | 怎么补 |
  |---|---|---|---|
  | 重劈、裂骨斩、镇魂斩、断头台 | 54、58、56、60 | 49、52、49、49 | 剑光长出 5–11，像压出去的风 |
  | 巨剑普攻三 | 62 | 53 | 剑光加落地往前喷的碎屑 |
  | 太刀普攻三段 | 46、48、54 | 40、42、47 | 细长的弧本来就比刀长 |
  | 双刀左手的每一下、第三段最后一下 | 40–46、50 | 32–37、45 | 短剑的弧画长 10 上下，不把短剑画长 |
  | 光剑四下（普攻三段、冲刺斩） | 56、58、66、52 | 35、37、43、39 | 光刃自己伸长到那条边，再缩回来 |
  | 轮斩的巨剑、太刀、光剑 | 64、70、120 | 52、43、43 | 巨剑靠碎屑，太刀靠又细又长的弧，光剑靠白金直线（照旧） |

- **空中斩往下到脚底 30**：剑尖只到脚下 10 上下，下面 20 像素全靠拖影：剑过了正前方以后，外沿改成画到判定的底边（脚下 30），往前仍不超过判定的前边。
- **突刺盖不住上下**：冲刺斩第一下、太刀冲刺斩、光剑第三下、轮斩的光剑，判定都有 40 多高，刺只是一条线。刺的拖影画成一个尖头的扁梭（最厚 14 像素，光剑 18），不查盖住几成。
- **光剑的判定窄**（纵深 11，别的兵器 14–17）：平扫压得特别扁（k 约 0.2），不要画成大椭圆，不然看着扫到了却打不中；它的长弧用竖和斜的面画。
- **不是剑打的**：坠星斩两边 72、法阵、血星坠、剑光、拔刀术的整条路，照旧由圈、阵、星、光来盖，剑只负责“从哪发出来”。断头台的剑到 49，再往前到 60 是地上的竖缝。
- **判定框是方的，剑光是圆的**：前面的上下两个角永远露一点，这是允许的；背后不许多画（只有旋刃、灰烬收尾、空中斩身后有判定）。
- **双刀的短剑要自己动**：现在它是跟着右手固定偏 0.5 一起转的（`saint.ts` 的 `saintSword`），要拆出来由左手挥（枪手的 `farGun` 就是另一只手拿枪的画法）。
- **剑不进地**：竖面的 `u` 到剑尖碰地为止（蹲得越低越小，普攻三约 0.46）；平、斜的 `u` 大于 0 时剑尖在画面上低于脚底，那是往镜头这边，不算进地，但最多低 17（判定的纵深）。换面途中和拿着更长的巨剑放通用的招，会多进一两像素，照“贴着地走”夹住。
- **枪手共用这张姿势表**：`heroPose` 里站、走、跑、跳、后跳、滚、受击、倒地是两个职业一起用的，枪手只在上面改几样。剑士的新姿势要分开走，枪手的画面一个像素都不变。
- **新加的字段都写成可选**，不写就是老样子：结局、吊笼、选职业的卡和你的影子各自拼 `Pose`。
- **你的影子不跟着变**：它有自己的姿势表（`shadowMoves.ts`），前摇和判定有自己的测试；用 `kneelPose` 和待机的几处（结局、吊笼、选职业的卡），改完看一眼没坏就行。
- **逻辑里的随机数**：`fx.ts` 的 `burst`、`dust`（落地的土、火星）用的是有种子的随机数，删一个、加一个都会让 `balance:same` 变。拖影和新加的火星放在画面那一层，用 `fxRandom`；`arcFx` 不碰随机数，可以换掉。
- **觉醒和解放是同一个 `mkey`**：血星、统领、剑域开启和解放用 `h.move.name` 分开（枪手的 `bombing` 也是这么分）。拔刀术蓄力时 `h.move` 是空的，看 `chargeNow()`；夺血抓空时 `dur` 会变成 0.35。
- **描边和背身再画一遍**：姿势只能由 `h` 算出来，同一帧画几遍都一样（状态描边、大个子身后、连冲的残影都会重画主角）。剑身、短剑进人物那张图（136×124，剑举过头和光刃伸长都放得下才行，光刃本来就在图外面），拖影不进。
- **跟着剑身走的东西**：降灵的冰霜火苗、剑冢的魂火圈、史诗的特色光、格挡的白金线，现在都照 `arm` 的角度画，剑换了面、缩短了，它们也要跟着缩。夺血的力量圈和伸出去的左手是钉在固定位置画的（`blood.ts`），要改成跟着手走。

## 法杖的动作（M9，照项目主人 2026-12-25 定的“动作有力度、有变化”）

魔法师不是站着伸手：杖是一根一人多高的木头，抡得动、杵得响、转得开。规矩照“剑士的动作”：每招至少三个关键姿势（预备、发力、收招），越重的招预备越明显、收招越长；杖头走过的路就是拖影的形状；相邻两招路线不一样；只由画法决定，判定、时间照 `data/`。坐标、秒、`平 / 竖 / 斜落 / 斜挑 / 刺 / 插` 这些记号照“动作卡：共用约定（237）”，刃长换成手到杖头 16、手到杖尾 10（两头都能打）；做的时候把具体数补进这张表后面，和剑士的卡一样有测试对照。

杖和剑不一样的地方，这几样是法杖才有的，每一招至少用上一样：
- **换手**：杖从右手倒到左手，或者两手分开、合拢。
- **转杖**：手腕一翻，杖在身侧竖着转一整圈（拖影是一个立着的圆），用在预备或收招。
- **杵地**：杖尾往地上一顿，地面起一圈灰，袍子下摆跟着一鼓。重的法术都从这一下出去。
- **空手**：另一只手推、抓、托、画圈。飞出去的东西从杖头走，落下来、站起来的东西听空手的。
- **衣服**：袖子和下摆晚 0.05 秒往反方向甩；水晶亮满时整个人的边上被它照亮一档。

三派各有味道：**元素师**大开大合，两只手换着来，像在拽一阵风；**召唤师**身子低，常蹲下、常贴着地跑，左手一直牵着线；**奇术师**一格一格地动，快，停住，再快，像秒针，收招特别干净。

| 动作 | 预备 | 发力 | 收招 | 杖头路线、身体 |
|---|---|---|---|---|
| 待机 | 杖立在身前，左手揣袖子（251 改：靠在肩上水晶会被挡住） | 呼吸时水晶高低一像素，兜帽跟着动 | — | 元素师左手掌心托一粒小火；召唤师半蹲，手指绕着绳；奇术师站得笔直，沙漏每秒跳一格 |
| 走、跑 | 走：杖当拐棍，隔一步点一下地 | 跑：杖横握在身后，身子前倾，下摆鼓起 | 急停时杖尾划地一道 | 召唤师跑得最低，线从左手往后拖 |
| 跳、后跳、前滚翻 | 杖尾撑地一顿 | 跳：借力弹起，两脚收拢；后跳：杖横在胸前往后飘；滚翻：抱着杖团成一团 | 落地杖尾先着地 | 擦过一招的那一刻，水晶闪满，杖头甩出一圈星屑 |
| 飞弹（普攻一） | 杖收在左腋下 | 反手往前一**点**，像敲门 | 杖头停在身前，手腕往上抬一点 | 突刺，短；左肩在前；身子只倾一点 |
| 双飞弹（普攻二） | 接着上一下的势头往回拉 | 腰一拧，杖头在身前**画一个平躺的圈**，甩出两颗 | 杖转到背后，右手在后、左手推掌朝前 | 横扫（平），从里往外；踏一步 |
| 大飞弹（普攻三） | 两手合拢，杖举过头顶，人往后仰，水晶聚成一大团光（0.2 秒，看得见在攒） | 整个人**往前压**，杖从头顶抡到身前，光被砸出去 | 杖尾杵地，单膝弯着，下摆往前荡 | 竖劈；重心从后脚压到前脚；后坐把人往后顶半步 |
| 杖扫（冲刺） | 跑动中压低，杖拖在身后 | 滑步，杖贴着地面**扫一个大扁弧** | 顺着转大半圈站起来，杖扛上肩 | 平、低（高 8）；拖影贴地，带土 |
| 坠地（空中） | 半空缩身，杖竖着抱在胸前，杖头朝下 | 直直**扎下去**，人变成一条竖线 | 落地单膝跪，杖插在地里，光圈推开，兜帽掀起来 | 插；下落时下摆和围巾笔直朝上 |
| 气浪 | 杖倒到左手，往身后一收，人侧过来 | 左脚一跺，杖尾**从下往上撩**，右掌跟着往前一推 | 杖停在头顶，下摆整个翻上去 | 斜挑；光从地面涌起来，不从杖头出 |
| 闪现 | 往那一边一沉肩，杖先伸出去 | 人缩成一条横线，杖头拽着自己走 | 从另一头跨出来，杖尾点地刹住 | 原地留下的光是一个站着的人形，0.1 秒后炸开 |
| 引星 | 左手高举，五指张开往天上一抓 | 往下**一拽**，像拉钟绳，人跟着蹲下去 | 杖尾杵地；落点亮的那一下抬头看 | 空手为主，杖不动；星屑落下来时画面往下沉一格 |
| 扫光 | 杖平端在腰侧，两手一前一后，像端着一根水管；脚分开站稳 | 光喷出去，人被**往后顶**，脚底磨出两道印 | 光一断，杖头往上一跳，冒一缕烟 | 上下挪时整个上身跟着转，杖头领着走 |
| 火球 | 杖头在身前搅一圈，越搅火越大 | 右手把火球往前一**抛**，左肩跟着送出去 | 甩手，手套上冒烟 | 圆圈接突刺 |
| 冰锥 | 杖横在胸前，左手沿着杖抹过去，抹出三根冰 | 往外一**甩**，三根一起飞 | 杖背到身后，哈一口白气 | 横扫，从胸口往外；手是平的 |
| 雷击 | 杖尖朝天一指，停住半拍 | 往下**一斩**，三道雷跟着砸 | 杖头停在膝盖边，头发竖起来几根再落下 | 竖劈，但短，只到膝盖；快 |
| 冰墙 | 蹲下，左掌按地 | 站起来的同时两手**往上抬**，墙跟着长 | 拍拍墙 | 空手；杖背在背上 |
| 雷云 | 把一团云从袖子里抖出来，往上一托 | 云蹿到头顶，人仰头看它停稳 | 低头，一滴雨落在鼻尖上 | 空手托举；杖夹在胳膊底下 |
| 火雨 | 杖在头顶**转两圈**，越转越快 | 猛地往前一指，第一颗火落下来 | 转身背对着火走开半步 | 立着的圆，再突刺 |
| 火蜥蜴、冰狼、雷鸟 | 单膝跪下，左手按住地面（雷鸟是朝天伸手） | 手一**提**，精灵从手底下钻出来，绳子亮一下 | 拍拍它的背，站起来 | 空手；杖插在身边，站起来时拔出来 |
| 石魔像 | 杖尾重重**杵地**三下，一下比一下重 | 第三下，地裂开，石头一块块叠起来 | 双手叉腰往后退一步 | 杵地；镜头震一下 |
| 替身 | 左手把线往怀里一收，侧身沉肩 | 整个人**顺着线被拽过去**，中间只剩一道绿光 | 落在那一头，转身朝着刚穿过的敌人（没穿过人就照原来的方向，258），线还在手上嗡嗡颤 | 身子横着飞，围巾笔直 |
| 共鸣爆发 | 两手抓住线往两边一扯，绷到头 | 手指**一弹**，所有的线一起断 | 甩甩手，慢慢收回来 | 像拨琴弦；杖靠在肩上 |
| 引力井 | 掌心朝下，五指慢慢收拢 | 手腕一翻，把一个黑点**丢出去** | 手心还对着那边，往回勾一下 | 空手；身子往井的方向被吸得歪一点 |
| 空间切割 | 杖尾拎在手里，杖头垂到地上 | 从下往上**一道细直线**，划完就停住，一动不动 | 半拍以后线裂开，他才放下手 | 斜挑；快、停、再快 |
| 时停 | 右手食指竖在嘴边 | 打一个**响指**，周围一下没了声音 | 手停在半空，账结清时才放下 | 空手；沙漏同时停住 |
| 传送门 | 杖头在身前画一个竖着的圆，脚下画一个 | 左手穿进圆里，**一拧** | 手停在半空挥一下（261，原来从另一扇门里伸出来，太小看不清） | 立着的圆；两扇门同时转开 |
| 逆转 | 沙漏转到面前，一把扣住 | 沙漏**翻过来**，人倒着走回去，动作全是反的 | 站在原来的地方，血回来，沙漏自己转正 | 前三秒的动作倒放（取几帧就行） |
| 时差 | 杖尾在脚边画一整圈，刻度一格格亮 | **往下一按**，圈铺开 | 站在圈中间，袍子慢慢飘 | 回旋，低；圈外的东西飘得慢 |
| 元素轮转 / 元素天灾 | 三种颜色从杖里往上冲，人离地一寸 / 两臂大张，仰头 | 往中间一合，颜色开始绕身转 / 两手**往下猛地一砸** | 睁眼，三粒光映在脸上 / 落回地上，最后一道雷才下来 | 两只手，不用杖 |
| 共鸣核心 / 星灵 | 双手把线举过头顶 / 手伸向鹿的额头 | 印记一亮，所有的线一起亮 / 翻身**骑上去**，围巾往后一甩 | 线垂下来 / 骑着时身子前倾，杖当长枪横着 | 起身骑的那一下是跨，不是跳 |
| 时空回廊 / 终焉时刻 | 杖尾一杵，肩后走出三个自己，一个比一个淡 / 两掌夹着立起来的杖，合在胸前 | 四个人一根接一根**把杖举起来** / 两掌**慢慢分开**，颜色从画面上退走 | 杖尾再杵一下，三个自己落后半步站好 / 手停在两边，接着就能动手（265，原来“时间一动把手放下”：停着的 4 秒他一直在打） | 四个人的动作差一拍 |

- 受击、倒地、起身照剑士的骨架（受击时杖被打得横过来；倒地杖脱手半寸；起身拄着杖）。
- 旧我用同一套姿势（样子见“旧我”那张卡），**不画描边**（纯白描边是无敌，不能混）；他放的招照原来的样子褪一档色，边上一圈象牙白，和自己放的分得开。

### 动作卡：法杖（没转职，251）

记号照“动作卡：共用约定（237）”，另加两个：**跪**（单膝跪地）、**换**（杖在左手，右手空着；“手”写的就是右手）。“握”是拿杖的手的位置，杖头在手前 18 像素、杖尾在手后 12 像素，所以手离地 12、`竖-1.5` 就是杖杵在地上。打中的那一刻跟着数据走，下表的秒是现在的数；带 ▸ 的一格一格按顺序走。

| 动作 | 判定 | 关键姿势（加粗的是打中那一下） | 杖头、身体 |
|---|---|---|---|
| 普攻一 飞弹 `atk1` | 0.08 飞出 · 0.32，0.18 | `0.03 握1,-19 竖-0.15 倾-2 沉2 扭-1 腿4/-6 手-6,-20` ▸ **`0.08 刺-0.06 伸13 倾4 沉2 扭0.6 腿9/-7 手-10,-24`** ▸ `0.13 刺-0.4 伸11 倾3 沉1 扭0.5 腿8/-7 手-11,-22` | 从左腋下反手一点，像敲门；一条短短的直光 |
| 普攻二 双飞弹 `atk2` | 0.08、0.13 飞出 · 0.34，0.20 | `0.04 平-2.4 伸8 倾-1 沉2 扭-1 腿4/-6 手8,-24` ▸ **`0.08 平-0.5 伸13 倾3 沉3 扭0 腿9/-7 手4,-26`** ▸ **`0.13 平0.5 伸13 倾4 沉3 扭0.4 腿10/-8 手9,-27`** ▸ `0.17 平2.5 伸10 倾3 沉2 扭-0.4 腿10/-8 手14,-27` | 从里往外画一个平躺的圈，最后杖转到背后，左手推掌 |
| 普攻三 大飞弹 `atk3`（重击） | 0.20 飞出 · 0.54，0.38 | `0.08 握6,-31 竖-1.8 倾-3 沉1 扭-0.5 腿5/-5 双` ▸ `0.16 握2,-41 竖-2.4 倾-7 沉-2 腿8/-4 提4/0 双` ▸ **`0.20 竖0.35 伸14 倾9 沉4 扭0.4 腿14/-9 双`** ▸ `0.23 竖0.62 伸12 倾10 沉7 扭0.5 腿14/-10 双` ▸ `0.32 握14,-12 竖-1.45 倾4 沉7 腿12/-10 手-9,-18` | 两手举过头顶、人往后仰；抡到身前；再把杖尾杵在地上，起一圈灰 |
| 杖扫 `dash` | 0.10 · 44/16/30 · 0.46，0.30 | `0.04 平2.7 高8 伸8 倾6 沉8 扭-1 腿10/-10 手12,-20` ▸ **`0.10 平0 高8 伸14 倾6 沉8 扭0 腿13/-11 手-8,-22`** ▸ `0.15 平-2.6 高8 伸12 倾5 沉7 扭1 腿12/-10 手-11,-20` ▸ `0.28 握5,-22 竖-2.5 倾1 沉3 腿9/-7 手9,-20` | 贴地大扁弧（高 8）带一溜土，收招时杖上肩 |
| 坠地 `air` | 落地那一刻 · 0.40，0.40 | `0.05 握5,-20 竖1.4 沉-1 腿4/2 提12/11 双` ▸ `0.10 握3,-26 竖1.57 倾0 沉-3 腿1/-1 提0/2 双` ▸ **`0.20 握10,-17 竖1.57 倾6 沉9 腿9/-8 双 跪`** ▸ `0.29 握10,-17 竖1.57 倾6 沉9 腿9/-8 双 跪` ▸ `0.38 握11,-16 竖1.4 倾2 沉4 腿7/-7 双 跪0` | 空中停在“扎下去”那一姿势，等碰到地；落地单膝跪，圈推到判定那么大，剩下的时间慢慢起身 |
| 后跳 `back` | 无 · 0.32，0.30 | `0.03 握10,-13 竖-1.3 倾-2 沉5 扭-1 腿9/-3 手8,-22` ▸ `0.15 握8,-24 竖-0.15 倾-7 腿9/4 提9/11 手15,-25` ▸ `0.30 握13,-13 竖-1.75 倾4 沉7 扭-1 腿9/-10 手-9,-18` | 杖尾一撑，杖横在胸前往后飘，落地杖尾先着地 |
| 前滚翻 `roll` | 无 · 0.32，0.30 | `0.03 握6,-14 竖-0.4 倾9 沉9 腿4/-11 双` ▸ `0.15 握6,-14 竖-0.4 倾9 沉9 腿4/-4 双` ▸ `0.29 握13,-13 竖-1.6 倾5 沉7 腿9/-9 手-8,-18` | 0.04–0.26 抱着杖团成一团：一角兜帽，杖从两头露出来 |
| 气浪 `gust`（重击） | 0.10 · -8 到 52/22/48 · 0.46，0.28 | `0.05 握-6,-17 竖-0.9 倾-2 沉5 扭-1 腿5/-6 手9,-20 换` ▸ **`0.10 握11,-21 竖-3.14 倾4 沉2 扭0.3 腿11/-8 手16,-27 换`** ▸ `0.15 握7,-38 竖-4.4 倾1 沉-1 扭0.6 腿9/-7 提0/2 手18,-29 换` ▸ `0.26 握7,-39 竖-4.5 沉-1 扭0.6 腿9/-7 提0/2 手17,-28 换` | 杖倒到左手，杖尾从下往上撩，右掌往前推；光从地面涌起来，不从杖头出，所以没有拖影 |
| 闪现 `blink` | 0.08 走，0.13 到 · 0.26，0.18 | `0.04 握8,-22 竖-0.1 倾6 沉4 扭0.5 腿6/-8 手-9,-24` ▸ **`0.08 刺0 伸14 倾12 沉4 扭1 腿14/-13 手-14,-26`** ▸ `0.14 握14,-13 竖-1.95 倾-4 沉4 腿11/-6 手-9,-26` ▸ `0.18 握13,-13 竖-1.7 倾-1 沉3 腿8/-6 手-8,-22` | 杖先伸出去；到了杖尾点地刹住，脚印亮一下 |
| 引星 `starcall` | 0.14 · 0.42，0.30 | `0.08 握14,-13 竖-1.5 倾-3 沉-1 扭0.5 腿5/-5 手9,-41 换` ▸ **`0.14 握14,-13 竖-1.55 倾6 沉8 扭0 腿10/-8 手6,-19 换`** ▸ `0.20 倾7 沉9 手3,-19` ▸ `0.28 倾-3 沉4 腿8/-7 手3,-19` | 右手往天上一抓、往下一拽，人蹲下去，再抬头看；杖在左手，杵着不动 |
| 扫光 `ray`（整招霸体） | 0.12–1.08 · 1.20，1.05 | `0.05 握5,-17 竖0.3 倾3 沉3 扭-0.6 腿7/-8 手12,-22` ▸ **`0.12 握8,-20 竖0 倾-4 沉4 扭-0.2 腿12/-10 手18,-24`** ▸ `0.30 倾-7 沉6 扭-0.5 腿13/-11 手17,-23` ▸ `0.46 倾-3 沉4 扭0 腿12/-9 手18,-25` ▸ `0.64 倾-7 沉6 扭-0.5 腿13/-11 手17,-23` ▸ `0.80 倾-3 沉4 扭0 腿12/-9 手18,-25` ▸ `0.96 倾-7 沉6 扭-0.5 腿13/-11 手17,-23` ▸ `1.08 握8,-20 竖0 倾-4 沉4 扭-0.2 腿12/-10 手18,-24` ▸ `1.13 握9,-21 竖-1 倾-1 沉2 扭0 腿9/-8 手7,-21` | 杖平端，杖头在（26，-20），光从那里出；人往后仰，脚下磨出两道印；上下挪时腿照走；光一断杖头往上一跳，冒一缕烟 |
| 引力井 `gravity` | 0.16 · 0.42，0.30 | `0.09 握-8,-18 竖-2.6 倾-2 沉1 扭-0.7 腿5/-6 手4,-34 换` ▸ **`0.16 倾8 沉3 扭0.8 腿13/-8 手19,-26`** ▸ `0.21 倾9 沉3 手20,-22` ▸ `0.28 倾5 沉2 扭0.3 手12,-25` | 杖收到身后；右手五指收拢，捏出一个黑点丢出去，再往回勾一下 |
| 空间切割 `slit` | 0.10 · 0.44，0.30 | `0.05 握3,-14 竖1.2 倾3 沉5 扭-0.8 腿5/-6 手-9,-20` ▸ **`0.10 竖-0.1 伸14 倾4 沉2 扭0.2 腿10/-8 手-11,-22`** ▸ `0.13 竖-1.15 伸14 倾1 沉-1 扭0.8 腿9/-8 手-13,-25` ▸ `0.30 竖-1.15 伸14 倾1 沉-1 扭0.8 腿9/-8 手-13,-25` | 杖头从地上直着划上去，划完一动不动 |
| 火球 `fireball`（重击） | 0.16 · 0.50，0.36 | `0.04 握12,-22 竖-0.9 倾-2 沉2 扭-0.4 腿4/-6 手9,-28` ▸ `0.12 握11,-23 竖-7.2 倾-4 沉3 扭-0.7 腿5/-7 手10,-30` ▸ **`0.16 刺-6.28 伸14 倾8 沉3 扭0.8 腿14/-9 手15,-26`** ▸ `0.21 刺-6.1 伸13 倾9 沉4 扭0.8 腿14/-9 手12,-24` ▸ `0.32 握11,-19 竖-7.3 倾1 沉2 腿9/-7 手14,-22` | 杖头在身前搅一整圈，再往前一抛；甩手，手上冒烟 |
| 冰锥 `icicle` | 0.12 · 0.46，0.32 | `0.04 握8,-21 竖-0.4 倾-1 沉2 扭-0.6 腿5/-5 手10,-24` ▸ `0.08 平-1.9 高23 伸8 倾-8 沉5 扭-1 腿3/-9 手14,-28` ▸ **`0.12 平0 高22 伸14 倾9 沉4 扭0.6 腿14/-10 手4,-25`** ▸ `0.16 平1.8 高20 伸13 倾12 沉6 扭1 腿15/-11 手-11,-25` ▸ `0.27 握-7,-17 竖2.8 倾4 沉3 扭0.2 腿10/-8 手7,-27` | 先往后拧、蹲一下，再整个身子跟着杖往外甩，前脚跨出去（306b：原来身子几乎不动）；杖横在胸前，从胸口往外甩；杖背到身后，哈一口白气 |
| 雷击 `strike`（第一道重击；元素师，252） | 0.12 · 0.36，0.24 | `0.04 握5,-29 竖-1.3 倾-2 沉0 扭-0.3 腿4/-4 手-7,-20` ▸ `0.08 握4,-33 竖-1.57 倾-4 沉-2 扭-0.4 腿5/-3 手-9,-17` ▸ **`0.12 竖0.5 伸14 倾8 沉5 扭0.5 腿12/-9 手-11,-27`** ▸ `0.16 竖1.05 伸12 倾9 沉7 扭0.6 腿12/-10 手-12,-26` ▸ `0.27 握12,-16 竖0.9 倾3 沉3 腿9/-7 手-8,-20` | 杖尖朝天一指，停半拍；一斩到膝盖边，短；头顶几根头发竖起来再落下 |
| 冰墙 `iceWall`（元素师，259） | 0.18 立起 · 0.46，0.34 | `0.07 握-8,-22 竖-2.1 倾6 沉9 扭-0.3 腿7/-7 手11,-11 跪` ▸ `0.13 倾7 手12,-11` ▸ **`0.18 倾-3 沉0 扭0.3 腿8/-7 手13,-35 跪0`** ▸ `0.23 倾-4 沉-2 手11,-41` ▸ `0.32 倾3 沉2 腿7/-7 手15,-25` | 杖背在背上；单膝蹲下，掌按地，霜从掌下往前爬；站起来手往上抬，墙跟着长；拍拍墙 |
| 雷云 `stormCloud`（259） | 0.14 · 0.40，0.30 | `0.05 握-8,-18 竖2.7 倾8 沉8 扭-0.9 腿10/-8 手9,-9 换` ▸ `0.09 倾3 沉5 扭-0.2 手14,-20` ▸ **`0.14 倾-7 沉-3 扭0.7 腿9/-6 提4/0 手9,-43`** ▸ `0.20 倾-8 沉-2 扭0.6 提3/0 手6,-44` ▸ `0.28 倾3 沉2 扭0 腿6/-6 提0/0 手7,-20` | 杖夹在身后；一团云从袖口抖出来，往上一托，仰头看它停稳，再低头 |
| 火雨 `fireRain`（0–0.3 霸体；259） | 0.30 · 0.60，0.46 | `0.05 握6,-32 竖-0.9 倾-1 沉1 扭-0.3 腿5/-5 手-7,-24` ▸ `0.17 握4,-37 竖-4.6 倾-3 沉0 扭-0.5 腿5/-6 手-8,-26` ▸ `0.26 握4,-38 竖-13.2 倾-4 沉-1 扭-0.7 腿5/-7 手-9,-27` ▸ **`0.30 刺-12.57 伸14 倾9 沉4 扭0.8 腿14/-9 手-11,-25`** ▸ `0.36 刺-12.5 伸13 倾8 沉4 扭0.8 腿14/-9 手-11,-23` ▸ `0.46 握-8,-18 竖-9.75 倾-2 沉1 扭-0.6 腿6/-7 手-6,-18` | 杖在头顶转两圈，后一圈快得多；猛地往前一指；收杖，人往后靠半步 |
| 火蜥蜴、冰狼 `salamander`、`iceWolf` | 0.20 · 0.42，0.30 | `0.09 握-10,-15 竖-1.65 倾6 沉9 腿7/-7 手11,-11 换 跪` ▸ `0.16 倾7 手12,-11` ▸ **`0.20 倾-2 沉4 腿8/-7 手13,-33 跪0`** ▸ `0.26 倾4 沉5 手14,-20` ▸ `0.30 倾2 沉3 手13,-22` | 单膝跪，手按地（掌下一圈翠绿的光），手一提它钻出来，拍一拍，站起来；杖插在身后 |
| 替身 `trade`（重击；召唤师，253） | 0.10 · 0.30，0.20 | `0.03 握9,-15 竖-1.3 倾-5 沉4 扭-0.9 腿8/-7 手-3,-21` ▸ **`0.10 握-7,-20 竖2.95 倾13 沉5 扭1 腿-3/-14 提5/3 手18,-24`** ▸ `0.14 握12,-13 竖-1.75 倾-6 沉6 扭-0.6 腿11/-9 手-9,-24` ▸ `0.20 握12,-13 竖-1.6 倾-2 沉4 腿8/-7 手-7,-22` | 左手把线往怀里一收，侧身沉肩；0.04–0.10 人只剩一道绿光；到了杖尾点地刹住，左手拖在身后，线还在手上 |
| 雷鸟 `thunderbird`（召唤师，260） | 0.16 · 0.40，0.30 | `0.06 握-10,-15 竖-1.65 倾3 沉5 扭-0.3 腿6/-6 手9,-22 换` ▸ `0.11 倾0 沉2 手9,-33` ▸ **`0.16 倾-4 沉-1 扭0.3 腿7/-5 手8,-43`** ▸ `0.22 倾-3 沉0 手10,-41` ▸ `0.30 倾1 沉2 扭0 手14,-26` | 杖插在身后；空手朝天伸直，麦黄的火花往手心上方聚，它从那儿展开翅膀；手慢慢放下来 |
| 石魔像 `stoneGolem`（整招霸体；260） | 0.36 · 0.60，0.50 | `0.05 握12,-18 竖-1.5 倾-1 沉0 腿7/-7 双` ▸ `0.10 握12,-12 倾2 沉3 双` ▸ `0.16 握11,-22 倾-2 沉0 双` ▸ `0.21 握12,-12 倾3 沉5 双` ▸ `0.29 握10,-29 倾-5 沉-2 腿8/-6 双` ▸ **`0.36 握13,-12 倾7 沉9 腿11/-9 双`** ▸ `0.42 握13,-12 倾6 沉8 腿11/-9 双` ▸ `0.50 握13,-13 竖-1.55 倾-4 沉1 扭-0.4 腿5/-9 手-7,-19` | 杖尾杵地三下，一下比一下重，土和翠绿的裂缝一圈比一圈大；第三下石头一块块叠起来；人往后靠，退半步看它 |
| 共鸣爆发 `chord`（重击；0–0.3 霸体；260） | 0.20 · 0.60，0.48 | `0.06 握-5,-20 竖2.8 倾4 沉5 扭-0.3 腿7/-7 手9,-20` ▸ `0.16 握-13,-23 竖2.8 倾-3 沉6 扭0.4 腿11/-10 手18,-25` ▸ **`0.20 握-11,-22 倾1 沉3 扭0.6 腿10/-9 手14,-31`** ▸ `0.27 握-8,-18 倾0 沉2 腿8/-8 手17,-20` ▸ `0.36 手10,-23` ▸ `0.46 握-7,-17 沉1 腿6/-6 手8,-17` | 杖靠在肩上；两手扯着线往两边绷到头，线在手里嗡嗡颤；手指一弹；甩甩手收回来 |
| 时停 `halt`（奇术师，254） | 0.12 · 0.36，0.24 | `0.05 握-8,-15 竖-1.55 倾-1 沉0 扭-0.3 腿3/-4 手8,-29 换` ▸ **`0.12 倾2 沉1 扭0.5 腿8/-6 手17,-33`** ▸ `0.15 倾1 手17,-31` ▸ `0.30 倾0 沉0 扭0.3 腿5/-5 手16,-31` | 杖倒到左手收在身后；右手食指竖在嘴边，打一个响指；手停在半空，账结清才放下 |
| 传送门 `portal`（奇术师，261） | 0.16 · 0.42，0.30 | `0.05 握10,-20 竖-1.2 倾-1 沉2 扭-0.4 腿4/-5 手7,-22` ▸ `0.11 握9,-22 竖-6.6 倾2 沉2 扭0.1 腿6/-6 手9,-24` ▸ **`0.16 握-7,-17 竖-4.9 倾7 沉3 扭0.8 腿12/-8 手19,-25`** ▸ `0.21 倾6 沉2 手18,-28` ▸ `0.29 握-7,-16 倾1 沉1 扭0.2 腿7/-6 手13,-31` | 杖头在身前画一圈，紫点和铜刻度跟着亮；杖收到身后，空手穿进圆里一拧；手停在半空挥一下 |
| 逆转 `turnBack`（0–0.3 无敌；261） | 0.06 走，0.30 到 · 0.40，0.30 | `0.03 握-8,-16 竖-1.55 倾-1 沉1 扭-0.3 腿4/-4 手9,-26 换` ▸ **`0.06 倾-4 沉2 扭0.4 腿7/-6 手12,-29`** ▸ `0.30 倾-4 沉2 手12,-29` ▸ `0.35 倾0 沉1 扭0 腿5/-5 手8,-22` | 沙漏抓到面前翻个个儿；0.06–0.30 画的不是这几格，是他这三秒里的动作倒着放；到了把沙漏放下 |
| 时差 `drift`（261） | 0.24 · 0.50，0.40 | `0.05 握9,-14 竖1.3 倾2 沉4 扭-0.8 腿6/-6 手-8,-20` ▸ `0.17 握9,-15 竖-4.9 倾3 沉5 扭0.6 腿8/-8 手-10,-22` ▸ **`0.24 握11,-12 竖-7.85 倾5 沉8 扭0 腿11/-9 双`** ▸ `0.31 握11,-12 倾4 沉7 双` ▸ `0.40 握11,-15 竖-7.85 倾0 沉0 腿5/-5 手-8,-24` | 杖在脚边画一整圈，十二个刻度一格格亮；两手往下一按，圈铺开；站直，手背到身后 |
| 元素轮转 `cycle`（元素师，0–0.6 无敌；262） | 不打人 · 0.64，0.50 | `0.08 握-5,-22 竖-1.65 倾3 沉4 扭-0.2 腿5/-5 手9,-20` ▸ **`0.18 握-9,-32 竖-1.75 倾-4 沉-2 扭0.2 腿3/-3 提2/2 手12,-37`** ▸ `0.34 握-9,-33 竖-1.75 倾-4 沉-3 腿3/-3 提3/2 手12,-38` ▸ `0.46 握7,-24 竖-1.57 倾1 沉0 扭0 腿4/-4 手9,-25` ▸ `0.52 倾0 沉0 手10,-24` | 两手往怀里一收，踮起脚往上一扬，三种颜色从脚底旋上来；落回来，杖归位 |
| 元素天灾 `cycleOut`（元素师的解放，整招霸体，0–0.2 无敌；262） | 0.35 落手，0.60 起一波一波 · 2.40 | `0.14 握-12,-31 竖-1.9 倾-5 沉-1 扭0.3 腿7/-6 提1/0 手14,-33` ▸ `0.27 握-13,-38 竖-1.95 倾-7 沉-3 扭0.4 腿6/-5 提3/3 手14,-41` ▸ **`0.35 握-6,-14 竖2.9 倾9 沉8 扭0 腿12/-10 提0/0 手13,-11`** ▸ `0.60 握-7,-15 竖2.85 倾7 沉7 腿12/-10 手14,-13` ▸ `1.70 握-9,-19 竖2.8 倾2 沉3 扭0.2 腿9/-8 手14,-25` ▸ `2.10 握-8,-18 竖2.9 倾1 沉2 腿8/-7 手10,-20` | 两臂大张、仰头；两手往下猛地一砸，跨成大步；弓着身子站在底下，慢慢抬起手 |
| 共鸣核心 `resonate`（召唤师，0–0.6 无敌；263） | 不打人 · 0.64，0.50 | `0.08 握-6,-15 竖-1.7 倾4 沉5 扭-0.3 腿6/-6 手9,-14 换` ▸ **`0.20 握-7,-31 竖-1.65 倾-3 沉-1 扭0.2 腿6/-6 手6,-45`** ▸ `0.36 握-7,-32 竖-1.65 倾-4 沉-1 腿6/-6 手7,-46` ▸ `0.48 握-6,-22 竖-1.6 倾1 沉2 扭0 腿5/-5 手12,-26` ▸ `0.54 倾0 沉1 手11,-22` | 杖换到后手，左手在腰边把线一攥；一把举过头顶，印记和所有的线一起亮；停一口气，线垂下来 |
| 星灵 `resonateOut`（召唤师，全程霸体；264） | 打人的是鹿，不是杖 · 5.9，5.9 | `0.12 握-6,-15 竖-1.6 倾3 沉3 扭0.2 腿7/-6 手15,-26` ▸ `0.30 握-6,-17 竖-1.6 倾4 沉4 扭0.3 腿8/-7 手16,-28` ▸ `0.44 握-4,-22 竖-0.9 倾9 沉1 扭0.5 腿12/-9 提12/0 手13,-24` ▸ `0.60 握3,-19 竖-0.12 倾9 沉3 扭0.3 腿9/3 提2/4 手14,-21` ▸ `5.60 握3,-19 竖-0.12 倾9 沉3 扭0.3 腿9/3 提2/4 手14,-21` ▸ `5.84 握6,-15 竖-1.2 倾2 沉4 扭0 腿6/-6 手9,-18` | 手搭上鹿的额头，一条腿跨过去坐下；身子压在鹿脖子后面，杖横着当长枪，骑着时不变；最后顺着侧面滑下来 |
| 时空回廊 `corridor`（奇术师，0–0.6 无敌；265） | 不打人 · 0.64，0.50 | `0.07 握11,-12 竖-1.5 倾3 沉4 扭-0.5 腿5/-5 手-9,-19` ▸ **`0.18 握9,-35 竖-1.57 倾-2 沉-2 扭0.3 腿4/-3 手-9,-24`** ▸ `0.36 握9,-36 竖-1.57 倾-2 沉-2 扭0.3 腿4/-3 手-9,-24` ▸ `0.46 握11,-12 竖-1.55 倾1 沉3 扭0 腿5/-5 手-8,-19` ▸ `0.52 握11,-16 倾0 沉0 腿3/-3 手-7,-19` | 杖尾杵一下地，肩往后让；杖笔直举过头顶，身后三根跟着一根一根举起来；落回来再杵一下，站直，左手背在身后 |
| 终焉时刻 `corridorOut`（奇术师的解放，0–0.3 无敌，其余霸体；265） | 0.60 停住世界 · 0.66 | `0.10 握9,-20 竖-1.57 倾3 沉3 扭0 腿4/-5 双` ▸ `0.30 握8,-24 竖-1.57 倾0 沉-1 扭0 腿3/-3 双` ▸ `0.45 握1,-24 竖-1.6 倾-1 沉-1 扭0.2 腿4/-4 手13,-26` ▸ **`0.60 握-9,-25 竖-1.65 倾-3 沉-1 扭0.4 腿7/-6 手18,-28`** ▸ `0.65 握-9,-24 倾-2 沉0 手18,-26` | 杖立在胸前，两掌夹着它合拢；站直，停一口气；两只手慢慢往两边分开，杖跟着后手走；分到头，全停 |
| 灰烬 5 件的扫光 `sweep`（256，整招霸体） | 0.12–1.32 · 1.36，取消不掉 | `0.05 握5,-17 竖-0.9 倾3 沉4 扭-0.6 腿7/-8 双` ▸ **`0.12 握5,-29 竖-1.57 倾0 沉1 扭0 腿8/-8 双`** ▸ `1.32 握5,-29 竖-1.57 倾0 沉1 扭0 腿8/-8 双` ▸ `1.36 握5,-25 竖-1.8 倾-2 沉3 扭-0.5 腿9/-9 双` | 双手把杖笔直举起，水晶在头顶当灯，光从那里绕一圈；人不跟着转 |
| 灰烬 5 件的收尾 `finish`（256，霸体） | 0.15 · 0.30 | `0.09 平-2.6 高22 伸9 倾-4 沉3 扭-1 腿7/-9 双` ▸ **`0.15 平0 高14 伸14 倾8 沉7 扭0.2 腿15/-11 双`** ▸ `0.20 平2.4 高12 伸12 倾6 沉8 扭1 腿14/-11 双` | 双手抡杖往身前一带，卷过来的敌人和灰都跟着；灰往外溅一圈 |

没有招的姿势：起跳撑地 `握13,-10 竖-1.5 倾6 沉4 腿7/-7 提0/2 手-9,-22`；落地 `握13,-13 竖-1.7 倾3 沉6 腿8/-8 手-9,-20`；待机一 `握11,-15 竖-1.50 倾0 沉0 腿4/-4 手5,-17`；待机二 `握11,-14 竖-1.48 沉1 扭-0.3 腿4/-4 手5,-17`；待机三 `握11,-14 竖-1.46 沉1 扭-0.4 腿4/-4 手4,-17`；待机四 `握11,-14 竖-1.48 沉1 扭-0.3 腿4/-4 手5,-17`；走 `握11,-14 竖-1.40 倾2 手-6,-18`；跑 `握-8,-17 竖2.95 倾7 沉2 扭-0.6`；急停 `握13,-13 竖-1.95 倾-4 沉4 腿10/-6 手-9,-24`；起跳 `握11,-21 竖-1.2 倾3 腿5/-7 提10/2 手-9,-31`；跳到顶 `握9,-22 竖-0.8 沉-1 腿3/0 提9/9 手-10,-28`；往下落 `握10,-25 竖-1.8 倾2 腿6/-5 提3/5 手-12,-33`；受击一 `握-7,-25 竖2.95 倾-7 沉1 扭-1 腿6/-5 手12,-29`；受击二 `握-7,-19 竖2.6 倾-4 沉4 扭-0.5 腿7/-7 手5,-20`；受击三 `握11,-15 竖-1.2 倾1 沉2 腿5/-5 手5,-18`；被打飞（升） `竖2.2 伸11 倾-3 腿10/6 提9/6 手13,-30`；被打飞（顶） `竖2.0 伸11 腿7/2 提7/3 手12,-27`；被打飞（落） `竖2.4 伸12 倾-2 腿8/3 提10/6 手12,-31`；倒地 `握-9,-21 竖1.82 腿3/-2 手6,-16`；起身一 `握13,-14 竖-1.5 倾6 沉9 腿9/-6 双`；起身二 `握12,-15 竖-1.5 倾3 沉4 腿7/-7 双`；格挡架起 `握6,-13 竖-0.1 倾2 沉2 腿5/-5 手13,-18`；格挡架住 `握8,-13 竖-0.85 倾-1 沉3 扭-0.3 腿8/-7 手16,-24`；格挡挨了一下 `握5,-14 竖-1.0 倾-5 沉4 腿9/-9 手14,-26`；完美格挡 `竖-1.9 伸13 倾3 沉1 扭1 腿9/-6 手-9,-24`。

召唤师没有招的姿势（253，别的照没转职的）：待机一 `握11,-13 竖-1.50 倾3 沉4 腿7/-6 手6,-18`；待机二 `握11,-12 竖-1.48 倾3 沉5 扭-0.3 腿7/-6 手7,-17`；待机三 `握11,-12 竖-1.46 倾3 沉5 扭-0.4 腿7/-6 手5,-16`；待机四 `握11,-12 竖-1.48 倾3 沉5 扭-0.3 腿7/-6 手4,-18`；跑 `握7,-13 竖-0.35 倾11 沉5 扭0.5 手-14,-17`。半蹲着，手指绕绳；跑得最低，左手拖在身后，线从那里往后拖。

奇术师没有招的姿势（254，别的照没转职的）：待机一、二 `握11,-17 竖-1.55 腿3/-3 手-7,-19`；待机三、四 `握11,-16 竖-1.55 腿3/-3 手-7,-18`；跑 `握-8,-19 竖2.95 倾4 沉1 扭-0.6`；账开着时待机 `握-8,-15 竖-1.55 扭0.3 腿5/-5 手16,-31 换`。站得笔直，左手背在身后；跑起来也几乎不前倾。

- 待机时杖立在身前，不靠在肩上：靠着肩，水晶会被头和兜帽挡住，看不见亮了几格。走路杖当拐棍，跟着前脚抬起、点地。
- 拖影的颜色：普攻、杖扫白金，火球灯火橙，冰锥幽蓝白，空间切割淡紫；转一整圈的那种（火球搅火）身后也画。飞弹从杖头那里亮起来，逻辑上的起点不变。
- 水晶亮满时，人边上的光从环境色换成暗金。擦过一招：杖头甩出一圈星屑、中间一颗星（团成一团时从身外一圈甩开，中间空着，不盖住他，272），0.36 秒。起跳那 0.08 秒杖尾先撑在地上（272）。首领被打成纯白的那几帧，弱点画暗金加墨边（272）。
- 大飞弹蓄的时候，杖头攒一团由小到大的光，四周的光点往里收，抡下去的那一下跟着杖头走。受击时杖被打到身后横着，不往前指；格挡时杖斜横在身前，两只手拉开。
- 引星落地：先一个金边的白芯，再一圈贴地的环，画在被打白的敌人上面。空间切割裂开：线上下 15 像素的画面真的错开，最多 3 像素，中间露出星空。
- 按住普攻，小飞弹最多每 0.2 秒把同一个敌人打白一次，大飞弹每次都白；扫光和精灵照旧不把敌人打白。

## 匕首的动作（M10，照项目主人 2026-12-25 定的“动作有力度、有变化”）

刺客的力度不在抡，在**停和窜**：先缩成一团，一下弹直，再贴着地收回来。规矩照“剑士的动作”：每招至少三个关键姿势（预备、发力、收招）；刀尖走过的路就是拖影的形状；相邻两招路线不一样；只由画法决定，判定、时间照 `data/`。坐标、秒和记号照“动作卡：共用约定（237）”，两只手各一把，刃长 9；双刀（240）怎么写的，这里照着写。做的时候把具体数补进这张表后面，和剑士、法杖的卡一样有测试对照。

匕首和剑、杖不一样的地方，每一招至少用上一样：
- **换握**：正握变反握，手指一转，刀在手里翻半圈（拖影是一个 6 像素的小圆点）。
- **压低**：人缩到平时的六成高再弹出去；跑、突袭、绕背都贴着地。
- **两只手不一起动**：一只手捅，另一只手护着肋骨、撑地、拽人；两只手一起动的只有重的那几招。
- **看着对方转**：从敌人身边过去以后，脚还在滑，上半身已经拧回来对着他的背。
- **围巾**：人停了围巾还往前冲，盖住半张脸，再落回来。

三派各有味道：**影舞者**没有预备就到了，停在那里的时候才让人看清；**毒牙**歪着肩、弓着背，像街上打架，动作里全是假动作；**猎人**站得最稳，手慢，眼睛一直跟着猎物。

| 动作 | 预备 | 发力 | 收招 | 刀尖路线、身体 |
|---|---|---|---|---|
| 待机 | 半蹲，重心在后脚，前手刀尖朝下 | 刀在指头上转一圈接住 | — | 影舞者站直不动，影子在晃；毒牙往刀尖上吹口气；猎人拄着弓，侧耳听 |
| 走、跑 | 走：贴着边，脚跟不落地 | 跑：身子和地面差不多平，两把刀反握拖在身后 | 急停时一只手撑地，滑出半步 | 跑得比前三个职业低一头 |
| 跳、后跳、前滚翻 | 缩成一团 | 跳：两脚收拢，膝盖顶到胸口；后跳：**一个后空翻**，头朝下的那一刻两把刀张开；滚翻：从敌人胯边钻过去 | 单手撑地落下，已经转过身来 | 滚翻起来的第一个姿势就是对着对方的背 |
| 快刺（普攻一） | 肘收在腰后 | 前手直直**一点**，肩膀送出去 | 手往回弹得比出去还快 | 刺，短；像针 |
| 反撩（普攻二） | 前手收回来的同时，后手已经在下面 | 反握，从胯边**往上一挑**，划到下巴高 | 刀停在耳边，刃朝外 | 斜挑；身子跟着拧半圈 |
| 拧刀（普攻三） | 两把合在一起，人往下一沉 | 两手一起**捅进去**，停半拍，肩膀一拧，往外**一拔**；插着的刀跟着全飞出来 | 往后跳半步，两把刀甩干净 | 刺，然后横着往外扯；这一下最重，围巾整个往前盖 |
| 飞刀、双飞刀（远） | 手从腰带上一抹 | 手腕一**甩**，像弹掉水珠；第三下两只手一起，左右交叉甩出去 | 手停在空中，手指还张着 | 平甩；步子不停 |
| 突袭（冲刺） | 刀尖贴地 | 从敌人身边**擦过去**，刀横在肋骨旁边，被带着划一道 | 背对着他停住，才回头 | 平，长；人过去了，刀光才到 |
| 坠刺（空中） | 半空里膝盖收起，反握举过头 | 整个人**扎下去**；扎中就踩着他的肩膀翻过去 | 落在另一边，脸已经朝着他 | 插，再翻一个小圆 |
| 扫腿 | 手按地，一条腿收着 | 腿贴着地**转一整圈**，灰扬起来 | 顺势站起，刀已经在手里 | 回旋，最低（高 4）；不用刀 |
| 烟雾弹 | 从袖口抖出一颗小球 | 往脚下**一摔** | 烟起来以前，人已经蹲下去了 | 竖着往下；最后看见的是眼睛 |
| 甩刀 | 往后一仰 | 后空翻，头朝下时两手从胸口往外**一撒**，一扇刀往下落 | 落地单膝，手还张着 | 一个大圆加一把扇面 |
| 乱刺 | 额头几乎顶到对方身上 | 左右手轮着捅，**快到只看见一片点** | 最后一下两手一起，往外一扯 | 密的短刺；脚一小步一小步往前碾 |
| 影步 | 影子先滑出去 | 人往下一沉，**没进地里** | 从敌人背后的影子里站起来，刀已经在里面了 | 竖着沉、竖着起，中间没有路线 |
| 锁链钩 | 铁链在身侧转两圈，一圈比一圈大 | **甩出去**，胳膊伸到底 | 两手交替往回拽；拽不动，自己被拖得脚离地 | 立着的圆，再一条直线 |
| 影印 | 脚尖点一下自己的影子 | 往后退，影子**没跟上来** | 跳回去时，人从影子里长出来，另一头的人散成剪纸 | 不用刀；轻 |
| 缚链 | 链子缠在两只手上绷直 | 横着**一抡**，链头一个接一个扣上去 | 往怀里一收，所有人往中间一歪 | 平，长弧；最后手腕打个结 |
| 影分身 | 低头看脚下 | 一脚**把影子踢起来** | 人往后退进暗处，影子站在原地 | 影子像翻书页一样立起 |
| 影杀 | 刀收回鞘里 | 一**握拳**，每个敌人背后同时站起一个影子 | 松手，影子一起沉下去；他这时才把刀擦干净 | 自己一动不动，动的全是影子 |
| 蛇吻 | 弓背，手肘往后拉，像蛇抬头 | 整条胳膊**窜出去**，刃从下往上钩进去 | 手腕一抖，毒滴甩成一条线 | 刺，带一点弯；人是歪着过去的 |
| 撒沙 | 装作系鞋带，抓一把 | 起身时往上**一扬** | 笑一下，绕到旁边 | 扇面，从地到脸；空手 |
| 引爆 | 侧过脸 | **打个响指** | 不看结果，继续走 | 只动两根手指 |
| 酸液瓶 | 用牙咬掉塞子 | 从腋下**往前一抛** | 往后跳，手在鼻子前扇两下 | 低抛的弧 |
| 麻痹针 | 吹管从袖子里滑到嘴边 | 胸口一鼓，**一吹** | 吹管在指头上转回袖子里 | 一条线；人只有肩膀动 |
| 撕裂 | 两把都反握，扎进去 | 左、右、左、右地**往外扯**，每一下整个上身都甩过去 | 最后一下两手交叉往两边撕开 | 左右来回的短横弧，一下比一下大 |
| 射箭、满弓（猎人） | 弓竖着举到眼前 | 弦**一松**，弓梢往前点一下 | 手已经摸到下一支箭 | 满弓：腰往后坐，弓弯成半圆，松手时披毛一炸 |
| 弓梢的刀（猎人的近身三下） | 弓横过来握中间 | 前梢点、后梢撩、第三下整把弓**拧进去再拔** | 弓在手里转半圈竖回来 | 像使一根短棍，两头都有刀 |
| 捕兽夹、爆炸陷阱 | 单膝跪下，眼睛看着敌人不看手 | 手掌把夹子**按进地里**，掰开 | 抓一把草盖上，往后退着站起来 | 空手，低 |
| 箭雨 | 三支箭夹在指头里 | 弓朝天，**一把全放** | 手搭在额头上看它们落 | 仰身；竖着往上 |
| 标记箭 | 用嘴把红绳系在箭上 | 踏一步，**直直射出去** | 吹声口哨，招招手 | 一条平线；红绳在后面飘 |
| 营火 | 蹲下，搓两下 | 一**吹**，火窜起来 | 手在火上烤一下，又站起来 | 空手；火光先照亮下巴 |
| 蓄力射击 | 弓立在地上，脚蹬着弓梢，两手拉 | 越拉弓越弯，胳膊抖；**一放**，人被弹退一步 | 弓还在响 | 弓身由直变成半圆，再弹直 |
| 影缚 / 影葬 | 低头，影子自己抬起头 / 吹灭腰上的小灯笼 | 一把**扯断**脚下的影子 / 画面一暗，只剩一双眼睛 | 两个人背靠背站好 / 灯又亮起来，影子已经都回到脚下 | 两个人的动作左右相反 |
| 毒巢 / 瘟疫之潮 | 五只瓶子一起拔塞 / 张开两臂，像要抱谁 | 往地上**一摔** / 往后一仰，雾从背后**涌过头顶** | 雾绕着膝盖转 / 雾过去了，他手指已经捏好了一个响指 | 不用刀 |
| 围猎 / 终猎 | 两根指头放进嘴里 / 单膝，弓横过来，弓背顶着脚 | 一声**口哨** / 整个人往后躺，把弦**拉到地上** | 陷阱都竖起了耳朵 / 一松手，人翻了个跟头才停 | 弓长到比人高一倍 |

- 受击、倒地、起身照剑士的骨架（受击时一把刀脱手又接住；倒地像猫一样侧着落；起身先看背后）。
- 影子照着打用同一套姿势，左右相反，**不画描边**；拖影是深靛的，里侧一线暗金（`#d8ab4a`），比主角的窄一半。

### 动作卡：匕首（没转职，286）

记号照“动作卡：共用约定（237）”。每个姿势两只手都写：不带“左”的是右手（离镜头近的那只），`左竖`、`左平`、`左斜挑`、`左刺` 是左手那把。另加几个：**左握、左伸、左高**（左手自己的位置、伸多远、多高）、**空、左空**（这只手里没有匕首：在扔、在撑地、在拽人）、**翻**（整个人绕身子中间转了多少，负是往后）、**跃**（画面上离地多少）、**没**（沉进影子里多少，1 是全没了）、**回**（回头看身后）。手到刀尖 12（护手 3，刃 9）。打中的那一刻跟着数据走，下表的秒是现在的数。

| 动作 | 关键姿势（加粗的是打中、出手那一下） | 光、身体 |
|---|---|---|
| 快刺 `atk1` | `0.025 握-6,-19 竖0.1 倾-2 沉6 扭-1 腿3/-7 左竖2.5 左握6,-20` ▸ **`0.06 刺0 伸14 倾9 沉4 扭1 腿13/-9 左竖2.6 左握-7,-18`** ▸ `0.10 刺0 伸5 倾4 沉3 扭0.2 腿11/-8 左竖2.6 左握-6,-18` | 一条细光，像针 |
| 反撩 `atk2` | `0.03 握7,-17 竖0.6 倾5 沉8 扭0.9 腿8/-7 左斜挑1.5 左握6,-9` ▸ **`0.07 握-4,-19 竖2.5 倾6 沉3 扭-0.8 腿11/-8 左斜挑0 左握18,-24`** ▸ `0.09 握-6,-19 竖2.5 倾2 沉1 扭-1 腿10/-7 左斜挑-0.9 左握16,-34` ▸ `0.12 握-7,-19 竖2.6 倾-2 沉0 扭-1 腿9/-6 左斜挑-1.5 左握13,-38` | 左手的一道细弧，从胯边到头顶，左臂伸在身前 |
| 拧刀 `atk3` | `0.09 握-3,-17 竖0.05 倾-4 沉9 扭-0.5 腿4/-7 左竖0.1 左握-1,-13` ▸ **`0.16 刺0 伸14 倾12 沉5 扭0.1 腿15/-11 左刺0.02 左伸14 左高17`** ▸ `0.22 刺0 伸12 倾11 沉7 扭0.6 腿15/-11 左刺0.02 左伸13 左高17` ▸ `0.27 竖-0.9 伸14 倾-3 沉3 扭0.3 腿11/-8 左竖0.42 左伸14 左高19` ▸ `0.33 竖-1.2 伸14 倾-7 沉2 扭0 腿8/-4 提3/0 左竖0.65 左伸13 左高19` | 两条直光，停半拍，再一上一下扯开 |
| 飞刀一（右手） `far1` | `0.03 握-6,-14 竖2.6 空 倾-2 沉4 扭-1 腿4/-6 左竖2.5 左握7,-20` ▸ **`0.06 平-0.1 高25 伸14 空 倾5 沉2 扭0.9 腿10/-7 左竖2.6 左握-7,-18`** ▸ `0.12 平-0.6 高27 伸13 空 倾3 沉1 扭1 腿9/-7 左竖2.6 左握-7,-19` |  |
| 飞刀二（左手） `far2` | `0.03 握8,-19 竖0.6 倾-2 沉2 扭0.9 腿5/-6 左竖-2.5 左握-8,-36 左空` ▸ **`0.06 握-5,-18 竖2.5 倾6 沉4 扭-0.9 腿10/-8 左竖0.1 左伸14 左空`** ▸ `0.12 握-6,-18 竖2.5 倾5 沉4 扭-1 腿10/-7 左竖0.7 左伸13 左空` |  |
| 双飞刀 `far3` | `0.06 握-1,-23 竖-1 空 倾-6 沉5 扭-0.2 腿5/-7 左竖-2 左握7,-26 左空` ▸ **`0.10 竖-0.5 伸14 空 倾9 沉5 扭0.3 腿14/-10 左竖0.35 左伸14 左高19 左空`** ▸ `0.16 竖-0.9 伸14 空 倾6 沉4 扭0.2 腿13/-9 左竖0.8 左伸14 左高19 左空` |  |
| 突袭 `dash` | `0.03 握-7,-9 竖2.95 倾10 沉10 扭-0.6 腿11/-11 左竖3.0 左握-13,-15` ▸ **`0.10 平0 高15 伸12 倾13 沉10 扭0.5 腿15/-14 左竖2.95 左握-13,-15`** ▸ `0.17 平2.6 高14 伸13 倾11 沉9 扭-0.7 腿14/-12 左竖2.9 左握-11,-17` ▸ `0.26 平2.8 高13 伸12 倾1 沉8 扭-1 腿11/-10 左竖2.7 左握-9,-18 回` | 从身前扫到身后一条贴地的长弧，人过去了才亮 |
| 坠刺 `air` | `0.04 握5,-41 竖1.3 倾-3 沉-1 腿6/2 提13/11 左竖1.5 左握-2,-42` ▸ **`0.06 竖0.4 伸14 翻0.7 倾4 沉0 腿-1/-6 提8/11 左竖0.6 左伸14`** ▸ `0.12 竖0.3 伸14 翻0.95 倾4 沉0 腿-3/-8 提6/10 左竖0.55 左伸14` | 整个人头朝下扎，两把刀在头前面；停在这个姿势，等碰到人或地 |
| 坠刺扎中，踩着他翻过去 `over` | `0.01 握11,-15 竖0.4 翻1 倾5 沉2 腿-2/-6 提10/12 左竖0.6 左握7,-17` ▸ `0.08 握9,-13 竖0.6 翻1.9 倾3 沉3 腿3/-2 提12/11 左竖2.4 左握-5,-15` ▸ `0.17 竖-0.7 伸13 翻4.2 腿4/-3 提10/8 左竖-2.4 左伸12` ▸ `0.25 握12,-13 竖0.4 翻6.28 倾5 沉9 腿9/-9 左竖2.9 左握-9,-14` | 照“越过去多少”走，不照秒 |
| 后跳 `back` | `0.03 握10,-13 竖0.5 倾2 沉10 腿6/-6 左竖2.8 左握-8,-13` ▸ `0.09 握6,-22 竖0.2 翻-1.4 倾0 沉3 腿5/1 提12/10 左竖2.9 左握-4,-20` ▸ `0.16 竖-0.5 伸14 翻-3.14 倾0 腿4/-3 提7/5 左竖-2.6 左伸13` ▸ `0.23 握7,-22 竖0.2 翻-4.9 沉3 腿5/0 提11/9 左竖2.9 左握-5,-20` ▸ `0.30 握-9,-24 竖-2.5 翻-6.28 倾5 沉10 扭-0.4 腿9/-10 左竖1.57 左握9,-4 左空` | 绕身子中间转一圈，头朝下时两把刀张开 |
| 前滚翻 `roll` | `0.03 握8,-12 竖0.3 倾9 沉10 腿4/-11 左竖2.9 左握-6,-13` ▸ `0.15 握8,-12 竖0.3 倾9 沉10 腿4/-4 左竖2.9 左握-6,-13` ▸ `0.29 握11,-15 竖0.3 倾6 沉9 扭-1 腿9/-10 左竖2.8 左握-7,-15` | 0.04–0.26 缩成一团，两把刀的尖露出来 |
| 扫腿 `sweep` | `0.05 握9,-4 竖1.57 空 倾5 沉11 腿5/-5 左竖2.8 左握-7,-14 左空` ▸ **`0.10 握-3,-4 竖1.57 空 倾-5 沉12 腿18/3 提2/0 左竖2.8 左握-8,-18 左空`** ▸ `0.21 握-3,-4 竖1.57 空 倾-5 沉12 腿18/3 提2/0 左竖2.8 左握-8,-18 左空` ▸ `0.27 握11,-21 竖0.5 倾3 沉5 腿7/-6 左竖2.6 左握-7,-18` | 0.05–0.21 整个人跟着转一圈，一条腿收在身下 |
| 烟雾弹 `smoke` | `0.04 握9,-38 竖-1 空 倾-3 沉-1 腿4/-4 提2/0 左竖2.5 左握6,-21` ▸ **`0.08 握12,-10 竖1.4 空 倾8 沉7 腿7/-6 左竖2.7 左握-7,-17`** ▸ `0.14 握7,-8 竖1.4 空 倾6 沉12 腿8/-8 左竖2.9 左握-8,-10` |  |
| 甩刀 `knifeFan` | `0.06 握-9,-30 竖-2.6 空 倾-10 沉6 扭-0.6 腿11/-4 提4/0 左竖-2 左握-11,-24 左空` ▸ `0.12 握2,-24 竖0 空 翻-0.7 跃18 倾-3 沉1 腿8/2 提9/6 左竖0 左握-2,-22 左空` ▸ `0.20 握5,-25 竖0 空 翻-2.1 跃36 倾0 沉0 腿4/1 提12/10 左竖0 左握3,-22 左空` ▸ **`0.28 竖-2.1 伸14 空 翻-3.5 跃40 倾0 沉0 腿3/-3 提8/6 左竖-2.6 左伸14 左空`** ▸ `0.36 竖-2 伸13 空 翻-5.1 跃24 沉1 腿5/0 提10/8 左竖-2.7 左伸13 左空` ▸ `0.43 竖-0.2 伸13 空 翻-6.28 跃0 倾6 沉9 腿6/-6 跪 左竖-2.7 左伸13 左空` | 刀一把接一把落，近的先到 |
| 影步 `slipBehind` | `0.02 握7,-20 竖1.4 倾1 沉3 腿3/-3 左竖1.8 左握-6,-20` ▸ `0.08 握5,-22 竖1.5 沉5 没1 腿2/-2 左竖1.6 左握-5,-22` ▸ `0.11 握-5,-21 竖0.1 倾-1 沉4 没0.5 扭-1 腿4/-4 左竖2.4 左握6,-22` ▸ **`0.14 刺0 伸14 倾9 沉4 没0 扭1 腿12/-8 左竖2.6 左握-7,-19`** ▸ `0.20 刺0 伸9 倾6 沉4 扭0.6 腿11/-8 左竖2.6 左握-7,-19` | 地面以下的不画 |
| 锁链钩 `hookChain` | `0.03 握9,-29 竖-0.8 空 倾-2 沉3 扭-0.6 腿5/-6 左竖2.6 左握-6,-19` ▸ `0.06 握6,-23 竖0.8 空 倾-3 沉4 扭-0.8 腿5/-7 左竖2.6 左握-6,-19` ▸ `0.09 握11,-28 竖-0.8 空 倾-4 沉4 扭-1 腿5/-7 左竖2.6 左握-6,-19` ▸ **`0.12 握17,-25 竖0 空 倾9 沉3 扭1 腿13/-9 左竖2.8 左握-9,-20`** ▸ `0.36 握16,-24 竖0 空 倾7 沉3 扭0.8 腿12/-9 左竖2.8 左握-9,-20` |  |
| 锁链钩：拽过来 `hookHaul` | `0.001 握17,-25 竖0 空 倾9 沉3 扭1 腿13/-9 左竖2 左握-4,-21 左空` ▸ `0.035 握1,-20 竖0 空 倾-9 沉6 扭-0.9 腿12/-6 左竖0 左握18,-27 左空` ▸ `0.07 握18,-26 竖0 空 倾-2 沉5 扭0.9 腿12/-6 左竖0 左握0,-20 左空` ▸ `0.105 握1,-19 竖0 空 倾-11 沉7 扭-0.9 腿12/-7 左竖0 左握18,-26 左空` ▸ `0.14 握17,-25 竖0 空 倾-4 沉6 扭0.7 腿12/-7 左竖0 左握0,-19 左空` ▸ `0.18 握6,-20 竖0 空 倾-3 沉5 扭0 腿10/-7 左竖0 左握8,-21 左空` | 秒从接住小怪那一刻算，0.14 是拽到面前；多远都一样，两手交替 |
| 锁链钩：把自己拽过去 `hookSelf` | `0.001 握17,-25 竖0 空 倾9 沉3 扭1 腿13/-9 左竖2 左握-4,-21 左空` ▸ `0.025 握17,-24 竖0 空 倾14 沉2 扭0.3 腿-6/-12 提8/11 左竖0 左握15,-22 左空` ▸ `0.12 握16,-24 竖0 空 倾14 沉2 扭0.3 腿-8/-14 提7/11 左竖0 左握14,-22 左空` ▸ `0.15 握12,-22 竖0 空 倾2 沉7 腿12/-7 提0/0 左竖2.6 左握-6,-18 左空` | 秒从接住那一刻算，0.14 是到了；路上脚一直离地 |
| 蛇吻 `fang` | `0.045 握-13,-29 竖-1.9 倾-4 沉9 扭-1 腿10/-10 左竖2.7 左握7,-15` ▸ `0.09 握-14,-31 竖-1.6 倾-6 沉10 扭-1 腿10/-11 左竖2.7 左握7,-14` ▸ **`0.12 斜挑0.1 高17 伸14 倾14 沉6 扭1 腿16/-12 左竖2.8 左握-9,-16`** ▸ `0.17 斜挑-0.6 高18 伸14 倾12 沉4 扭1 腿15/-11 左竖2.8 左握-9,-17` ▸ `0.22 握17,-31 竖-1.2 倾4 沉2 扭0.6 腿11/-8 左竖2.7 左握-7,-18` ▸ `0.27 握16,-19 竖1.1 倾2 沉3 扭0.4 腿10/-8 左竖2.7 左握-7,-18` | 手腕一抖，毒滴甩成一条线（绿光另画） |
| 撒沙 `sand` | `0.04 握9,-4 竖1.4 空 倾9 沉12 扭0.3 腿8/-8 左竖2.7 左握-6,-12 左空` ▸ **`0.08 竖-0.5 伸14 空 倾5 沉2 扭0.9 腿11/-7 左竖2.7 左握-9,-20 左空`** ▸ `0.13 竖-1.1 伸13 空 倾1 沉0 扭1 腿9/-7 左竖2.7 左握-9,-21 左空` ▸ `0.20 握11,-30 竖-1 空 倾-4 沉2 扭0.3 腿5/-8 左竖2.7 左握-6,-18 左空` |  |
| 捕兽夹 `beartrap` | `0.06 握12,-12 竖1.5 空 倾7 沉9 腿6/-6 跪 左竖1.5 左握8,-12 左空` ▸ **`0.14 握17,-4 竖1.5 空 倾12 沉10 腿6/-6 跪 左竖1.5 左握12,-4 左空`** ▸ `0.18 握21,-7 竖1.5 空 倾11 沉9 腿6/-6 跪 左竖1.5 左握9,-7 左空` ▸ `0.22 握17,-15 竖1.5 空 倾6 沉8 腿6/-6 跪 左竖1.5 左握-5,-10 左空` ▸ `0.27 握15,-13 竖1.5 空 倾-3 沉6 腿11/-5 跪0 左竖2.6 左握-7,-16 左空` | 最后一把草落在夹子上 |
| 箭雨 `arrowRain` | `0.06 握4,-25 竖-1.1 空 倾-3 沉4 扭-0.5 腿7/-7 左竖-1.1 左握8,-32 左空` ▸ `0.12 握-3,-26 竖-1.1 空 倾-8 沉4 扭-1 腿10/-7 左竖-1.1 左握8,-36 左空` ▸ **`0.14 握-6,-23 竖-1.1 空 倾-9 沉2 扭-0.8 腿10/-7 左竖-1.1 左握8,-37 左空`** ▸ `0.27 握-6,-22 竖-1.1 空 倾-8 沉2 扭-0.6 腿10/-7 左竖-1.1 左握8,-36 左空` ▸ `0.36 握9,-34 竖-1.1 空 倾-3 沉1 扭0.3 腿6/-6 左竖2.6 左握-6,-19 左空` | 弓和箭另画 |
| 甩刀收回来 `call`（291，巡夜者 5 件） | `0.04 竖-0.3 伸14 空 倾7 沉4 扭0.6 腿12/-8 左竖0.3 左伸14 左高22 左空` ▸ **`0.08 竖-0.2 伸14 空 倾9 沉5 扭0.7 腿13/-9 左竖0.2 左伸14 左高22 左空`** ▸ `0.14 握-4,-27 竖-1.8 空 倾-8 沉5 扭-0.6 腿14/-7 左竖-1.8 左握-7,-24 左空` ▸ `0.27 握-2,-26 竖-1.6 空 倾-7 沉4 扭-0.4 腿13/-7 左竖-1.6 左握-5,-23 左空` ▸ `0.32 握10,-20 竖0.5 倾2 沉4 扭0 腿8/-7 左竖2.6 左握-8,-18` | 两只手朝着地上的刀张开，再往怀里一收，刀跟着飞回来 |
| 乱刺的收尾 `finish`（291，灰烬 5 件，霸体） | `0.04 竖-0.7 伸14 倾8 沉4 扭0.5 腿13/-9 左竖0.7 左伸14` ▸ `0.08 竖-0.4 伸14 倾10 沉5 扭0.6 腿14/-10 左竖0.5 左伸14` ▸ `0.115 握-5,-19 竖0.2 倾-8 沉9 扭-0.5 腿13/-8 左竖0.2 左握-3,-15` ▸ **`0.15 刺0 伸14 倾13 沉6 扭0.2 腿16/-11 左刺0.02 左伸14 左高17`** ▸ `0.21 竖-1.1 伸14 倾-4 沉3 扭0.3 腿12/-8 左竖0.6 左伸14 左高19` | 两把刀往两边一勾，往怀里一拽，再一起捅进去、扯出来；灰往外溅一圈 |
| 乱刺 `jabs` | 每一下照真打中的那一刻，左右手轮着：刺，高 24、21、27、17 四种，另一只手护在腰前，脚一小步一小步往前；最后一下 `0.89 握-4,-19 竖0.1 倾1 沉9 扭0 腿6/-8 左竖0.15 左握-2,-15` ▸ **`0.94 刺0 伸14 倾11 沉5 腿14/-10 左刺0.02 左伸14 左高17`** ▸ `1.02 竖-2.7 伸13 倾-3 沉2 腿10/-7 左竖2.9 左伸12` | 密的短亮点照旧（特效那张表），不另画拖影 |

没有招的姿势：落地 `握11,-14 竖0.6 倾5 沉10 腿9/-9 左竖1.57 左握8,-4 左空`；待机一 `握12,-21 竖0.60 倾2 沉3 腿6/-6 左竖1.80 左握-9,-18`；待机二 `握12,-20 竖0.66 倾2 沉4 扭-0.2 腿6/-6 左竖1.84 左握-9,-17`；待机三 `握11,-20 竖0.70 倾2 沉4 扭-0.3 腿6/-6 左竖1.88 左握-8,-17`；待机四 `握12,-20 竖0.66 倾2 沉4 扭-0.2 腿6/-6 左竖1.84 左握-9,-17`；走 `握10,-20 竖0.8 倾4 沉5 左竖1.9 左握-9,-17`；跑 `握-5,-10 竖2.8 倾12 沉7 扭-0.5 左竖3.05 左握-11,-15`；急停 `握-9,-24 竖-2.5 倾4 沉10 扭-0.4 腿12/-9 左竖1.57 左握10,-4 左空`；起跳 `握9,-24 竖0.7 倾4 沉0 腿5/0 提12/9 左竖2.5 左握-8,-25`；跳到顶 `握9,-26 竖0.3 倾3 沉0 腿5/1 提13/12 左竖2.8 左握-9,-28`；往下落 `竖-0.6 伸12 倾2 腿6/-5 提3/6 左竖-2.5 左伸12`；受击一 `握-9,-20 竖2.3 倾-9 沉2 扭-0.8 腿8/-5 左竖-2.4 左握-13,-29 左空`；受击二 `握-8,-17 竖2.2 倾-5 沉6 扭-0.5 腿8/-7 左竖-0.4 左握11,-24 左空`；受击三 `握10,-19 竖0.5 倾2 沉5 腿7/-7 左竖2.5 左握-6,-18`；被打飞（升） `竖2.2 伸12 倾-3 腿10/6 提9/6 左竖-0.4 左伸12`；被打飞（顶） `竖2.0 伸11 腿7/2 提7/3 左竖0.4 左伸11`；被打飞（落） `竖2.4 伸12 倾-2 腿8/3 提10/6 左竖-0.8 左伸12`；倒地 `握9,-18 竖1.6 倾2 沉2 腿8/3 提6/3 左竖-1.5 左握0,-21`；起身一 `握-8,-21 竖-2.4 倾5 沉11 腿9/-8 左竖1.57 左握9,-4 左空 回`；起身二 `握11,-15 竖0.5 倾4 沉7 扭-0.6 腿8/-8 左竖2.7 左握-8,-15 回`；格挡架起 `握8,-16 竖-0.6 倾2 沉4 腿6/-6 左竖-2.4 左握13,-15`；格挡架住 `握9,-20 竖-0.85 倾-1 沉4 腿8/-8 左竖-2.25 左握16,-19`；格挡挨了一下 `握6,-21 竖-1.0 倾-5 沉6 腿10/-10 左竖-2.1 左握12,-20`；完美格挡 `竖-1.2 伸14 倾4 沉2 扭1 腿11/-7 左竖-2.4 左伸13`。

- 待机每 3.4 秒，前手的刀在指头上转一圈（0.36 秒）。受击时左手那把脱手，翻两圈又接住。跑的时候步子比别的职业大三成，两把刀拖在身后。
- 拖影比剑细：刺 3 像素（拧刀 5）；弧只有 2 像素的亮边，从刀尖那里往外淡淡铺开，手边空着，不画进地里（所以不照共用约定的“盖住五成”，只查到得了前沿）。乱刺、飞刀、甩刀、蛇吻、锁链钩、空手的几招不画拖影，光照“刺客的技能特效”。
- 皮甲亮面 `#6a6a7c`、中间 `#45455a`、暗面 `#2a2b3e`；裤子用它的中间和暗面，再加深靛。刃的灰和搭扣是同一套，全身不超过 24 种颜色。飞刀只露刀柄在腰带上沿，鞘在下面，扔一把少一个柄。
- 对话头像、HUD 头像：同一张脸，围巾拉到鼻梁，炭灰的领子；选职业的卡、选择角色、装备面板的小像、影子孩子用的就是游戏里这个身子。

### 动作卡：影舞者（287）

别的动作照“匕首（没转职，286）”；待机站直不动，动的是影子。

| 动作 | 关键姿势（加粗的是留下、落地那一下） | 光、身体 |
|---|---|---|
| 影印：留下 `imprint` | `0.04 握-7,-19 竖2.4 倾1 沉3 扭-0.3 腿14/-5 左竖2.7 左握7,-20` ▸ **`0.08 握-9,-20 竖2.5 倾-7 沉5 扭-0.6 腿11/-10 左竖2.7 左握9,-24`** ▸ `0.14 握9,-20 竖0.9 倾-4 沉2 扭0 腿6/-9 左竖2.4 左握-7,-19` | 脚尖点一下，人往后一让，影子留在原地 |
| 影印：跳回去 `imprintJump` | `0.03 握6,-20 竖1.5 倾2 沉7 腿4/-4 左竖1.6 左握-5,-20` ▸ `0.07 握4,-21 竖1.5 沉6 没1 腿2/-2 左竖1.6 左握-4,-21` ▸ **`0.08 握4,-21 竖1.5 沉6 没0.9 腿2/-2 左竖1.6 左握-4,-21`** ▸ `0.12 握8,-22 竖0.6 倾5 沉8 没0.25 扭0.3 腿8/-8 左竖2.6 左握-8,-16` ▸ `0.17 握12,-19 竖0.4 倾5 沉7 没0 扭0.3 腿11/-9 左竖2.8 左握-9,-15` | 没下去，从那一头的影子里低着身子长出来 |
| 缚链 `linkChain` | `0.05 握-5,-25 竖-1.2 空 倾-3 沉4 扭-0.7 腿6/-7 左竖1.2 左握9,-24 左空` ▸ `0.11 握-13,-23 竖2.6 空 倾-7 沉6 扭-1 腿10/-9 左竖2.6 左握-4,-20 左空` ▸ **`0.16 平0 高23 伸14 空 倾9 沉4 扭0.7 腿14/-10 左竖2.7 左握-9,-19 左空`** ▸ `0.24 平-1.1 高24 伸13 空 倾5 沉4 扭1 腿13/-9 左竖2.7 左握-9,-20 左空` ▸ `0.32 握1,-20 竖0 空 倾-11 沉8 扭-0.6 腿14/-6 左竖0 左握6,-21 左空` ▸ `0.44 握5,-21 竖0 空 倾-4 沉5 扭-0.2 腿10/-7 左竖0 左握8,-20 左空` | 链子绷直，横着一抡，再往怀里一收，拴上的往中间一歪 |
| 影分身 `decoy` | `0.07 握9,-15 竖1.3 倾6 沉6 扭0.2 腿3/-8 左竖2.7 左握-6,-15` ▸ **`0.16 握-9,-22 竖2.5 倾-7 沉2 扭-0.4 腿17/-4 提12/0 左竖2.7 左握9,-27`** ▸ `0.24 握-8,-20 竖2.4 倾-5 沉4 扭-0.5 腿8/-10 左竖2.6 左握8,-23` ▸ `0.36 握10,-19 竖0.9 倾-3 沉3 扭0 腿5/-8 左竖2.5 左握-7,-18` | 低头看脚下，一脚把影子踢起来，人退开半步 |
| 影杀 `shadowKill` | `0.08 握-6,-15 竖2.8 空 倾1 沉2 扭-0.2 腿4/-5 左竖2.8 左握-8,-15 左空` ▸ `0.17 握12,-27 竖-0.4 空 倾0 沉1 扭0.2 腿5/-5 左竖2.8 左握-8,-15 左空` ▸ **`0.24 握14,-30 竖-0.4 空 倾-2 沉1 扭0.3 腿5/-5 左竖2.8 左握-8,-15 左空`** ▸ `0.44 握14,-30 竖-0.4 空 倾-2 沉1 扭0.3 腿5/-5 左竖2.8 左握-8,-15 左空` ▸ `0.54 握14,-22 竖0.2 空 倾0 沉1 扭0.2 腿5/-5 左竖2.8 左握-8,-15 左空` ▸ `0.66 握12,-22 竖0.2 倾1 沉1 扭0.1 腿5/-5 左竖2.6 左握7,-21 左空` | 收刀，握拳，人不动；松手以后才拿出刀来擦 |
| 影缚 `twinShade`（297） | `0.12 握9,-17 竖1.6 倾5 沉5 扭0.2 腿4/-6 左竖2.7 左握-7,-16` ▸ `0.24 握11,-4 竖1.5 空 倾13 沉11 扭0.4 腿8/-8 左竖2.7 左握-8,-13` ▸ **`0.32 握-10,-33 竖-2.4 空 倾-8 沉2 扭-0.7 腿12/-9 左竖2.7 左握-9,-17`** ▸ `0.40 握-11,-34 竖-2.5 空 倾-8 沉3 扭-0.8 腿12/-9 左竖2.7 左握-9,-17` ▸ `0.52 握12,-20 竖0.4 倾-1 沉4 扭0.2 腿10/-8 左竖2.6 左握-9,-17` | 低头看脚下，一把把影子从地上撕起来，站住时和它背靠背 |
| 影葬 `twinShadeOut`（297） | `0.10 握6,-14 竖1.5 空 倾3 沉3 扭-0.2 腿5/-6 左竖2.8 左握-8,-15 左空` ▸ `0.20 握9,-29 竖1.4 空 倾-2 沉2 扭0 腿5/-6 左竖2.8 左握-8,-15 左空` ▸ `0.26 握10,-28 竖1.4 空 倾6 沉3 扭0.2 腿6/-6 左竖2.8 左握-8,-15 左空` ▸ **`0.40 握13,-29 竖-0.4 空 倾-1 沉1 扭0.3 腿5/-5 左竖2.8 左握-8,-15 左空`** ▸ `1.85 握13,-29 竖-0.4 空 倾-1 沉1 扭0.3 腿5/-5 左竖2.8 左握-8,-15 左空` ▸ `2.00 握6,-14 竖1.2 空 倾2 沉2 扭0 腿5/-5 左竖2.8 左握-8,-15 左空` ▸ `2.14 握10,-19 竖1.2 倾0 沉1 扭0.2 腿4/-4 左竖2.2 左握-8,-18` | 把腰上的灯举到嘴边吹灭；之后一动不动；最后手放回灯上，灯又亮 |

待机四帧：`握10,-19 竖1.25 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-18`；`握10,-19 竖1.27 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-18`；`握10,-18 竖1.29 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-17`；第四帧同第二帧。

- 缚链：每个被拴住的胸口挂一把 4 像素的暗金小锁（294：铁灰的链子压在灰骷髅身上看不见），锁和锁之间是一节节的铁链；时间快到时闪，断的时候往下掉。
- 站起来的影子（影分身、影杀）：主角这一刻的剪影，外沿 1 像素 `#141a34`，里面一圈暗一档的星光金 `#d8ab4a`，身子 `#2c3660`，围巾红；左肩到上臂撕掉一块，胸口一个空星。影分身时间剩不到 1 秒时闪。
- 影缚（297）：影子画法照上面一条，做主角这一刻的动作（后跳、翻滚、影印不跟着做），左右相反；换边时像纸一样侧过去，0.2 秒到。脚下的带子是 `#535f96`，三成不透明，离得越远越淡，画在所有预警下面。完美格挡的回捅、影葬的每一波都用影杀那种影子（最多同屏 6 个），挨刀的胸前穿出三根细线。
- 影葬（297）：背景压暗到只剩三成亮，压在所有预警下面，敌人、弱点、预警都照原样看得清；主角自己盖上影子的颜色，只剩两点眼睛；最后一波完了，腰上的灯先亮，画面 0.25 秒里亮回来。
- 影缚的觉醒图标（297）：主角身上的增益那一排最左边，9×9，两个小人背靠背，左边深靛 `#5d6cb0`，右边鸦羽紫 `#b0679f`，各一条红围巾，中间一粒暗金；底下垫深夜蓝，右边写剩余秒数。
- HUD：影分身在的时候，影印旁边多一个小圆，里面一个站着的影子，外圈暗金是剩下的时间；不在的时候没有。
- 衣服：深靛的皮甲 `#535f96`、`#343d6c`、`#1f2646`，翻领和后腰两片短尾露出鸦羽紫的衬里；围巾前半截还是布，后半截化成深靛色的烟往上飘；右前臂三圈暗铁链（每圈只亮一个像素，不然像第三把刀），前臂下垂一小截链子和一只约 5 像素的钩（305）。前滚翻缩成一团时，身后拖一弯靛色的烟，露出紫衬里和臂上的链子。
- 对话头像、HUD 头像：没转职那张脸，领子换成深靛翻紫，脸侧一缕烟。

### 动作卡：毒牙（288）

别的动作照“匕首（没转职，286）”；待机歪着肩，刀尖举在嘴边，每 3.4 秒往上面吹口气（不转刀）。

| 动作 | 关键姿势（加粗的是打响那一下） | 光、身体 |
|---|---|---|
| 引爆 `detonate` | `0.05 握7,-19 竖-0.5 空 倾2 沉4 扭-0.6 腿6/-5 左竖2.6 左握-8,-16 回` ▸ `0.11 握12,-37 竖-1 空 倾-3 沉3 扭0.2 腿8/-6 左竖2.6 左握-8,-17 回` ▸ **`0.14 握15,-34 竖-0.8 空 倾-4 沉1 扭0.5 腿9/-6 左竖2.7 左握-9,-18 回`** ▸ `0.21 握13,-25 竖-0.2 空 倾1 沉3 扭0.1 腿10/-7 左竖2.6 左握-8,-17` ▸ `0.28 握11,-22 竖0.3 倾4 沉4 扭0.2 腿4/-9 左竖2.4 左握-8,-16` | 脸一直扭在后面，只动那只手；打完就往前走，不看结果 |
| 酸液瓶 `acid` | `0.05 握8,-33 竖-0.6 空 倾-1 沉3 扭-0.4 腿6/-6 左竖2.6 左握-7,-17` ▸ `0.09 握-10,-17 竖2.4 空 倾-5 沉6 扭-1 腿11/-7 左竖2.6 左握6,-20` ▸ **`0.12 平-0.2 高17 伸14 空 倾7 沉5 扭0.8 腿13/-9 左竖2.7 左握-8,-18`** ▸ `0.18 握16,-28 竖-0.6 空 倾-3 沉1 扭0.6 腿6/-6 提6/5 左竖2.7 左握-8,-18` ▸ `0.24 握11,-36 竖-0.4 空 倾-6 沉5 扭0.2 腿9/-9 左竖2.7 左握-8,-17` ▸ `0.28 握14,-32 竖-0.9 空 倾-6 沉5 扭0.2 腿9/-9 左竖2.7 左握-8,-17` ▸ `0.33 握10,-36 竖-0.4 空 倾-5 沉4 扭0.1 腿8/-8 左竖2.7 左握-8,-17` | 低抛的弧 |
| 麻痹针 `numbDart` | `0.05 握12,-28 竖0 空 倾-2 沉3 扭-0.2 腿8/-7 左竖2.6 左握-8,-17` ▸ `0.09 握13,-30 竖0 空 倾-6 沉3 扭-0.4 腿8/-7 左竖2.6 左握-9,-18` ▸ **`0.12 握14,-30 竖0 空 倾3 沉3 扭0.2 腿8/-7 左竖2.6 左握-8,-17`** ▸ `0.18 握14,-29 竖0 空 倾2 沉3 扭0.2 腿8/-7 左竖2.6 左握-8,-17` ▸ `0.25 握13,-23 竖-0.8 空 倾1 沉3 扭0 腿7/-7 左竖2.6 左握-8,-17` | 一条线；人只有肩膀动 |
| 撕裂 `rend`（295） | 先扎进去 `握15,-20 竖1.9 倾12 沉8 扭0.1 腿13/-9 左竖1.7 左握14,-25`；中间每一刀左右手轮着往外扯，先左后右，一下比一下甩得远（到第四下为止），两刀之间两手又回到伤口上；最后一刀前两手交叉 `握8,-18 竖0.3 倾13 沉9 扭0 腿14/-10 左竖-0.3 左握15,-24` ▸ **`竖-1.5 伸14 倾-7 沉3 扭0.5 腿14/-10 左竖2.4 左伸14`** ▸ `竖-1.9 伸13 倾-6 沉3 扭0.4 腿13/-9 左竖2.7 左伸13`。刀数照伤口该挨几刀（4 加种数） | 左右来回的短横弧 |
| 毒巢 `nest`（298） | `0.10 握-5,-15 竖2.6 空 倾6 沉6 扭-0.4 腿6/-6 左竖2.6 左握5,-15 左空` ▸ `0.22 握7,-42 竖-0.6 空 倾-7 沉-1 扭-0.2 腿5/-7 左竖-0.8 左握-1,-42 左空` ▸ **`0.30 握13,-7 竖1.4 空 倾14 沉10 扭0.4 腿11/-9 左竖1.6 左握6,-6 左空`** ▸ `0.38 握14,-8 竖1.4 空 倾13 沉11 扭0.4 腿11/-9 左竖1.8 左握3,-7 左空` ▸ `0.54 握12,-22 竖0.2 空 倾-1 沉3 扭0.2 腿8/-6 左竖2.6 左握-8,-17 左空` | 两手往腰上一抹，五个塞子一起拔掉；瓶子举过头顶，往脚下一摔；在雾里站直 |
| 瘟疫之潮 `nestOut`（298） | `0.16 握4,-17 竖1.5 空 倾9 沉7 扭0 腿6/-6 左竖1.5 左握-2,-16 左空` ▸ `0.32 握13,-32 竖-0.8 空 倾-9 沉3 扭0 腿10/-9 左竖-2.4 左握-15,-31 左空` ▸ **`0.40 握15,-35 竖-0.9 空 倾-12 沉2 扭0 腿11/-10 左竖-2.4 左握-17,-34 左空`** ▸ `1.80 握15,-36 竖-0.9 空 倾-13 沉3 扭0 腿11/-10 左竖-2.4 左握-17,-35 左空` ▸ `2.02 握10,-26 竖-0.4 空 倾2 沉4 扭0.2 腿7/-6 左竖2.6 左握-8,-17` ▸ `2.16 握13,-33 竖-0.8 空 倾0 沉2 扭0.3 腿7/-6 左竖2.6 左握-8,-17` ▸ `2.34 握13,-33 竖-0.8 空 倾0 沉2 扭0.3 腿7/-6 左竖2.6 左握-8,-17` | 先缩一下，两臂张开往后仰，雾从背后涌过头顶；潮水过去，手指已经捏好 |
| 营火 `campfire`（296） | `0.08 握10,-14 竖1.5 空 倾6 沉10 腿8/-6 左竖1.5 左握6,-15 左空` ▸ `0.16 握7,-15 竖1.5 空 倾6 沉10 腿8/-6 左竖1.5 左握10,-14 左空` ▸ `0.24 握10,-14 竖1.5 空 倾4 沉10 腿8/-6 左竖1.5 左握6,-15 左空` ▸ **`0.3 握11,-19 竖1.5 空 倾14 沉11 腿8/-6 左竖1.5 左握8,-20 左空`** ▸ `0.38 握17,-16 竖1.5 空 倾5 沉9 腿8/-6 左竖1.5 左握-3,-12 左空` ▸ `0.48 握12,-19 竖1.5 空 倾1 沉4 腿7/-6 左竖1.5 左握-6,-15 左空` | 两手搓两下，一吹，火起来，伸一只手烤一下 |
| 蓄力射击，没有长弓的人 `fullDraw`（296） | `0.02 握14,-24 竖1.5 空 倾-9 沉8 扭-1 腿13/-10 左竖1.5 左握-5,-24 左空` ▸ **`0.04 握16,-24 竖1.5 空 倾-10 沉5 扭0.4 腿12/-12 左竖1.5 左握-13,-26 左空`** ▸ `0.12 握15,-22 竖1.5 空 倾-6 沉4 扭0.5 腿9/-12 左竖1.5 左握-11,-29 左空` ▸ `0.2 握12,-20 竖1.5 空 倾-2 沉3 扭0.2 腿7/-8 左竖1.5 左握-8,-20 左空` | 空手，弓是另画的一张木弓 |

待机四帧：`握11,-27 竖-0.55 倾4 沉4 扭0.4 腿7/-5 左竖2.3 左握-8,-15`；`握11,-26 竖-0.50 倾4 沉5 扭0.4 腿7/-5 左竖2.3 左握-8,-14`；`握10,-26 竖-0.46 倾5 沉5 扭0.3 腿7/-5 左竖2.34 左握-8,-14`；第四帧同第二帧。

- 衣服：褪色布灰的皮甲 `#8b8a80`、`#5f6058`、`#383b3a`，衣边一圈毒黄绿；红围巾外面再罩一条灰布；从肩头斜到腰的皮带上五只小瓶，绿、紫隔着放，从上到下管蛇吻、撒沙、酸液瓶、麻痹针、撕裂，哪一招在冷却，那只就空了再慢慢满。
- 匕首：刃往上弯，像蛇牙，凹的那一侧一线毒黄绿，尖上挂一滴。飞刀柄上缠绿布。
- 毒雾就是烟雾弹那团烟，换成毒黄绿的四档。毒从脚往上爬：1 层刚过脚踝，12 层到腰上，三十层以上只剩头没爬到。
- 五瓣小花从正上方顺时针：中毒、致盲、灼烧、麻痹、流血；HUD 上五只瓶子从左到右也照这个顺序。（308：花茎两边各一片叶子，不然 1 倍下只是几个色块；引爆一次炸好几个时，碎片合起来不超过四十八粒，三个以上每粒小一档。）
- 毒巢（298）：雾是毒雾那四档绿，五团绕着膝盖转，一团亮一团暗（305d：七团一样时看不出在转），后面几团在人后、前面几团在人前，淡一档；走过的地方草尖发绿。最后 1.5 秒变薄。后跳、翻滚留下的一小团，画在所有预警下面。传开的一滴 4 像素，深夜蓝描边，颜色照五瓣小花，几种一起传时弧线一高一低，不叠在一起。
- 瘟疫之潮（298）：从背后那一侧的画面边上卷到另一侧，每浪 0.4 秒，两人高，一浪比一浪矮一点；前面往里凹，浪头往前翻，浪沿一线浅绿的沫子，后面拖一条长背；分远、中、近三层，远的暗。浪里翻着小瓶、羽毛和沙。整个浪画在所有预警和人的下面，不挡预警。
- 潮水过后（298）：主角的手指边一颗四角的小光，毒黄绿、中间星光，一闪一闪，到打响为止；技能栏上引爆那一格描亮边。打响这一下，响指的涟漪大一倍多，碎花更多更远，外面一圈浪沿的浅绿扩开，震屏加重，叠一声最高的潮声。
- 毒巢的觉醒图标（298）：9×9，一只砸开口的小药瓶，瓶口冒两团绿雾；底下垫深夜蓝，右边写剩余秒数。
- 对话头像、HUD 头像：没转职那张脸，围巾外罩灰布，耳后别一只小绿瓶。

### 动作卡：猎人（289）

`握` 是握着弓中间的那只手，角度是弓上半截指的方向（竖-1.57 是立着）；`左握` 是另一只手，勾着弦或者扶着弓。手到弓梢的刀尖 18。别的动作照“匕首（没转职，286）”，右手的匕首换成这张弓；两只手都空着的时候弓背在背后，左手那把匕首没有了。

| 动作 | 关键姿势（加粗的是打中、松手那一下） | 光、身体 |
|---|---|---|
| 射箭一 `bow1` | `0.04 握14,-28 竖-1.57 倾-2 沉3 扭-0.5 腿8/-7 左竖0 左握3,-28 左空` ▸ `0.07 握15,-28 竖-1.57 倾-3 沉3 扭-0.6 腿9/-7 左竖0 左握1,-28 左空` ▸ **`0.08 握16,-28 竖-1.42 倾1 沉3 扭0.1 腿9/-7 左竖0 左握-6,-28 左空`** ▸ `0.14 握16,-27 竖-1.35 倾2 沉3 扭0.2 腿9/-7 左竖0 左握-8,-34 左空` | 从背后箭袋里摸下一支 |
| 射箭二 `bow2` | `0.04 握13,-23 竖-1.2 倾3 沉6 扭-0.6 腿10/-8 左竖0 左握2,-22 左空` ▸ `0.07 握15,-23 竖-1.15 倾3 沉6 扭-0.7 腿11/-8 左竖0 左握0,-22 左空` ▸ **`0.08 握16,-23 竖-0.95 倾5 沉6 扭0.2 腿11/-8 左竖0 左握-7,-19 左空`** ▸ `0.14 握16,-22 竖-0.9 倾5 沉5 扭0.3 腿10/-8 左竖0 左握-9,-13 左空` | 弓斜过来，手落到胯边 |
| 满弓 `bow3` | `0.08 握14,-29 竖-1.57 倾-4 沉5 扭-0.7 腿11/-8 左竖0 左握2,-29 左空` ▸ `0.20 握15,-30 竖-1.57 倾-9 沉9 扭-1 腿13/-10 左竖0 左握-6,-30 左空` ▸ **`0.22 握18,-29 竖-1.3 倾5 沉4 扭0.6 腿13/-9 左竖0 左握-13,-31 左空`** ▸ `0.32 握16,-25 竖-1.0 倾3 沉4 扭0.6 腿11/-8 左竖0 左握-11,-35 左空` | 腰往后坐，弓弯成半圆；松手时肩上的毛一炸 |
| 弓梢的刀：前梢点 `bowJab` | `0.025 握1,-20 竖0.1 倾-2 沉6 扭-0.8 腿4/-7 左竖0 左握-6,-17 左空` ▸ **`0.06 刺0 伸12 高22 倾9 沉4 扭0.8 腿13/-9 左竖0 左握4,-20 左空`** ▸ `0.10 刺0 伸7 高21 倾5 沉3 扭0.3 腿11/-8 左竖0 左握0,-19 左空` | 一条细光 |
| 弓梢的刀：撩 `bowRip` | `0.03 握3,-15 竖1.5 倾4 沉8 扭-0.5 腿8/-7 左竖0 左握-3,-20 左空` ▸ **`0.07 竖0.2 伸12 倾6 沉3 扭0.4 腿11/-8 左竖0 左握2,-19 左空`** ▸ `0.09 竖-0.8 伸12 倾3 沉1 扭0.8 腿10/-7 左竖0 左握0,-20 左空` ▸ `0.12 竖-1.4 伸11 倾-1 沉0 扭1 腿9/-6 左竖0 左握-1,-21 左空` | 一道从脚边到头顶的弧 |
| 弓梢的刀：拧进去再拔 `bowTwist` | `0.09 握-3,-18 竖0.05 倾-4 沉9 扭-0.8 腿4/-7 左竖0 左握-10,-17 左空` ▸ **`0.16 刺0 伸14 倾12 沉5 扭0.6 腿15/-11 左竖0 左握6,-20 左空`** ▸ `0.22 刺0.12 伸12 倾11 沉7 扭0.9 腿15/-11 左竖0 左握4,-18 左空` ▸ `0.27 竖-0.9 伸12 倾-3 沉3 扭0.3 腿11/-8 左竖0 左握2,-22 左空` ▸ `0.33 竖-1.45 伸12 倾-7 沉2 扭0 腿8/-4 提3/0 左竖0 左握0,-22 左空` | 一条直光，停半拍，往上扯开 |
| 标记箭 `brand` | `0.05 握11,-19 竖-1.57 倾1 沉3 扭-0.4 腿5/-6 左竖0 左握7,-32 左空` ▸ `0.11 握15,-29 竖-1.57 倾-4 沉4 扭-0.7 腿11/-8 左竖0 左握0,-29 左空` ▸ **`0.14 握18,-29 竖-1.45 倾7 沉3 扭0.6 腿16/-10 左竖0 左握-8,-29 左空`** ▸ `0.20 握12,-20 竖-1.4 倾0 沉2 扭0 腿10/-7 左竖0 左握8,-31 左空` ▸ `0.27 握11,-20 竖-1.45 倾-1 沉2 扭-0.3 腿8/-7 左竖0 左握13,-36 左空` | 用嘴系红绳；射完两指放到嘴边一声口哨，招招手 |
| 箭雨 `bowRain` | `0.06 握8,-33 竖-2.3 倾-3 沉4 扭-0.5 腿7/-7 左竖0 左握3,-25 左空` ▸ `0.12 握8,-38 竖-2.65 倾-8 沉4 扭-1 腿10/-7 左竖0 左握-1,-25 左空` ▸ **`0.14 握9,-39 竖-2.6 倾-9 沉2 扭-0.8 腿10/-7 左竖0 左握-6,-21 左空`** ▸ `0.27 握9,-37 竖-2.5 倾-8 沉2 扭-0.6 腿10/-7 左竖0 左握-7,-20 左空` ▸ `0.36 握12,-20 竖-1.6 倾-3 沉1 扭0.3 腿6/-6 左竖0 左握8,-34 左空` | 弓就是手里这把；射完手搭在额头上看 |
| 蓄力射击拉弓（296） | 刚拉 `握14,-19 竖-1.57 倾-1 沉5 扭-0.4 腿13/-8 提3/0 左竖0 左握5,-20 左空` ▸ 拉满 `握16,-20 竖-1.57 倾-12 沉9 扭-1 腿16/-10 提4/0 左竖0 左握-11,-21 左空`，中间照拉了多少走；拉过一半，勾弦的手一抖一抖 | 弓越拉越弯，拉满成半圆，前脚抵着下弓梢；箭头上的光越来越大，拉满一闪；脚下一圈细线合拢 |
| 蓄力射击松手 `bowFull`（296） | `0.02 握15,-20 竖-1.57 倾-10 沉9 扭-1 腿15/-10 左竖0 左握-7,-21 左空` ▸ **`0.04 握17,-21 竖-1.42 倾-11 沉6 扭0.4 腿14/-13 左竖0 左握-14,-24 左空`** ▸ `0.08 握16,-22 竖-1.66 倾-9 沉5 扭0.5 腿11/-14 左竖0 左握-13,-28 左空` ▸ `0.12 握16,-22 竖-1.46 倾-7 沉4 扭0.5 腿10/-13 左竖0 左握-11,-30 左空` ▸ `0.2 握13,-20 竖-1.57 倾-2 沉3 扭0.2 腿7/-8 左竖0 左握-8,-20 左空` | 人被弹退 6 像素，脚跟扬灰，弓梢来回晃 |
| 围猎 `hunt`（299） | `0.12 握12,-19 竖-1.5 倾4 沉5 扭0.1 腿6/-6 左竖0 左握6,-28 左空` ▸ `0.26 握11,-19 竖-1.5 倾-3 沉3 扭-0.3 腿7/-6 左竖0 左握7,-27 左空` ▸ **`0.30 握12,-20 竖-1.4 倾-9 沉1 扭-0.5 腿9/-7 左竖0 左握3,-29 左空`** ▸ `0.44 握12,-20 竖-1.4 倾-8 沉1 扭-0.5 腿9/-7 左竖0 左握3,-29 左空` ▸ `0.56 握13,-20 竖-1.5 倾3 沉3 扭0.3 腿9/-7 左竖0 左握16,-30 左空` | 两根指头放进嘴里，头往后一仰，一声口哨；手摊开往前一送 |
| 终猎 `huntOut`（299） | `0.18 握13,-22 竖-1.3 倾6 沉10 扭0.2 腿10/-9 左竖0 左握8,-18 左空` ▸ `0.40 握15,-29 竖-1.57 倾2 沉8 扭-0.2 腿14/-9 左竖0 左握9,-27 左空` ▸ `0.80 握16,-30 竖-1.57 倾-7 沉9 扭-0.8 腿15/-9 左竖0 左握-3,-26 左空` ▸ `1.16 握18,-30 竖-1.57 倾-22 沉14 扭-1.1 腿19/-9 提4/0 左竖0 左握-22,-17 左空` ▸ **`1.20 握19,-31 竖-1.42 倾-22 沉11 扭0.4 腿18/-11 左竖0 左握-24,-24 左空`** ▸ `1.30 握15,-28 竖-1.7 倾-13 沉6 扭0.5 腿13/-13 左竖0 左握-14,-30 左空` ▸ `1.66 握13,-15 竖-1.2 倾9 沉12 扭0.2 腿13/-12 左竖0 左握9,-7 左空` ▸ `1.90 握12,-18 竖-1.4 倾5 沉8 扭0.1 腿9/-8 左竖0 左握4,-14 左空` ▸ `2.14 握12,-20 竖-1.57 倾1 沉2 扭0.1 腿5/-6 左竖0 左握-7,-18 左空` | 蹲下来，弓撑在身前，越拉人越往后躺；松手以后离地 16 像素、往后退 14 像素翻一整个跟头（松手后 0.1 秒起，0.36 秒），单膝落地扬一圈灰，1.88 秒走回原位；1.9 秒起能翻滚、放技能（305c） |

待机四帧：`握12,-20 竖-1.57 倾1 沉2 扭0.1 腿5/-6 左竖0 左握-7,-18 左空`；`握12,-20 竖-1.56 倾1 沉3 扭0.1 腿5/-6 左竖0 左握-7,-17 左空`；`握12,-20 竖-1.55 倾2 沉3 扭0 腿5/-6 左竖0 左握-7,-17 左空`；第四帧同第二帧。走 `握9,-18 竖-0.9 倾3 沉3 左竖0 左握-8,-17 左空`；跑 `握-3,-15 竖-0.25 倾11 沉6 扭-0.4 左竖0 左握-11,-17 左空`；格挡 `握10,-18 竖-0.9 倾2 沉4 腿6/-6 左竖0 左握7,-13 左空`，架住 `握13,-21 竖-1.25 倾-1 沉4 腿8/-8 左竖0 左握11,-14 左空`，挨一下 `握9,-21 竖-1.35 倾-5 沉6 腿10/-10 左竖0 左握7,-14 左空`，完美格挡 `竖-0.7 伸14 倾4 沉2 扭1 腿11/-7 左竖0 左握6,-20 左空`。

- 夹子从手底下推出去，一边滑一边张开；标记箭搭在弦上时箭头后面系着一截红绳。
- 弦跟着两只手的距离拉开，弓越拉越弯；松手那一刻弹直。
- 衣服：猎绿的短斗篷 `#86a35c`、`#4a6b3a`、`#2c4228`，肩上一圈灰白的毛；木褐的裤子和靴子；箭袋斜背，两支箭一根尾羽，射掉就少；腰后一只张着嘴的夹子。围巾下摆塞在斗篷里，跑起来、滚起来才飘出来。
- 弓：木褐，两头各一截 4 像素的刃，黄铜的箍；立着和人一样高。
- 猎物：脖子一圈红绳，两个绳头朝背后飘，走得越快飘得越平；头顶 13×8 的鹿角，头上有异常图标或者问号时再往上让一格。首领的弱点早亮时不闪，停在暗金和星光白中间的 `#d8bd84`，外面一圈金点往弱点上收，收到头他就起手；圈跟着画出来的弱点走（赛琳娜的龙眼在长枪上）。掉血的数字从鹿角上面冒出来（305c）。
- 围猎（299）：口哨是嘴边荡开的两圈细线；地上的陷阱跟着原地跳两下，先后差一点。扑出去的在半空划一道弧，牙张开，后面拖五截苔草，地上一个小影子。猎物脖子上伸出一截绷直的红绳，30 像素以内，绳头一点金，指着下一个要扑的（这时那两个飘着的绳头收掉）；那一个趴不住，一蹦一蹦地哆嗦（305c，原来是两只红“耳朵”，1 倍下看不见）。
- 终猎（299）：弓从 0.3 秒起长到两头各 34 像素，弓身粗一倍、隔一段一道黄铜箍；箭头上的光越来越大，把脸照亮。放出去身前是一条宽 26 的金色光带，中间星光白，从他这头开始散，靠他那头一级一级收细、变淡，不是一刀切；两边的草往外倒；身后只有一条细线。陷阱按离他的远近一个接一个响，每秒 800 像素；身边没人的捕兽夹自己弹起二十来像素、空咬一口、一闪就没。
- 围猎的觉醒图标（299）：9×9，一只张开的捕兽夹里长出一对鹿角，踏板是红的；底下垫深夜蓝，右边写剩余秒数。
- HUD：箭袋是一条木槽，露出还剩几支红尾羽，插在敌人身上的那几格点一个金点；右边鹿角（没有猎物时是暗的）和地上的夹子。
- 对话头像、HUD 头像：没转职那张脸，领子换成一圈灰毛，颧骨上一道泥。

## 剑盾的动作（M11，照项目主人 2026-12-25 定的“动作有力度、有变化”）

骑士的力度在**撞和墩**：重心先沉下去，整个人跟着盾一起出去，停的时候脚在地上犁半步。规矩照“剑士的动作”：每招至少三个关键姿势（预备、发力、收招）；剑尖、盾沿走过的路就是拖影的形状；相邻两招路线不一样；只由画法决定，判定、时间照 `data/`。坐标、秒和记号照“动作卡：共用约定（237）”；左手是盾，右手是剑，两只手各一套坐标。

剑盾和大剑、匕首不一样的地方，每一招至少用上一样：
- **盾先走**：出剑以前盾先往前一送，人在盾后面；出盾以前剑先收到身后。
- **墩**：每个重招收在一声闷响上：盾沿、膝盖、脚跟，总有一样砸在地上。
- **不转圈**：剑士抡大弧，骑士走短线，直来直去；只有横扫转身。
- **扛**：挨打、举盾、冲锋，肩膀顶着盾背，脸贴在盾沿上。
- **甲**：停下来以后，甲片晚半拍“哗”地落回去（肩、膝两处各抖一下）。

三派各有味道：**圣骑士**稳，动作都是竖的，跪下去、立起来；**惩戒骑士**慢半拍再重重落下，手腕一直绷着链子；**龙骑士**最活，人和龙轮流动，一个收招正好是另一个的预备。

| 动作 | 预备 | 发力 | 收招 | 剑尖、盾沿的路线，身体 |
|---|---|---|---|---|
| 待机 | 盾靠在左腿边，剑尖点地 | 换个重心，甲片响一下 | — | 圣骑士两手扶着盾沿；惩戒骑士耸一下肩，把匣子往上颠；龙骑士伸手挠火花的下巴 |
| 走、跑 | 走：盾挂在身侧，一步一墩 | 跑：盾举到胸口，头低着，像推门 | 急停时脚跟犁地，盾往前一探 | 跑得不快，但看着停不住 |
| 跳、后跳、前滚翻 | 屈膝，盾压低 | 跳：盾往上一提把人带起来；后跳：盾留在前面，人往后撤；滚翻：抱着盾滚，盾面朝外 | 落地一声闷，盾沿先着地 | 滚翻是一只铁轮子 |
| 直劈（普攻一） | 剑举到肩上，盾往前一送 | 从肩头**直直劈下**，短，到膝盖就停 | 剑尖磕一下地 | 竖劈，短；盾没动 |
| 反削（普攻二） | 剑从右下绕到左腰后，让盾挡着 | 从盾后面**往外横削**，手背朝上 | 剑停在身侧，盾跟着打开 | 横扫，从左到右；肩跟着开 |
| 盾砸（普攻三） | 剑收到背后，盾收到胸口，人往下一坐 | 后脚一蹬，整面盾**往前拍出去**，胳膊伸直 | 停半拍，脚往前犁一步，甲片落回去 | 直线，正面撞；还礼时灯笼里的光先一步飞出去 |
| 冲锋 | 低头，盾沿顶到下巴 | 一路**顶着跑**，脚下拖两道灰，撞上谁谁贴在盾上 | 盾往外一掀，把人甩开 | 平推，长；头一直在盾后面 |
| 坠盾（空中） | 把盾翻到脚下，两脚踩上去 | 像踩着一块板子**直直坠下来** | 盾在地上弹一下，人跳下来接住 | 竖着落，最短的路 |
| 举盾 | — | 盾往前一墩，人缩到后面 | 松手时盾往旁边一放，剑已经起来了 | 完美举盾：盾往外**一磕**，把那一下弹开，灯笼亮满 |
| 盾击 | 盾沿压到膝盖下面 | 从下往上**一磕**，胳膊伸到头顶，脚跟离地 | 盾落回来时人往前跟半步 | 上挑；用的是盾沿，不是盾面 |
| 重锤 | 跳起来，双手抓住盾的两边举过头 | 腰一弯，**砸到地上**，盾沿楔进石板 | 单膝压在盾背上，再拔出来 | 竖着最长的一道；收在膝盖上 |
| 横扫 | 剑拖在身后，盾背到背上，两手握剑 | **一圈比一圈大**：第一圈到腰，第二圈到胸，第三圈往外甩 | 剑插到地上才停住 | 回旋三圈，越转越高；全身只有这一招转圈 |
| 审判之锤 | 剑插地，右手举过头顶，手心朝上 | 手里像托着重东西，**越托越沉**，胳膊发抖；松手往下一**劈手** | 手停在膝盖前 | 竖着往下，手没碰到东西；光锤在敌人头上跟着手走 |
| 复苏 | 单膝跪，盾立在身前，额头抵着盾 | 每一拍**肩膀往上提一下**，像吸一口气 | 撑着盾站起来 | 不用剑；慢，稳 |
| 破甲斩 | 剑平举，左手按在剑背上 | 两手一起**斜劈**，从左肩到右胯，剑卡在甲片里顿一下，再**拧出来** | 人往后退半步 | 斜斩，中间停一格 |
| 审讯锁链 | 盾往身后一背，两手各抓一把链子 | 往前**一撒**，三条链子扇形出去 | 两手绞在一起往回**拖**，脚往后坐 | 平着张开，再往怀里收 |
| 龙息 | 盾平端在胸前，像端着一盆火 | 人往后一仰，盾面**喷出去**，后坐力顶得脚往后滑 | 盾边冒烟，甩两下 | 直线；火从盾里来，不是手里来 |
| 龙突 | 剑收到腰侧，刃朝上，拧腰 | 人**拧着往前钻**，剑尖画着小圈 | 停在另一头，剑还在嗡嗡抖 | 直刺加螺旋；人是横着过去的 |
| 祈祷（圣骑士） | 盾**墩**在地上 | 单膝跪下，两手按盾沿，低头；每升一阶，头顶后面亮一支小烛 | 松手就站，盾一提就是举盾 | 竖着；整个人只有呼吸在动 |
| 圣光护盾 / 圣域 / 光之冲锋 | 剑竖在脸前 / 盾尖朝下 / 盾顶前，俯身 | 剑往下**一压**，光从脚底罩上来 / 盾尖**楔进地里**，光往外推一圈 / 直直**冲过去**，人后面全是光 | 光合拢时肩膀一松 / 拔盾 / 转身，盾沿在地上划一道 | 竖 / 圆 / 平 |
| 化身 / 夜斩、反斩、夜劈 | 手往背后一扯，锁全崩开 / 大剑拖地 | 长夜**裹上来**，翅膀一扇扇合上 / 两手抡：**横扫到底、反手横扫、举过头竖劈** | 落地一沉 / 剑砸进地里，等一拍再拔 | 化身后动作整个变大一圈，慢半拍再到；没有盾，胸口全敞着 |
| 焚罪 / 威压 / 处刑 | 剑倒握 / 抬脚 / 剑举到头顶，停住 | **插进地里**，火从别人脚下窜 / **一脚踩下去**，匣盖跳开 / 停够了才**落**，一条直线到底 | 拔剑，剑上带一层灰 / 匣盖自己扣上 / 剑卡在地里，人松一只手 | 竖 / 竖 / 竖：三招都是往下，轻重、快慢不同：快、闷、慢 |
| 换形 | 手往火花那边一伸 | 火花化成火**流过来**，手一握就是新东西 | 接着就能出招，没有收招 | 五种各有接法：盾是顺手一挡，剑是一抄，翅膀是往前一扑，骑乘是翻身上去，解放是往外一抛 |
| 剑形三下 / 翼形三下 / 骑乘三下 | 钻收在腰 / 膝盖一沉 / 龙压低肩膀 | 短钻、反手钻、**两手顶着长钻** / 扇一下、扇两下、**连人带敌一起挑上天** / 左爪、尾巴往后甩、**探头一咬** | 钻头空转半圈 / 停在空中 / 龙抖一下脖子 | 刺 / 挑 / 横、横、直 |
| 龙威五种 | 见“骑士的技能特效” | | | 守护：手指画一个圈；龙盾格挡：盾墩下去，人蹲在后面；螺旋绞杀：剑举过头顶转成一个大圈；振翼：两臂往前一推；践踏：龙人立起来 |
| 三个觉醒的开启 | 单膝跪下 / 一只手按在匣子上 / 火花跳上肩头 | **站起来的时候，光跟着升** / 往地上**一拍**，链子从地里窜出来 / 往胸口**一撞**，不见了 | 盾一提 / 手腕缠上一圈链子 / 眼睛里透出橙光 | 竖 / 圆 / 直 |
| 黎明降临 / 末日审判 / 真龙降临 | 盾举过头顶，朝天 / 右手高举，慢慢握拳 / 往后倒下去 | 盾往下**一墩**，晨光柱落下来 / **往下一拽**，巨剑从画面顶上落下 / 倒在变大的龙背上，**抓住缰绳** | 跪着，抬头 / 剑插在面前，手扶着 / 从龙颈上滑下来，火花趴在头上 | 三招都由手往下带 |

### 动作卡：剑盾（没转职，320）

记号照“动作卡：共用约定（237）”，空手写 **空**，翻、跪照匕首、法杖的卡。剑长 24。左臂上的盾有自己的几个字：**盾x,y**（盾心在哪，脚底是原点）、**面**（看得见多少盾面：1 是整面，0.5 差不多是侧面，大于 1 是离镜头近）、**转**（在画面里转了多少）、**背**（背在背上，两只手都空出来）、**踩**（平着踩在脚下）。盾写过一次就一直算数，到下一次再写为止；再写“盾”就不背、不踩了。左手跟着盾走，只有盾背着、踩着时才照“手”。

| 动作 | 关键姿势（加粗的是打中那一下） | 光、身体 |
|---|---|---|
| 直劈 `atk1` | `0.05 竖4.3 伸6 倾-3 沉2 扭-0.7 腿5/-6 盾15,-23 面0.8` ▸ `0.085 竖5.75 伸12 倾3 沉3 扭0 腿9/-8 盾11,-21` ▸ **`0.11 竖6.28 伸13 倾6 沉4 扭0.3 腿11/-9 盾5,-19`** ▸ `0.16 竖7.0 伸12 倾7 沉6 扭0.4 腿11/-9 盾3,-18` | 短短一道竖光，从头顶前面到膝盖 |
| 反削 `atk2` | `0.06 平-2.1 高22 伸5 倾2 沉6 扭0.9 腿6/-7 盾10,-21 面1` ▸ **`0.12 平0 高22 伸14 倾6 沉3 扭0 腿11/-9 盾2,-21 面0.8`** ▸ `0.17 平1.9 高20 伸12 倾3 沉2 扭-1 腿9/-8 盾-5,-23 面0.6` | 贴腰一道平的细弧，从画面里扫到外；盾往身后打开 |
| 盾砸 `atk3` | `0.12 握-10,-18 竖2.9 倾-6 沉9 扭0.7 腿5/-8 盾6,-20 面1` ▸ `0.17 握-9,-19 竖2.9 倾3 沉6 扭-0.2 腿11/-11 盾14,-23 面0.9` ▸ **`0.20 握-9,-23 竖2.9 倾11 沉4 扭-1 腿16/-13 盾26,-26 面0.85`** ▸ `0.28 握-9,-22 竖2.9 倾10 沉5 扭-1 腿17/-11 盾25,-25 面0.85` ▸ `0.42 握-8,-20 竖2.7 倾3 沉5 扭-0.4 腿11/-8 盾13,-19 面0.9` | 没有剑光；白气照旧 |
| 冲锋 `dash` | `0.04 握-9,-17 竖2.9 倾10 沉7 扭-0.8 腿9/-10 盾15,-25 面0.75` ▸ **`0.28 握-10,-18 竖2.9 倾13 沉6 扭-1 腿13/-12 盾20,-25 面0.75`** ▸ `0.33 握-9,-18 竖2.8 倾4 沉5 扭-1 腿14/-9 盾23,-36 面0.8 转-0.6` ▸ `0.40 握-9,-18 竖2.7 倾-4 沉5 扭-0.8 腿14/-7 盾15,-41 面0.8 转-1.1` | 路上两条腿一直在跑；被挡住、撞墙停下来的，从那一刻起走收招 |
| 坠盾 `air` | `0.05 竖-1.3 伸10 倾0 沉5 腿5/-5 提6/6 盾0,-2 踩` ▸ **`0.12 竖-0.9 伸12 倾4 沉11 腿6/-6 提6/6 盾0,-3 踩`** ▸ `0.19 竖-0.6 伸11 倾1 沉1 腿4/-5 提7/5 盾9,-9 面0.5 转0.9` ▸ `0.27 握-8,-20 竖2.5 倾4 沉6 扭-0.3 腿8/-8 盾13,-19 面0.9 转0` | 落地以前停在第一个姿势；落地以后盾弹起来，人接住 |
| 后跳 `back` | `0.03 握-8,-16 竖2.7 倾4 沉8 扭-0.4 腿8/-5 盾14,-19 面0.9` ▸ `0.15 握-10,-22 竖2.9 倾-7 沉1 扭-0.8 腿12/5 提9/11 盾17,-26 面0.8` ▸ `0.30 握-9,-17 竖2.7 倾6 沉10 扭-0.4 腿10/-10 盾15,-9 面0.8` | 盾留在前面，盾沿先着地 |
| 前滚翻 `roll` | `0.03 握-6,-14 竖2.8 倾9 沉10 腿4/-11 盾11,-12 面1` ▸ `0.15 握-6,-14 竖2.8 倾9 沉10 腿4/-4 盾11,-12 面1` ▸ `0.29 握-8,-16 竖2.6 倾5 沉8 扭-0.4 腿9/-9 盾14,-15 面1` | 0.04–0.26 抱着盾滚一整圈，盾面朝外 |
| 盾击 `bash` | `0.06 握-9,-14 竖2.8 倾9 沉11 扭0.3 腿9/-9 盾13,-6 面0.7 转0.6` ▸ **`0.12 握-8,-20 竖2.8 倾-1 沉-3 扭-1 腿7/-5 提0/4 盾16,-41 面0.8 转-0.7`** ▸ `0.20 握-8,-19 竖2.8 倾-4 沉-3 扭-1 腿7/-5 提0/4 盾14,-44 面0.8 转-1` ▸ `0.30 握-8,-18 竖2.7 倾5 沉5 扭-0.5 腿14/-7 盾15,-22 面0.9 转0` | 盾沿从膝盖下面到头顶，脚跟离地 |
| 重锤 `maul` | `0.07 握15,-11 空 倾7 沉11 腿9/-8 手9,-11 盾13,-10 面0.9` ▸ `0.16 握12,-40 空 倾-2 沉-2 腿8/-3 提9/3 手-5,-38 盾4,-48 面1.15` ▸ `0.34 握5,-43 空 倾-9 沉-2 腿9/4 提13/10 手-8,-34 盾-5,-46 面1.15 转-0.5` ▸ `0.43 握15,-38 空 倾5 沉0 腿9/-3 提10/8 手5,-40 盾16,-42 面1 转0.4` ▸ **`0.47 握21,-9 空 倾13 沉7 腿14/-7 提6/0 手3,-16 盾17,-4 面0.5 转1.25`** ▸ `0.66 握21,-9 空 倾12 沉8 腿14/-7 提6/0 手3,-18 盾17,-4 面0.5 转1.25` ▸ `0.80 握16,-20 空 倾3 沉6 腿11/-8 提0/0 手9,-20 盾14,-21 面0.9 转0` | 跳着的时候照离地的快慢走，不照秒；落地一只脚踩住盾背、膝盖压下去，两手扶着 |
| 横扫 `swath` | `0.14 平-2.5 高14 伸9 倾4 沉9 扭0.9 腿10/-9 双 盾-5,-22 面0.5 背` ▸ **`0.24 平0 高13 伸13 倾5 沉9 扭0 腿13/-10 双`** ▸ **`0.56 平6.28 高22 伸14 倾3 沉4 扭0 腿10/-8 双`** ▸ **`0.92 平12.57 高33 伸15 倾-3 沉-1 扭0 腿12/-10 双`** ▸ `1.00 平14.2 高27 伸14 倾4 沉4 扭-0.9 腿14/-11 双` ▸ `1.12 插15 倾8 沉9 腿13/-10 双` | 人跟着剑转两整圈：剑在里侧时画背面；三道光一道比一道高，地上的灰和草跟着转 |
| 破甲斩 `sunder` | `0.06 握-4,-24 竖-0.05 倾-3 沉4 扭-0.8 腿8/-6 手12,-28 盾-5,-22 面0.5 背` ▸ `0.11 握-5,-25 竖-0.05 倾-5 沉3 扭-1 腿10/-5 提4/0 手12,-28` ▸ `0.15 斜落-2.2 伸10 倾-3 沉0 扭-0.8 腿13/-5 提5/0 双` ▸ **`0.20 斜落0.15 伸14 倾9 沉7 扭0.2 腿17/-12 双`** ▸ `0.28 斜落0.2 伸14 倾10 沉8 扭0.2 腿17/-12 双` ▸ `0.34 斜落1.3 伸13 倾5 沉6 扭-0.6 腿9/-12 双` ▸ `0.44 竖0.9 伸10 倾-3 沉4 扭-0.5 腿3/-12 双` | 斜光中间停一格 |
| 审讯锁链 `chains` | `0.10 握-10,-29 竖2.4 空 倾-7 沉3 扭-1 腿10/-5 提5/0 手-12,-24 盾-5,-22 面0.5 背` ▸ **`0.18 握19,-31 竖0 空 倾12 沉3 扭0.5 腿7/-15 提0/4 手16,-18`** ▸ `0.24 握17,-25 空 倾2 沉7 扭0.2 腿14/-6 提0/0 手16,-20` ▸ `0.34 握1,-17 空 倾-12 沉12 扭-0.8 腿19/-1 手5,-14` ▸ `0.44 握2,-17 空 倾-9 沉10 扭-0.6 腿17/-3 手6,-14` | 一手高一手低，链子从手里出来；坐在脚跟上往回拖 |
| 龙息 `dragonBreath` | `0.12 握-8,-15 竖2.8 倾7 沉11 扭-0.3 腿8/-8 盾12,-14 面1 转0.4` ▸ `0.18 握-10,-20 竖2.8 倾-5 沉7 扭-1 腿12/-9 盾17,-23 面0.8 转0` ▸ `0.36 握-10,-20 竖2.8 倾-10 沉8 扭-1 腿15/-8 提3/0 盾15,-24 面0.8` ▸ `0.54 握-10,-20 竖2.8 倾-8 沉8 扭-1 腿14/-8 盾16,-23 面0.8` ▸ `0.59 握-9,-18 竖2.7 倾2 沉5 扭-0.5 腿9/-7 盾15,-15 面0.8 转0.6` ▸ `0.63 握-9,-18 竖2.7 倾1 沉4 扭-0.5 腿8/-7 盾14,-20 面0.8 转-0.4` | 火从盾面出来，人画得往后退 6 像素（判定不动），脚跟起灰；最后甩两下盾 |
| 龙突 `dragonRush` | `0.05 刺0 高17 伸3 倾7 沉12 扭-1 腿11/-11 盾8,-16 面0.8` ▸ `0.10 刺-0.5 高24 伸13 翻0.5 倾11 沉3 扭0.8 腿-3/-12 提5/9 盾-4,-20 面0.55` ▸ `0.40 刺-0.5 高24 伸14 翻0.5 倾11 沉3 扭0.8 腿-5/-14 提5/9 盾-4,-20 面0.55` ▸ **`0.44 刺0 高21 伸15 翻0 倾10 沉8 扭0.7 腿17/-12 盾-6,-21 面0.6`** ▸ `0.56 刺0.05 高21 伸13 倾5 沉6 扭0.4 腿13/-9 盾-2,-21 面0.7` | 人横过来，一边飞一边拧：正面、背面轮着画 |
| 审判之锤，松手 `lightHammer` | `0.03 握-4,-40 竖1.57 空 倾-5 沉-1 腿8/-4 提4/0 盾4,-18 面0.8` ▸ `0.08 握20,-15 竖1.57 空 倾13 沉10 腿15/-11 盾-2,-16` ▸ `0.20 握19,-13 竖1.57 空 倾12 沉11 腿15/-11 盾-2,-16` | 手从脑后劈到膝盖前，带一小道光；剑插在身后的地上 |
| 复苏，站起来 `revive` | `0.06 握13,-22 竖1.57 空 倾6 沉7 腿9/-7 盾17,-12 面1` ▸ `0.11 握11,-23 竖1.57 空 倾3 沉4 腿8/-6 盾14,-18` ▸ `0.15 握8,-22 竖1.57 空 倾1 沉2 腿6/-5 盾12,-18` |  |
| 祈祷，站起来 `pray`（321，圣骑士） | `0.04 握15,-27 竖1.57 空 倾6 沉8 腿9/-8 盾19,-15 面1.1` ▸ `0.08 握14,-28 竖1.57 空 倾2 沉3 腿8/-6 盾16,-19 面1` ▸ `0.12 握11,-28 竖1.57 空 倾1 沉1 腿6/-5 盾13,-18` | 盾跟着人一起提起来，接着就能举盾 |

没有招的姿势：待机一 `握-6,-21 竖2.05 倾0 沉0 扭-0.5 腿5/-5 盾10,-14 面1`；待机二 `握-6,-20 竖2.05 倾0 沉1 扭-0.5 腿5/-5 盾10,-14 面1`；待机三 `握-6,-20 竖2.05 倾1 沉1 扭-0.6 腿5/-5 盾10,-13 面1`；待机四 `握-6,-20 竖2.05 倾0 沉1 扭-0.5 腿5/-5 盾10,-14 面1`；审判之锤按住（开头） `握9,-38 竖1.57 空 倾-3 沉-1 腿6/-6 盾9,-17 面0.9`；审判之锤按住（蓄满） `握12,-29 竖1.57 空 倾3 沉8 腿12/-11 盾10,-14 面0.9`；复苏跪着 `握13,-13 竖1.57 空 跪 倾11 沉14 腿8/-8 盾20,-9 面1.15`；祈祷起手，盾先提起来 `握14,-31 竖1.57 空 倾-3 沉2 腿8/-5 盾16,-25 面1`；祈祷跪着，盾墩在地上、两手按着盾沿 `握16,-25 竖1.57 空 跪 倾10 沉14 腿8/-8 盾20,-14 面1.1`；祈祷每一拍吸一口气 `握16,-26 竖1.57 空 跪 倾7 沉9 腿8/-8 盾20,-14 面1.1`；圣骑士待机（两手扶盾沿，剑垂在盾后面，四个轮着） `握9,-28 竖1.6 倾1 沉0 扭-0.2 腿5/-5 盾12,-15 面1`、`握9,-27 竖1.6 倾1 沉1 扭-0.2 腿5/-5 盾12,-15 面1`、`握9,-27 竖1.6 倾2 沉1 扭-0.2 腿5/-5 盾12,-15 面1`；复苏每一拍提肩 `握13,-16 竖1.57 空 跪 倾7 沉8 腿8/-8 盾20,-10 面1.15`；举盾：立起来 `握-7,-18 竖2.3 倾3 沉6 腿7/-7 盾15,-18 面1.1`；举盾：按住 `握-5,-16 竖2.1 倾5 沉12 扭-0.4 腿9/-10 盾12,-11 面1.25`；举盾：挨了一下 `握-8,-15 竖2.2 倾0 沉13 扭-0.2 腿12/-12 盾9,-11 面1.25`；完美举盾 `握-10,-20 竖2.9 倾8 沉4 扭-1 腿14/-10 盾23,-27 面0.9 转-0.5`；落地 `握-8,-16 竖2.6 倾5 沉10 腿9/-9 盾14,-9 面0.9`；走 `握-8,-19 竖2.6 倾1 沉1 扭-0.5 盾10,-16 面0.9`；跑 `握-10,-17 竖2.9 倾9 沉4 扭-0.7 盾15,-24 面0.8`；急停 `握-9,-19 竖2.7 倾-4 沉6 扭-0.6 腿13/-5 提2/0 盾18,-21 面0.9`；起跳 `握-9,-20 竖2.7 倾1 扭-0.6 腿5/-6 提11/1 盾13,-34 面0.9 转-0.3`；跳到顶 `握-9,-22 竖2.8 倾2 扭-0.4 腿5/0 提10/8 盾13,-25 面0.9`；往下落 `握-9,-26 竖-2.6 倾4 扭-0.3 腿6/-5 提4/6 盾12,-13 面0.9`；受击一 `握-10,-21 竖2.5 倾-10 沉2 扭-0.5 腿9/-5 盾7,-29 面1 转-0.4`；受击二 `握-9,-18 竖2.5 倾-6 沉6 扭-0.3 腿9/-8 盾10,-24 面1`；受击三 `握-8,-19 竖2.3 倾2 沉4 腿7/-7 盾11,-17 面1`；被打飞（升） `竖2.4 伸11 倾-3 腿10/6 提9/6 盾12,-28 面0.9`；被打飞（顶） `竖2.2 伸11 腿7/2 提7/3 盾11,-25 面0.8`；被打飞（落） `竖2.6 伸12 倾-2 腿8/3 提10/6 盾12,-29 面0.9 转0.3`；倒地 `握-8,-19 竖1.82 腿3/-2 盾8,-18 面0.5`；起身一 `握-6,-19 竖2.3 倾9 沉10 跪 腿9/-7 盾16,-11 面0.9`；起身二 `握-7,-20 竖2.3 倾5 沉6 腿8/-7 盾14,-14 面1`。

- 板甲亮面 `#e6ebf2`、中间 `#b4bac8`、暗面 `#7c8496`，甲下面深靛；盾比甲暗一档（铁灰 `#c9ced8`、`#8a8f9c`、`#555a6a`），外面一圈墨线，不和身体糊在一起。全身不超过 24 种颜色。
- 停下来以后 0.05 秒，肩、膝、腿甲跳起 2 像素再落回去，0.1 秒。走路每落一步身子沉 1 像素、盾沉 2 像素。
- 手上没有剑的时候：按住的两招剑插在身后地上；重锤、审讯锁链收进左胯的鞘里。
- 冲锋推着的小怪一只比一只靠外 6 像素，最多错开三只；直劈、盾砸面前 12 像素里有人就不再往前踏，免得走到他背后去。
- 对话头像、HUD 头像：同一张脸，银白的护肩，围巾绕两圈，肩后露出半面圆盾；选职业的卡、选择角色、装备面板的小像、影子孩子用的就是游戏里这个身子。

### 动作卡：夜罚者（323）

记号照上面一张卡。整个人画大 1.18 倍，剑长 37（平头）。两只手都在剑上（**双**）；0.28 秒以前他还是惩戒骑士，盾背在背上。

| 动作 | 关键姿势（加粗的是打中那一下） |
|---|---|
| 夜斩 `atk1` | `0.08 平2.7 高15 伸9 倾-3 沉6 扭-1 腿7/-8 双` ▸ **`0.14 平0 高20 伸15 倾8 沉4 扭0 腿16/-11 双`** ▸ `0.21 平-2.7 高24 伸13 倾6 沉3 扭1 腿15/-10 双` |
| 反斩 `atk2` | `0.07 斜落-2.5 伸11 倾-7 沉-2 扭1 腿8/-7 提4/0 双` ▸ **`0.14 斜落0.1 伸15 倾9 沉6 扭0 腿17/-11 提0/0 双`** ▸ `0.22 斜落1.7 伸13 倾7 沉8 扭-1 腿16/-9 双`（从肩后斜着甩下来，和夜斩的平扫分开） |
| 夜劈 `atk3` | `0.13 竖3.7 伸9 倾-8 沉-3 扭-0.5 腿9/-5 提7/0 双` ▸ `0.23 竖3.9 伸10 倾-10 沉-4 扭-0.5 腿10/-5 提8/2 双` ▸ **`0.30 竖6.45 伸15 倾12 沉7 扭0 腿18/-12 提0/0 双`** ▸ `0.42 竖6.6 伸14 倾13 沉9 扭0.3 腿18/-12 双` ▸ `0.50 竖6.3 伸12 倾7 沉6 腿13/-10 双` |
| 掠过 `dash` | `0.04 平2.4 高13 伸10 倾13 沉8 扭-1 腿12/-14 提0/5 双` ▸ **`0.12 平0 高16 伸15 倾15 沉8 扭0 腿17/-15 提3/7 双`** ▸ `0.24 平-2.5 高20 伸13 倾13 沉7 扭1 腿15/-13 提0/3 双` ▸ `0.32 平-2.8 高20 伸11 倾-3 沉7 扭1 腿16/-7 双` |
| 夜坠 `air` | `0.05 竖4.3 伸10 倾-5 沉0 扭-0.4 腿7/3 提10/8 双` ▸ **`0.12 竖7.1 伸14 倾10 沉10 腿13/-9 提0/0 双`** ▸ `0.20 竖7.0 伸13 倾10 沉11 腿13/-9 双` ▸ `0.34 竖6.6 伸12 倾5 沉6 腿10/-8 双` |
| 开匣 `nightOpen` | `0.05 竖1.2 伸6 倾10 沉11 扭0.4 腿8/-8 手7,-18` ▸ **`0.10 平2.5 高26 伸13 倾-8 沉0 扭-0.5 腿11/-10 手-14,-32`** ▸ `0.20 平2.6 高25 伸13 倾-8 沉1 扭-0.5 腿11/-10 手-14,-30` ▸ `0.30 平2.5 高18 伸10 倾2 沉4 腿8/-7 手6,-20` |
| 化身 `avatar` | `0.10 握-9,-29 竖2.5 倾-7 沉4 扭-1 腿9/-6 手-12,-30 盾-5,-22 面0.5 背` ▸ `0.20 握4,-15 竖1.9 倾11 沉12 扭0.3 腿9/-9 手8,-15` ▸ **`0.28 竖4.6 伸13 倾-6 沉-3 扭-0.4 腿9/-9 提0/0 手-14,-36`** ▸ `0.34 竖4.7 伸13 倾-6 沉-3 扭-0.4 腿9/-9 手-14,-35` ▸ `0.40 竖1.3 伸9 倾5 沉8 腿11/-10 双` |

- 待机：剑的平头抵着地，两手按在柄上，人挺直（和弯着腰的维克多分开）。走：剑拖在身后；跑：翅膀往后收。
- **翅膀**：一边三扇、一边两扇铁栅门，像扇子叠开，前面那一边几乎竖着，别盖住身前的敌人，每扇外沿一线 `#d8ab4a`；变身时 0.3 秒一扇扇打开，夜劈举剑时往上扬、落剑时往下压，掠过、跑的时候贴到背后。
- **没有专门卡片的招**（盾击、重锤、后跳、审讯锁链……）：姿势照骑士的卡，盾的位置换成翅膀上卸下来的一扇铁门；前滚翻是四扇门裹成一团。两手都占着时，大剑竖着挂在背后。
- 头盔合上，一道缝里两点冷青，后颈露一绺白发；匣子的缝不再亮冷青，冷青只在眼睛里。胸口的裂痕画在手臂上面，什么姿势都看得见。
- 变回来：铁片往身后掉，散成灰，0.3 秒白描边。HUD 的小匣子盖子掀开，匣底往下滴，右边写还剩几秒；盾的小图标收掉。

### 动作卡：龙骑士（324）

记号照“动作卡：剑盾（没转职，320）”，剑长 24。盾写的是盾心，解放时那里画圆盾，盾形时画龙盾。没写在这里的招（普攻、冲锋、盾击、重锤……）两种样子都照骑士的卡，只把盾换掉；没拜师、别派的龙息、龙突也照那张卡。

**两招解放的手势**：龙息是站着，剑从身后往上一指，**人最高、剑往斜上**；龙突是往前一扑，空着的左手带着缰绳甩出去，**人最低、手往前、剑拖在身后**。涂成一色也分得开。打人的是火花，不是他：这两张卡没有加粗的，姿势照秒走，**不跟着打中的那一刻挪**。

| 动作 | 关键姿势（加粗的是打中那一下） | 光、身体 |
|---|---|---|
| 换形 `shape`（换成盾形；325 换成剑形也先用它） | `0.04 握-9,-20 竖2.6 倾-4 沉3 扭-0.8 腿7/-6 手-16,-36 盾-5,-22 面0.5 背` ▸ `0.10 握-9,-19 竖2.7 倾3 沉5 扭-0.3 腿9/-8 手-14,-34` ▸ `0.14 握-10,-19 竖2.8 倾5 沉5 扭-0.8 腿11/-9 盾20,-22 面1 转-0.25` ▸ `0.17 握-8,-20 竖2.5 倾2 沉3 扭-0.5 腿8/-7 盾14,-17 面1 转0` | 左手往后上方伸到火花肚子底下；火顺着胳膊流过来；盾往身前一挡，已经是龙盾。没有剑光 |
| 换形 `shape`（换成解放） | `0.05 握-9,-17 竖2.7 倾7 沉8 扭0.3 腿8/-8 盾11,-16 面0.8 转0.4` ▸ `0.12 握-9,-21 竖2.8 倾-7 沉0 扭0.6 腿9/-5 提3/0 盾-16,-33 面0.45 转-0.9` ▸ `0.17 握-8,-20 竖2.5 倾0 沉2 扭-0.4 腿6/-6 提0/0 盾6,-19 面0.9 转0` | 盾往怀里一收，越过肩膀**往身后一抛**，火从盾上甩出去，手里剩下圆盾。和盾击（往前往上磕）方向相反 |
| 龙息 `dragonBreath`，解放：喷火（0.36，0.12 它飞出去） | `0.05 竖1.75 伸7 倾4 沉6 扭-0.7 腿6/-7 盾11,-16 面0.9` ▸ `0.12 竖-0.5 伸14 倾1 沉-2 扭0.6 腿9/-5 提0/3 盾-4,-19 面0.7` ▸ `0.22 竖-0.45 伸14 倾2 沉0 扭0.6 腿9/-6 提0/0 盾-4,-18 面0.7` ▸ `0.32 竖0.9 伸9 倾1 沉2 扭-0.1 腿7/-6 盾7,-17 面0.9` | 剑尖从脚边往上挑到斜上方，停住，像在点名；后脚跟离地。0.12 秒剑尖上闪一粒星光白，不画剑光的弧 |
| 龙突 `dragonRush`，解放：扑击（0.36，0.10 它飞出去） | `0.05 握-10,-17 竖2.9 倾-5 沉9 扭-1 腿8/-9 手-15,-15 盾-5,-22 面0.5 背` ▸ `0.10 握-12,-25 竖3.2 倾13 沉8 扭1 腿17/-14 提0/3 手24,-24` ▸ `0.18 握-12,-26 竖3.3 倾14 沉10 扭1 腿18/-14 提0/0 手25,-19` ▸ `0.30 握-9,-21 竖2.8 倾5 沉6 扭0.2 腿11/-9 手13,-19` | 左手从身后甩到最前面，绳头跟着抽出去一截 14 像素的弧，像放鹰；盾先背上，0.36 以后回到手上 |
| 龙突 `dragonRush`，盾形：龙盾击（0.60，0.40 打中） | `0.05 握-9,-15 竖2.8 倾10 沉12 扭0.3 腿9/-11 盾14,-13 面0.9` ▸ `0.12 握-12,-20 竖3.1 倾16 沉9 扭-0.6 腿6/-15 提2/6 盾26,-23 面0.95` ▸ `0.34 握-12,-21 竖3.1 倾17 沉9 扭-0.6 腿3/-16 提4/8 盾27,-23 面0.95` ▸ **`0.40 握-11,-23 竖3.2 倾10 沉6 扭-1 腿18/-13 提0/0 盾30,-27 面1 转-0.3`** ▸ `0.46 握-10,-20 竖2.9 倾-4 沉9 扭-0.8 腿17/-7 提2/0 盾21,-24 面1 转-0.15` ▸ `0.55 握-9,-19 竖2.7 倾3 沉5 扭-0.5 腿11/-8 提0/0 盾14,-17 面1 转0` | 和冲锋分开：冲锋是他自己跑，这一招是**龙拽着他飞**，后脚拖在空中，腿照卡、不跑；0.40 胳膊伸直撞出去，0.46 脚跟犁地往回坐 |
| 龙息 `dragonBreath`，盾形：盾焰喷射，松手（0.16） | `0.04 握-9,-18 竖2.7 倾3 沉7 扭-0.5 腿9/-8 盾16,-13 面0.9 转0.4` ▸ `0.09 握-9,-18 竖2.7 倾1 沉5 扭-0.5 腿8/-7 盾14,-19 面0.9 转-0.3` ▸ `0.14 握-8,-19 竖2.5 倾1 沉3 扭-0.5 腿7/-6 盾12,-17 面1 转0` | 甩两下盾，和没拜师那招的收尾一样；龙嘴里掉一粒火星 |

没有招的姿势：
- 盾焰喷射按住（开头，0.06 秒收进去，龙吸一口气） `握-9,-16 竖2.7 倾5 沉9 扭-0.5 腿8/-9 盾10,-15 面1.05 转0.2`；盾焰喷射按住（喷着，0.04 秒顶出来） `握-10,-19 竖2.8 倾-7 沉9 扭-0.9 腿13/-11 盾18,-17 面1 转-0.12`。喷着时每 0.15 秒盾往后顶 1 像素再回来；走动时腿照举盾走路的（步子 5、抬 2），上身不动。
- 待机，解放，站住 1.2 秒以后（伸手挠火花的下巴；它绕到身前来，位置见“火花落地（324）”），四个轮着：`握17,-30 竖1.57 空 倾2 沉0 扭0.4 腿5/-5 盾7,-13 面0.8`、`握18,-31 竖1.57 空 倾2 沉0 扭0.4 腿5/-5 盾7,-13 面0.8`、`握17,-30 竖1.57 空 倾3 沉1 扭0.4 腿5/-5 盾7,-13 面0.8`、`握16,-31 竖1.57 空 倾3 沉1 扭0.4 腿5/-5 盾7,-13 面0.8`。剑收在左胯的鞘里；手在它下巴底下来回，它的头跟着抬 1 像素、眯眼（眼睛那一粒星光白换成鳞的中色）。1.2 秒以内、打着架时照骑士的待机。
- 待机，盾形：照骑士的四个，盾换成 `盾11,-13 面1`，龙头自己喘气。
- 举盾，盾形（他的眼睛露在龙头旁边，不盖住）：立起来 `握-7,-18 竖2.3 倾3 沉6 腿7/-7 盾16,-18 面1`；按住 `握-5,-16 竖2.1 倾5 沉12 扭-0.4 腿9/-10 盾15,-12 面1.1`；挨了一下 `握-8,-15 竖2.2 倾0 沉13 扭-0.2 腿12/-12 盾12,-12 面1.1`；完美举盾 `握-10,-20 竖2.9 倾8 沉4 扭-1 腿14/-10 盾23,-26 面0.9 转-0.3`。
- 走、跑、跳、受击、被打飞、倒地、起身：两种样子都照骑士的。

## 剑士分支的技能特效（M3 起，M3.6 照新设计改）

都是主角这一边的东西：可以用星光白金做高光（主角的颜色），不用冷青和夜墨（那是长夜和敌人的）。每招从主角看得见的部位发出（剑、手臂、脚下）。主角身上的光和雾都画成粒子和色调，不画成一圈轮廓线（描边只留给霸体和无敌）。

| 技能 | 画什么 |
|---|---|
| 血怒（血刃被动） | 眼睛两个血红亮点，身边往上飘的血红雾；画面四边一圈血红暗角（低于一半淡，低于四分之一浓） |
| 用生命付（血刃，原来叫血祭） | 右臂绷带上的符文一亮，几颗血红小点从主角身上往上飘；转职前用裂骨斩时只有血点，没有符文 |
| 饮血（回血时） | 血红的小光点从被打中的敌人身上飞回主角胸口 |
| 裂骨斩 | 大剑举过头顶劈下，落点的地上炸开一道血红的骨裂纹；被劈中的敌人开始往下滴血（流血） |
| 夺血 | 主角伸出左手，一只血红的手形光（张开的爪子伸出去，抓住就合拢，亮、血红、暗红三个色，外面和指缝一圈暗边）抓住面前的敌人（小怪被提离地面约 10 像素，首领和霸体的精英不动）；抓着时三股血红的细线从敌人身上流进主角胸口，每一口一闪；松手时敌人被甩开。力量提高期间主角握剑的手臂上缠一圈淡血红的光 |
| 暴走 | 开启：主角仰头一吼，身边一圈血红的冲击纹往里收（被拽的敌人跟着往里滑）。期间：主角身上冒一缕缕血红的蒸汽往上飘，眼睛发红，每次流失生命时身上掉一颗血点；不画轮廓线 |
| 饮血突进 | 主角拉成一道血红的残影冲过去，路过的敌人身上溅出血点 |
| 鲜血链接 | 一条 2 像素、带暗边和一线亮光的血线从主角胸口连到敌人胸口，微微下垂、轻轻晃；每转嫁一次，一颗血红的光点沿线从主角跑到敌人身上；断开时线从中间断成两截落下消失 |
| 断头台 | 跃起，大剑竖着落下，地上一道血红的竖缝 |
| 法阵（冰、炎、瘟） | 地上一个幽蓝白的圆形符文阵（椭圆，横 46 纵 16）；阵心的纹样分颜色：冰魂阵幽蓝白的冰晶，炎魂阵灯火橙的火纹，瘟魂阵毒黄绿的毒纹；阵里浮着一张半透明的亡灵脸；最后 2 秒闪烁；画在地面层，人物盖在上面。转职前、别派放的法阵样子一样 |
| 起阵 | 阵放下的一瞬，阵圈往上冒一圈同色的光 |
| 冰魂阵叠层 | 敌人头顶减速图标的右下角写当前层数（1 到 4，幽蓝白小字）；冻住时照“异常状态”的冰块，层数清零 |
| 炎魂阵的破甲 | 第 6 跳灼烧的一瞬，敌人身上迸出几片暗金碎片，头顶挂上破甲的碎盾图标 |
| 降灵 | 收阵：最后那个法阵缩成一团光，沿地面飞进主角脚下，阵里的亡灵脸绕主角转一圈附上去。附身期间（15 秒）按阵的种类：冰——主角握剑的手臂结一层幽蓝白的薄霜，剑上冒寒气；炎——剑身裹着灯火橙的小火苗，挥剑时拖火星；瘟——身边飘几个毒黄绿的小泡。都不画轮廓线 |
| 镇魂斩 | 一剑劈下，场上每个法阵同时往上喷出一道幽蓝白的光柱，然后碎掉 |
| 亡骑召唤 | 见下面“亡灵骑士” |
| 拔刀术 | 蓄力：主角压低身子，手按在剑柄上，剑鞘口一点白金光，越蓄越亮，蓄满时闪一下；鞘里压进的剑光画成鞘边一排小白金刻痕（几道画几条，超过 6 道画 6 条）。出刀：主角化成一道白金细线冲过去，冲过的敌人身上过 0.1 秒才裂开白金斩痕。按手里的兵器换样子（见下表）。M4 起（M3.6 试玩说蓄力的光太小）：蓄力时脚下多一圈白金细环，从缺口很大的弧慢慢合成整圆，蓄满时闭合闪一下 |
| 剑气斩 | 一道直的白金剑光，头上最厚（芯 5 像素，头上 9 像素，外面一圈淡光，273）、往后收细，贴着地面往前飞，打中第一个敌人就散成几点光；按手里的兵器换样子（见下表） |
| 换剑 | 主角身边出现四向面板（见“界面”的“换剑面板”），画面压暗一档、边缘加深靛暗角表示时间慢了；选好时手里的兵器换掉，剑鞘那里闪一下白金 |
| 裂空波 | 大剑蓄一下，斩出一道和人一样高的白金弧形剑光，横穿整个画面 |
| 流光连斩 | 手里的兵器连闪，身前一串白金弧线，主角一边走一边砍 |
| 轮斩 | 四种兵器依次从身上闪出来各斩一下：巨剑砸地（溅碎屑）、太刀一闪（细长的弧）、双刀乱斩（一串交叉的短弧）、光剑一刺（一道直的白金光）；斩完手里换回原来的兵器 |
| 剑灵附体（M5「剑冢」2 件的效果，M3.6 起不再是被动） | 重劈之后，左臂的符文一亮，一道半透明的幽蓝白剑影跟着劈出去，比剑长一截 |

**四种兵器的普攻、拔刀术和剑气斩**（剑圣，M3.6 起；转职前和别派用的是基本样子）

| 兵器 | 普攻的刀光 | 拔刀术 | 剑气斩 |
|---|---|---|---|
| 巨剑 | 宽而厚的弧，落地溅石墙灰碎屑；重击的顿帧长 | 照基本样子，斩痕更宽 | 一道和人差不多高、又宽又慢的剑光，前面推着被打中的小怪走 |
| 太刀 | 一道细长的白金弧，干脆；暴击时敌人身上溅血（流血） | 蓄力光更快亮满；冲得更远，身后的细线更长 | 一道极细的剑光，飞得最快最远 |
| 双刀 | 一前一后两道细弧，每段两刀；边走边砍时脚步不停 | 冲过去的路上连闪四道交叉的斩痕 | 两道剑光上下错开飞出，在前方交叉成一个 X |
| 光剑 | 光刃拖出一截白金光，够得更远 | 人不冲，原地斩出一道直的白金光往前射 | 一道白金剑光穿过所有敌人，一直飞到房间边上；打中时数字旁边是百分比掉血的小菱形 |

**M3.6 起不再用的技能特效**（旧设计，代码和数据里一起清掉，见 `CLASS.md`“和旧设计的对照”）：狂吼、血雾、血誓、缚灵锁、瞬刃（换成拔刀术）、破甲刺、剑雨、回天斩。

**亡灵骑士**（灵阵师的亡骑召唤召出来的友方，约 40，只在召唤的 20 秒里出现）
- 三点：半透明的幽蓝白铠甲骑士，下半身化成烟；空头盔里只有一团魂火；一把断了半截的长剑。
- 其余：跟在主角身边飘着走，出手时断剑拖出幽蓝白的弧；20 秒到了散成几团魂火飘走。它不挨打，所以不画任何描边。
- 配色：幽蓝白 `#bcd7ff`、深靛的阴影；不用冷青（冷青是敌人的），不用星光白金。
- EN：`translucent pale ghost-blue armored knight, lower body fading into mist, a single spirit flame inside the empty helm, a broken longsword`

**亡骑统领沃伦**（灵阵师觉醒「统领降临」召出来的友方，骑在马上约 72 高、约 56 长，只在觉醒的 25 秒里出现；来历见 `CLASS.md` 灵阵师的觉醒技）
- 三点：半透明的幽蓝白重甲骑士，骑一匹下半身化成雾的战马；头盔顶上一束长长的灰白盔缨，往后飘；手里一把宽刃长剑，剑尖沾着土（插过剑冢的那一把）。
- 其余：跟在主角身后约 40 像素处飘着走，马蹄不着地；响应技能时举剑、挥剑，动作比主角大一圈、慢半拍；放魂爆时把剑往上一举，全屏闪一下他身上的幽蓝白；他不挨打，不画任何描边。25 秒到了，人和马散成一大团魂火往上飘走。
- 全军冲锋：三排亡骑（每排四骑，和亡灵骑士一个画法，但骑着雾马、举着长剑）从主角身后的屏幕边冲到另一边，马蹄下拖一条幽蓝白的雾；统领站在主角身后，剑锋往前一指。
- 配色：幽蓝白 `#bcd7ff`、深靛的阴影、盔缨灰白；不用冷青（冷青是敌人的），不用星光白金。
- EN：`translucent pale ghost-blue heavily armored knight commander on a spectral warhorse whose legs fade into mist, a long pale plume streaming from the helm, a broad longsword with earth on its tip`

## 枪手的技能特效（M8）

规矩照“剑士分支的技能特效”：都是主角这一边的东西，星光白金做高光，火和热用灯火橙，不用冷青、夜墨；每招从看得见的地方发出（枪口、脚、背架、背包）；不画轮廓线。子弹多的招先合并画面，不砍数量（`PILLARS.md`“不设上限”）：同一帧同一条线上的子弹画成一束。

| 技能 | 画什么 |
|---|---|
| 滑铲 | 身子放平贴地滑，风衣拖成一条，脚下一溜土；起身那一枪枪口朝斜上 |
| 跃射 | 人在空中侧过身，枪口朝斜下，三道短线；风衣往上翻 |
| 上踢 | 一条腿踢过头顶，脚尖一道象牙白的弧；手按着帽子 |
| 散弹 | 枪口炸开一大朵火（约 20 像素，前面叠一朵小的星光金，上下斜出四条火舌，242），八九颗星光金小点呈扇形散开；贴脸时火更大、画面震一下；自己往后滑，鞋底两道土痕 |
| 手雷 | 一颗拳头大的铁壳小雷，引信冒火星，落地弹两下、往前滚；被子弹打中的那一下先闪一圈星光白再炸 |
| 快枪 | 左手扇着击锤，枪口的火连成一片，弹壳往后飞；打完弹巢自己合上，转一圈 |
| 加农炮 | 从背架上（转职前是从风衣里掏出一门折叠的小炮）架到肩上，一声闷响，人往后一挫；炮弹是一颗星光金芯的黑铁球，炸开一团灯火橙 |
| 火焰喷射器 | 一条从枪口到 100 像素远的火舌，灯火橙到木褐三层，边上卷着烟；敌人身上留小火苗（灼烧） |
| 过热（被动） | 散热口的亮度和热量条一致；七成以上身边的空气往上抖一层灯火橙的细点；过热时整个人冒石墙灰的汽，散热口发黑 |
| 排热冲击 | 两只手往两边一撑，散热口喷出一圈贴地的汽浪，热量越高圈越大、颜色从石墙灰到灯火橙再到芯里一线星光金；再冷，圈里也贴着一线灯火橙（227） |
| 加特林 | 六根枪管转起来，枪口一条不断的火，子弹画成一束一束的星光金短线；弹壳往后流成一条小瀑布；人一步一步往前顶 |
| 迫击炮 | 炮管往地上一墩，五颗炮弹先往画面顶上飞出去，落点在地上各一圈淡淡的灯火橙，砸下来炸 |
| 星光炮 | 蓄力时炮口一点星光金越滚越大，脚下一圈细环慢慢合上（和拔刀术的蓄力环一样，合上闪一下；蓄到一半也闪一下、响一声，从这时起才算重击，242）；射出去是一道横贯画面的星光白金光柱，边上带细碎的星屑 |
| 天降重装 | 见“重火器外骨骼”；落地一圈灰和铁屑；机械臂各打各的，几条一起响时地面跟着抖 |
| 地毯轰炸 | 四条臂一起往前一指，炸弹一颗接一颗从画面顶上落下来，从近到远一排、再从远到近一排，每颗炸开一团灯火橙；最后一颗大一倍、芯里星光白 |
| 发条兵 | 见“机械”；引信冒火星，跑到跟前往上一跳再炸 |
| 哨戒炮台 | 见“机械”；开火时整座往后一顿 |
| 上发条 | 滚过去的那一下，机械背后的钥匙飞转三圈，溅一圈黄铜小星，机械整个亮一下，头顶一把大钥匙转三圈，画在主角之上（208）；弹簧松了的机械钥匙歪一点，松得越多歪得越厉害。发条剩得越少，动作越慢、钥匙转得越慢，一直跟着变；身边没有敌人、上不了发条的那台，钥匙不发亮；上得了的，钥匙外面一下一下亮一圈金（245） |
| 发条快走完 | 最后 3 秒动作变慢、一顿一顿，钥匙停了又转；炮台的炮管耷下来、眼睛变暗，头顶一把灯火橙的小钥匙停停转转（208）；散架时零件哗啦掉一地，0.6 秒淡掉 |
| 齐射 | 主角往前一指、吹一声哨，被指的敌人头上落一枚黄铜色的靶子（三个同心圈，5 秒），所有机械同时转向它 |
| 旋翼蜂 | 见“机械”；绕着主角转，补枪时一条细细的黄铜线 |
| 铁卫 | 见“机械”；揽人时两条长臂往前一合 |
| 超载 | 所有机械整台亮两下灯火橙，铆钉缝里也透出来，抖两下一起炸（火团矮而小，不盖主角，地上的圈照判定画，227）；零件在地上转着圈，3 秒后倒着飞回去拼好 |
| 总动员 | 背包整个翻开，零件像喷泉一样往上涌；机械之间的电弧是黄铜到星光白的细折线，平时只有淡淡一条，放技能时亮满 0.15 秒 |
| 总装巨像 | 见“机械” |
| 回旋踢射 | 一条腿扫一整圈，象牙白的弧围着身子；再仰身朝天三枪 |
| 滞空射击 | 往上一翻，披风整块从领口往身后、往上掀开，上沿亮、下面暗，中间一道长褶，下摆一条波浪边（273：撑成半圆像降落伞，一条条明暗像折扇），两把枪轮着往斜下打 |
| 换弹 | 两把枪往外一甩，弹巢弹开，旧弹壳照原来的颜色掉一地，新的一圈颜色闪一下合上 |
| 枪舞 | 两臂平伸转圈，枪口的火连成一个扁圆的环，披风甩成一个圆；最后一下两把枪往两边一磕 |
| 双枪连射 | 侧着身子跑，一把朝前一把朝后，前后各一串短线 |
| 致命一枪 | 单膝压低、闭一只眼，枪口一条细细的星光白准线慢慢收拢（瞄满时收成一点、闪一下）；开火一条又直又细的长线，画面停一瞬 |
| 双弹舱 | 两把枪各转一圈，弹巢里两种颜色一格隔一格；每颗子弹画成两种颜色拧在一起的短线；胶烧起来时一团透明的泡先鼓起来再炸；换弹以后到用掉之前，枪术那几格亮象牙白粗框（242），框的右下角一个向下的小箭头；还在冷却的不亮，等转好再亮（273） |
| 弹雨 | 跃到半空倒翻过来，披风垂着，两把枪往下倾泻，子弹密得像雨；落地单膝跪地，弹壳哗啦啦最后落下来 |

**五种子弹**（枪口的火和弹道的颜色；腰带上一排五个小点就是这五种，手里这一种亮着）

| 子弹 | 颜色 | 打中 |
|---|---|---|
| 燃烧弹 | 灯火橙 `#ff8a2a`，短线，尾上窜着小火苗 | 身上一簇小火苗（灼烧的图标照“异常状态”）；致命一枪瞄满时窜起一丛齐胸的高火（227） |
| 黏胶弹 | 短线，幽蓝白 `#bcd7ff`（减速、束缚本来就用这个颜色） | 一小摊半透明的胶，叠一层厚一层；黏住时脚下一滩、往上拉丝 |
| 爆裂弹 | 深一档的围巾红 `#d8341c`（227，和燃烧弹的橙分开），圆滚滚的一颗 | 一小团 30 像素的爆开，碎片往外飞 |
| 穿甲弹 | 星光白 `#fff6d8`，细长的一根针 | 从背后穿出去一截细线，致命一枪瞄满时穿出去 150 像素（227）；数字旁边照“百分比掉血”的小菱形 |
| 跳弹 | 黄铜 `#c9a24a`，边飞边转的小圆片 | “叮”的一下，折一道锐角飞向旁边的敌人 |

**机械**（发条师的；都是黄铜和木褐，背后一把会转的发条钥匙，胸口一点星光金的星屑心；不挨打、不画描边；和主角叠在一起时照召唤物的规矩不超过四成不透明）

| 机械 | 高度 | 三点 | EN |
|---|---|---|---|
| 发条兵 | 16 | 圆桶身子两条短腿，跑起来左右晃；头上一根点着的引信；两只小手往前伸 | `barrel-bodied brass wind-up soldier with a lit fuse on its head, short running legs, tiny outstretched arms` |
| 小发条兵 | 9 | 发条兵的一半大，没有手，腿倒得飞快 | `tiny brass wind-up bomb with quick little legs` |
| 哨戒炮台 | 22 | 三脚架；一根短炮管，炮口冒烟；顶上一只会转的小眼睛。钥匙串 3 件：三脚架换成三条走路的腿 | `small brass sentry turret on a tripod with a swiveling lens eye` |
| 旋翼蜂 | 8 | 扁身子、一对快得看不清的旋翼；尾巴上一根细枪管；飞起来上下点头 | `tiny brass rotor bee with blurred blades and a thin gun barrel for a tail` |
| 铁卫 | 47 | 比主角高一头、宽一倍；两条垂到膝盖的长臂；肚子是一只炉子，栅栏里透出灯火橙 | `hulking brass clockwork guard with arms down to its knees and a glowing furnace belly` |
| 总装巨像 | 96 | 看得出是拼起来的：炮台当左拳，铁卫当身子，旋翼蜂围成一圈当眼睛；背后一把一人高的发条钥匙（两个中间透空的圆环、一截长杆、根部一块方齿，242）；一只巨大的右拳 | `giant colossus assembled from smaller brass machines, turrets for a fist, a ring of drones for eyes, a man-sized wind-up key on its back` |

- 落地（220）：双弹舱里每颗子弹是两股颜色绕在一起的短线，头上一点星光白；胶烧起来先鼓一个半透明的泡，再炸出黏胶白和灯火橙的碎点。弹雨是主角倒着悬在约 120 像素高（让开敌人头上的伤害数字），两把枪各一团火，两种颜色加星光白的短线从枪口扇开、落满整片地面；落地单膝跪下，掉的弹壳是两种子弹的颜色。HUD 的图标是并排两个弹巢，各装一种颜色。
- 画面收尾（227）：过热时炮口烧红；加特林的弹壳一直往后往下淌；迫击炮的五颗扇着飞出去，每个落点中间一个小十字；星光炮的光柱边是散的；枪舞是一圈实的火环，里面一圈披风；致命一枪的准线画到第一个会挡住它的敌人（穿甲弹画到射程）；快枪打完枪在手指上转一圈；炮口、枪口的大火是一朵八瓣的圆花。枪手打得首领整个发白时，能打断的弱点还画在白光上面。
- 落地（227）：发条兵、炮台亮一档黄铜，外面一圈深棕的边（不是状态描边），在木桩、传送带前一眼找得到；铁卫的铁皮暗一档，炮台站在它脚下分得开。小发条兵照原尺寸逐点画，两条亮腿、头上一朵大火。弹簧松一档，背后就多垂下一截；滚过去上得到的那台，背后的钥匙一下一下发亮，HUD 那条线上有一个小竖点，标着上得到哪里。发条工坊 3 件的钥匙是象牙白、大一号，HUD 那条线比原来多出来的一截也是象牙白。蜂后的小旋翼蜂超过 8 架时两架画成一架大的（伤害、弹道照两架算）。钥匙串 2 件的弧光是一串小钥匙。背包里的小脑袋是一道亮缝当眼睛，顶上一颗小疙瘩。齐射的靶子高过头 44 像素，让开刚跳出来的数字。火枪的瞄准线碰到铁卫，后面只剩很淡的一条。
- 落地（219）：总动员期间背包盖子一直翻着，三个小脑袋在里面乱蹦；电弧画在主角那一层的后面，平时一条淡黄铜线，亮的时候橙边、芯是星光白；小发条兵是发条兵的一半大，照上表没有手。巨像站在所有人后面，不挡主角和敌人；右拳砸下去时手臂一节一节伸出去，画在人的上面，停一下再收回；拼的时候机械一台台飞上去，散开再飞回原位。HUD 的图标是一圈齿轮里竖着一把发条钥匙。

**你的影子学枪手的招**（M8）：影子照旧是主角的剪影放大（这一次是枪手的：没转职是宽檐帽、长风衣，转职以后照这一派的头和背架、背包或者披风），手里是一杆夜墨的长枪，约 120 像素，枪托包着冷青边。横扫是倒握着枪管抡枪托，影围巾照旧。子弹、炮弹、机械都是夜墨身、冷青边，不用灯火橙和星光白金。

- 落地（225）：平端时手握在枪身中间，枪口在身前约 70 像素，枪托从身后伸出来。散弹是一把扇形的短线；火焰喷射器是枪口往下压、地上从近到远窜起来的一排墨火苗（273）；排热冲击是枪托顿地、贴地滚开一圈矮矮的墨烟；手雷是三颗带引信的圆雷斜着落，迫击炮是尾翼朝上的炮弹直着砸；哨戒炮台是三脚架上的小炮，炸之前发抖；超载是三只越转越快的齿轮，炸开飞出小齿轮；滞空射击是跳到半空朝三个圈各打三发，画在所有人前面；加农炮是一颗拖着烟的大墨球；发条兵头戴圆盔、背上一把转着的钥匙；快枪六发短线，加特林一片密的，致命一枪一根细线穿过三个圈，星光炮一道和判定一样宽的墨光。
- 画面收尾（227）：飞出来、立起来的东西（手雷、炮弹、排热、发条兵、炮台、齿轮）身子比天洞的背景亮几档（`#2f3b6c`，亮面 `#5d6fb0`、暗面 `#1a2142`），照旧冷青边。长枪的枪管上一道冷光、枪托三面包冷青。重炮手的四招换家伙：火焰喷射器是夹在腋下的短喷嘴，开火时喷嘴往下压，地上从近到远窜起一排墨火苗（273，原来一团团滚的墨火像水囊）；加农炮、星光炮扛一门粗炮；加特林是六根一捆的枪管，枪口的火不断，线一条接一条、弹壳往下掉。双枪连射前面的枪口也有火。

## 画面让路（M9，每个职业都照这一节）

M8 试玩：后期满屏是自己的东西，主角的脸、首领、地上的预警会被盖住（`reports/M8-枪手.md`“6.”，图 `reports/shots-M8/5-warnings.jpg`、`7-hero.jpg`）。只改画法和画的先后，判定、伤害、数量都不动（`PILLARS.md`“不设上限”：先合并画面，不砍数量）。从下往上，重要的画在上面：

1. **主角的头**：主角头和肩那一块（约 22×18）前面，自己的东西一律不超过四成不透明——机械、精灵、碎屑、弹壳、烟、光都算（以前只管召唤物）；碎屑、弹壳飞到这一块里直接淡掉。画在主角后面的照旧不淡（208）。
2. **首领**：自己的光柱、光带、大爆炸再亮，首领的描边（霸体、无敌）、弱点、和一圈 1 像素的轮廓都在光的上面再画一遍（弱点那一半 216、227 已经做了，补上描边和轮廓）。大光的实心芯最多留 0.1 秒，之后退到六成。
3. **地上的预警**：填色照旧在人物下面；预警的**边线**在自己的机械、精灵、冰墙、火、烟的上面再描一遍，半透明。深色的地面（观星台、天洞）上，边线亮一档。预警画多大照旧等于判定多大。
4. **一堆自己人**：压在首领或精英身上的机械、精灵，只有最近的三只照原样，其余四成；主角在它们中间时照第 1 条。
5. **数字**：同一刻弹出的几个伤害数字，左右离得不到一个数字宽的，上下错开 10 像素，最多摞三行，再多就往右、往左各排两列（272：十几个摞成一条，太高）；四位数两边各留 4 像素。头顶挂着状态图标的，数字从图标上面冒出来（273）。合并规则（`mergeGap`）不变。
6. **自己和敌人一眼分得开**：自己人身上总有一点星光金，敌人没有（首领弱点和掉落物除外；火系敌人可以有灯火橙）；自己人脚下不画预警红。新加的东西（精灵、旧我、线）照这一条查一遍，尤其是和星塔的傀儡、“时之残影”同屏的时候。

M10 加（306，`reports/M9-魔法师.md` 第 6、8 节）：

7. **首领的身子至少露出六成**：觉醒的时候最容易盖满（召唤师的石魔像加爆光，奇术师的三个自己加旧我）。盖在首领轮廓里的自己人，离主角最近的一个照原样，其余三成；石魔像盖住首领时最多四成，星灵的身子四成；飞在首领头顶以上的不用淡；淡下去的冰狼留一圈冰蓝的边（耳朵、背、嘴、尾巴，七成不透明），认得出是狼（306b）；爆光的实心芯照第 2 条 0.1 秒就退。第 4 条管精英和小怪，首领照这一条。

### 首领受击的反馈（M10，282 先给飞刀，306 给魔法师）

轻的命中不推首领（250、258 定的：不然几只精灵、一串飞弹就能把他推到墙角），可也不能让人看不出打中。只动画出来的样子，首领的位置、判定、出招一点不变：

- **抖一下**：飞弹、双飞弹、飞刀打中，首领画出来的整个身子（连描边、弱点、身上的异常）往后错开 2 像素 1 帧、1 像素 1 帧，再回来（命中有顿帧时，停在那一帧上）；同一个首领 0.12 秒里只抖一次，不累加，不超过 2 像素。重招本来就推得动，不加。
- **小火花**：精灵、共鸣线、旧我打中，命中处一颗四个角的小火花，约 7 像素（306 试玩：5 像素混在碎屑里找不到）、芯是白的，0.1 秒；颜色跟着这一派（召唤师翠绿、奇术师象牙白、元素师照飞弹现在的颜色、发条师的机械星光金；画法里看不出是哪只精灵打的，不为它改逻辑），同一个首领身上同时最多三颗。画在他身子上面、弱点和描边下面，不画在地上的预警上。
- 不加顿帧，不加新的声音。
- 313b（M11）：两帧太短，试玩时看不出来。刺客的几样（快刺、反撩、飞刀、射箭）换成自己的一档：3、2、1 像素各一帧，0.12 秒里照旧只抖一次。魔法师的不变。

### 旧职业的画面小处（M11，313b）

M10 里程碑试玩报告（`reports/M10-刺客.md` 第 6、9、11 节）里属于画面的几样。只动画法，不动规则和数。

- **站、走、跑时的印记**（313b 加）：剑士、魔法师、刺客的手臂、肩甲会盖住胸口；站着、走、跑的时候印记补画在它们上面，整枚露出来。
- **猎人的印记**：短斗篷在胸前敞开的那一条缝里，露出整枚四角星的印记，画在斗篷、背带、毛领上面；毛领在正中让开 5 像素。拉弓、蓄力、蹲下放陷阱都露得出。以后哪一派加衣服都照这一条：主角的三点不许被盖住。
- **猎人腰后的夹子**：大一号（约 8 像素），张着的一排铁齿伸出斗篷下摆外面。
- **刺客站着时的红围巾**：后面两截从背后垂出来，至少露出 5 像素，慢慢飘；影舞者那两截化开的深靛细烟再浓一档，烟头还是往上卷。
- **飞刀**：飞着时刀身 8 像素，磨亮的铁白，后面拖一截 10 像素、越来越淡的光；和敌人的弹丸分得开（那些是冷青和灯火橙）。
- **匕首贴身打小怪**：小怪白闪的那几帧，画出来的整个身子（连描边、异常）往外让 4 像素，闪完回来；乱刺连着捅时一直让着，捅完再回来。站的位置、判定不变。
- **烟雾弹**：烟里有敌人时，每一团淡到三成（313b 量的：原来写六成，几层叠起来只看得见两成不到），0.15 秒里慢慢淡下去；几团叠在同一个敌人身上（黄铜 5 件、影缚）按团数再分薄，大的那种（黄铜 3 件）也再薄一点，敌人的身子至少看得见六成；主角躲在里面照旧只剩眼睛的光、围巾一角和脚下那一圈。
- **中毒的首领**：身上染的毒黄绿从五成减到三成，看得出他本来穿什么；爬多高、那一排往下滴的小珠子照旧。小怪不变。
- **“打断！”和“被击败”**：首领倒下那一刻，他头上的“打断！”不画，只留“{名字} 被击败”；碎星、顿帧、声音照旧。

## 魔法师的技能特效（M9）

规矩照“剑士分支的技能特效”“枪手的技能特效（M8）”：都是主角这一边的东西，星光白金做高光；火用灯火橙，冰用幽蓝白 `#bcd7ff`，雷用麦黄 `#e6d98a`（不用纯黄，那是霸体）；精灵和线用翠绿，时空用奇术紫；不用冷青、夜墨；不画轮廓线。身体怎么动见“法杖的动作（M9）”。

| 技能 | 画什么 |
|---|---|
| 气浪 | 脚下往前涌起一道扇形的光浪，从地面翻到胸口高，边上是星光金的碎沫；被掀起来的敌人脚底拖一道 |
| 闪现 | 出发处留一个站着的人形光影，0.1 秒后散成一小圈星屑；人变成一条横着的亮线；落点先亮一下脚印 |
| 引星 | 落点地上一圈很细的星光金（和敌人的预警红分得开）；画面顶上一颗拳头大的星屑拖着长尾砸下来，炸开时先一个白芯、再一圈贴地的环 |
| 扫光 | 杖头喷出一道 6 像素宽的长光，中间白、两边金，尽头撞在地上溅火星；上下挪时整道光斜着扫，留半秒淡痕；人往后顶，脚底两道印 |
| 火球 | 14 像素的大火球，慢，身后滚着黑烟；炸开一圈灯火橙的火舌，中间空着看得见敌人（272），地上焦一圈 |
| 冰锥 | 三根半透明的长冰锥，尾上带霜；穿过敌人时碎一小截，留在身上 |
| 飞弹染色 | 见“M9 落地”；挂上印的敌人，对应的图标在头顶跳一下 |
| 雷击 | 三道麦黄折线从画面顶上劈下来，粗细不一样，地上各留一个小叉形焦痕；第一道最粗，画面闪一格 |
| 冰墙 | 从里到外一排长短不齐的冰柱顶出地面，高约 44，透明，看得见后面的敌人；子弹打在上面碎成冰碴；快到时间时裂纹越来越多，深蓝的裂口带一道白边，最后 1 秒一闪一闪（272） |
| 雷云 | 一小团深灰的云，10 像素高，停在头顶上方，里头一闪一闪；劈的时候云往下一沉 |
| 火雨 | 地上先映出一片橙光，边上一圈断开的灯火橙细线（272）；每颗要落的地方有一个往里收的小圈；火一颗接一颗斜着砸，砸过的地方小火苗烧半秒 |
| 蒸汽 | 白里带橙的热汽从敌人身上腾起来，翻着往上卷，留在原地；里面的敌人看得见轮廓（252：一团一团的像素块，三成多不透明，地上一圈很淡的暖色就是它的范围） |
| 冻裂 | “咔”的一声，敌人身上的冰整块炸开，十来块大小不一、带棱角的碎冰打着转往外飞，有几块尾上带一小段麦黄（272，原来是长冰碴，像飞刀） |
| 过载 | 一团灯火橙从麦黄的裂缝里撑开，0.1 秒后中间空出来、只剩一圈火舌；同时炸好几处时每一处都淡一档（272），裂缝只画第一处的（273）；画面推一格；地上一圈放射形的焦痕 |
| 连锁 | 印甩给谁，就有一颗那种颜色的小光点划弧飞过去；同一次施法里第几个反应，×2、×3……紧贴在这一下伤害数字的右边，小一号，跟着它一起飘、一起淡（306b：原来自己跳在右上角，几个凑在一起像单独漂着；蒸汽当场没有伤害数字，照旧自己跳） |
| 火蜥蜴、冰狼、雷鸟、石魔像 | 见“精灵”；召来时主角按地（雷鸟朝天），从手底下冒出来 |
| 共鸣线 | 见“精灵”后面那几条 |
| 替身 | 两头对换：各化成一道绿光擦身而过；线绷直的一下见上 |
| 共鸣爆发 | 所有的线同时变成锯齿形，断成一段段弹开；每只精灵头上蹦一颗小星；1 秒后线一截一截接回去，发出由低到高的一串音 |
| 引力井 | 地上一个 12 像素的黑洞洞（不是天洞：边上一圈奇术紫、往里转的碎石和草叶，不滴墨、没有冷青）；敌人被拽得身子拉长；塌掉时先缩成一个点，再炸一圈 |
| 空间切割 | 一条极细的奇术紫直线，停半拍；裂开时线的两边错开 3 像素，像一张纸被剪过，露出里面的星光 |
| 时停 | 打响指的那一下，指尖闪一颗白的四角光，一圈钟面刻度从脚边推到够得着的边上（和判定一样大，0.24 秒散掉）；停住的敌人整个人褪成奇术紫的单色，外面一圈深夜蓝、脚下一只指针不走的小钟面（272：不然挤在一起是一团紫，停住的“时之残影”也认不出），身上落的灰也停在半空；头上滚着“账”字和数，数越大字越大（到 1.5 倍为止）；结账时颜色一下回来，数砸下去 |
| 传送门 | 两个竖着的椭圆圈，奇术紫边、暗金刻度，圈里看得见另一头的景；穿过去时圈往外一鼓 |
| 逆转 | 主角身后所有画面的边上压一圈奇术紫，自己沿着刚走过的路倒着退回去，留一条由亮到暗的影子带 |
| 时差 | 地上一整个钟面，刻度和两根指针；圈里的敌人动作拖影；主角站在里面时指针转得飞快 |
| 元素轮转 | 三种颜色从脚底往上旋；法球 6 像素，绕着身子转，超过 9 颗时外面再起一圈；甩出去时画成带尾巴的彗星 |
| 元素天灾 | 整个画面先暗一档，冰雹（大小不一、带棱角的幽蓝白冰块，边落边转，272）→ 麦黄的雷（每个敌人头顶劈下一道带分叉的，中间几道细的、断开的陪衬，不连成网：连成网像碎玻璃，262）→ 火雨，一波压一波；每波之间停半拍，让反应炸完。暗的只是背景和地面：这一档画在预警、人物和状态描边的下面，敌人的预警（填色和边线）、霸体和无敌的描边都照原来的亮度 |
| 共鸣核心 | 主角胸口的印记亮起来，绿线从印记上长出去，连成一张网；精灵都亮一档。细节见表下面“共鸣核心的网” |
| 星灵 | 见“精灵”后面那张卡；细节见表下面“星灵骑起来” |
| 时空回廊 | 身后跟着三个褪了色的自己，一个比一个淡，脚下各一圈小钟面；你做什么，他们差一拍跟着做。留在原地放招的旧我照“旧我”那张卡（265，原来写身后的三个走出来放招：旧我是在放招的地方放的）。细节见表下面“时空回廊的三个自己” |
| 终焉时刻 | 画面褪成接近单色的奇术紫灰，飞在半空的子弹、水滴、碎石全停住；只有主角和旧我有颜色；每个敌人头上都滚着账；时间一动，颜色从主角脚下往外冲回去，数字一起砸下来。细节见表下面“终焉时刻” |

- **共鸣核心的网（263）**：一眼要看成“几只精灵和我牵着手”，不是一张铺满的网。
  - 平时：从胸口印记到每只精灵的线是主线，照共鸣线画，宽一截；精灵和精灵之间的线细一半、暗一档、没有亮芯。每条都往下坠一点弧，长短弯度不一样。线和线围出来的地方不填色，不画一圈一圈的环，也不画直来直去的交叉线（那就成了碎玻璃和蜘蛛网，262 试玩批评过）；绿光只在每只精灵脚下铺一小滩，很淡。拉过头的那一段照旧变虚线。
  - 开启：印记一亮，主线从胸口一根接一根长出去，碰到哪只，哪只抬头、亮一档；都接上了，精灵之间的细线才连起来，约 0.4 秒长完。不闪全屏，不出大片白光。
  - 网亮：一颗星光白的亮点从胸口沿每条线跑到头，约 0.2 秒；只有压着敌人的那一小段亮成麦穗形的光刃，敌人身上迸几片翠绿的叶子。亮点带一截尾巴，和这几段光刃一起画在精灵上面（272：画在下面全被挡住）；同时亮的多于 6 段时变细变淡。没碰到人的线只有亮点跑过去，不整张变白。
  - 收网：离打你的那个敌人最近的几条线（最多四条）中段一起朝他弹过去，在他胸口勒成一个翠绿的结，约 0.2 秒，再弹回原样；近的精灵扑上去咬。别的线不动，和网亮分得开。
  - 结束：细线先从中间断开，淡掉；主线退回平时的粗细。装不下的精灵从最早来的开始，一只接一只化成光点。
  - 网画在地面之上，敌人的预警（填色和边线）、人物和状态描边的下面；这几种亮光都不盖过它们。
- **星灵骑起来（264）**：一眼要看成“我骑着一头鹿，后面拖着一串伙伴”。
  - 上鹿（0.6 秒）：前一半，鹿从主角脚边的网里升起来，先角、再头、再背，精灵都仰头；后一半，主角手搭它额头，一条腿**跨**过背坐下，围巾往后一甩。不闪全屏。
  - 跑：前后腿一收一伸，身子跟着起伏，蹄子离地 2 像素；主角前倾，杖横着当长枪，头发和围巾往后拉直。没按方向时原地小踏步，角上的小星轻轻晃。踩的那一圈是贴地的扁椭圆，淡星光金的细边加几粒星屑，0.2 秒散掉，和预警红、首领的冲击环分得开。
  - 挑：先低头，角尖几乎擦地，再连脖子一起往上掀，前蹄离地；角尖留两三截断开的白金短痕，不画成一整道弯弧（会像月牙）。打中时角上的小星一起亮一下。
  - 拖着的扇形：线都从鹿角根部出去，绕过主角背后，往身后张开，近的短、远的长。火蜥蜴贴地滑，冰狼撒腿追，雷鸟像风筝；掉头时扇形晚半拍甩过来。扫中人的那一段照旧是麦穗形光刃。石魔像留在原地，它那条线拉过头照旧变虚线。一只精灵也没有时，身后只有星屑。
  - 下鹿（0.3 秒）：鹿低头，主角顺着脖子侧面滑到地上（272：鹿一边低头一边往后退 20 像素，人落在脖子旁边）；鹿从尾到头散成星屑，角上的小星最后灭。换房间、陨落、过场时不演这一段，鹿当场散掉，主角站在地上。
  - 让路：鹿身五成不透明，画在主角后面，只有角和脖子在主角前面；角往前伸，不挡脸，扫到头肩那一块的照旧不超过四成。站到墙边时鹿把头往回收，角和头留在画面里；脖子和头压着首领时淡到五成（272）。首领的描边、弱点、轮廓和地上预警的边线，在鹿和踩的光圈上面再描一遍；脚下的预警透过鹿腿要看得见。霸体描边只描主角，不描鹿。
- **时空回廊的三个自己（265）**：一眼要看成“我身后还跟着三个我”，又不和站在原地等着放招的旧我认混。
  - 站位：主角背后那一边，离他 22、42、62 像素各一个，整个人只用黄铜一种颜色（`#c9a24a` 按明暗深浅），从近到远六成、四成五、三成五不透明；象牙白的褪色画法只给原地等着的旧我（试玩 265：都褪色就是一堆一样的灰影）。哪一个离等着的旧我横向不到 24 像素，就淡到一成半。终焉时刻停着时加到八成五、七成、五成五：他们没停；不带沙漏，不画描边。先画最远的，主角最后画。平时走动时身后那两个，状态里不画。
  - 差一拍：三个人的姿势是主角 0.08、0.16、0.24 秒以前的，走、跳、放招都一个传一个。转身时 0.15 秒滑到另一边，不闪过去。
  - 脚下：各一圈 10 像素宽的小钟面，只有圈和四个刻度，**没有指针**；指针只有等着放招的旧我才有。
  - 开启：0.10 秒起，三个从肩后一个接一个滑出来，隔 0.08 秒，各用 0.15 秒站到位；四根杖一根接一根举起来，三圈钟面一圈接一圈亮一下，边上几粒奇术紫的光点。不闪全屏。
  - 放招：身后三个只跟着做动作，不离开主角。留在原地的三个旧我站在同一处，画下一个要出手的那个人，脚下一个钟面、三根针，各走各的，放完一个少一根针。等着时七成不透明；轮到谁出手，本人正好站在那儿，人形不画，只有钟面、脚下推开的那一圈和招式的光（306：原来往背后错开 18 像素，前摇和收尾还是叠成两个人）。
  - 打大飞弹的旧我（起步处、门边、圈的最左和最右）：摆着“大飞弹 `0.16`”那一格等，两手把杖举过头顶，一看就知道他要砸什么；放的时候照大飞弹抡下来。门边、圈边的不用等，举杖就砸。
  - 结账后脚下那一小圈：贴地的扁椭圆，奇术紫的细边，和判定一样大，边上十二个暗金小刻度往外弹，0.2 秒散掉；画在人物下面，不用预警红。
  - 完美格挡后开始记账的那个：头上马上挂出“账”字，身上颜色不变（他没有停住）。
  - 结束：从最远的开始，隔 0.1 秒一个，从脚往上散成碎纸片；原地没放完的旧我照旧放完。换房间、陨落时不演，当场没有。
- **终焉时刻（265）**：一眼要看成“全世界停了，只有我还在动”。
  - 收颜色：两掌合着时画面不变；0.30 秒两手一分开，颜色从画面四边往主角脚下收，像一圈水退下去，0.60 秒收到脚边，这一刻全停。收的时候敌人还在动，这 0.3 秒就是“要停了”的提示。
  - 褪成什么样：背景和地面只留一成半的本色，偏奇术紫的灰，**亮度不压**（元素天灾是暗一档，这一招是没了颜色，两样分得开）。这一层画在预警、人物、状态描边的下面：预警的填色和边线、霸体和无敌的描边、首领弱点的星光白，都照原来的颜色和亮度。界面不褪色。
  - 停住的：敌人整个人用时停那种奇术紫单色；飞在半空的子弹、石头、光圈也是，外面一圈深夜蓝，灰底上看得见。抬着手的停在抬手的姿势上，地上的预警填到哪里就停在哪里。背景里会动的（火苗、齿轮、滴下来的墨、灰）停在那一帧。没停的（停手说话的首领、正在进场的）照原来的颜色。
  - 有颜色的：主角、身后三个、原地的旧我、精灵，和主角这一边放出去的一切。亮度照平时，不因为底灰了就加亮；打中的白闪、顿帧照旧。
  - 要动了：最后 0.8 秒，停着的敌人和子弹左右抖 2 像素，十二截象牙白的短刻度从远处往主角脚边收一次（只是画法，272）。
  - 时间一动：所有的账同一刻砸下来（画法照“记账、结账”），整场顿 0.2 秒；顿完，颜色从主角脚下一圈冲回去，0.35 秒到画面边上，扫过谁，谁恢复本色。圈的前沿是十二截象牙白的短刻度往外飞，不画成连着的亮线（到了画面边上会只剩一段弧），也不闪全屏白光。
- 同屏太多时先合并画面，不砍数量：同一次连锁里的光点画成一束；线超过 6 条时合并亮芯；旧我同时超过 8 个时只画最近的 8 个（伤害照算；272 从 12 降下来）。
- 每帧画布调用照旧 95 分位 ≤ 1500（`draw188` 加魔法师三派）。

**你的影子学魔法师的招**（M9）：影子照旧是主角的剪影放大（没转职是长袍加脑后的兜帽，转职以后照这一派），手里是一根夜墨的长杖，约 110 像素，杖头一颗冷青的裂开的水晶。横扫是抡杖尾。火、冰、雷、精灵、井都是夜墨身、冷青边，不用灯火橙、麦黄、翠绿、奇术紫，也不用星光白金；靠形状认：火是往上舔的尖，冰是直的棱，雷是折线，井是往里转的圈。影子没有水晶亮满、没有反应、没有线、没有旧我（那几样是主角自己的）。

- 落地（270，`render/shadowStaffs.ts`）：手握在杖的三分之一处，杖头在身前约 85 像素，身后露出一截；横扫和气浪倒过来，杖尾朝前。火球是一颗墨球，五条弯火舌往后舔，长短不齐，尖都往上翘，里头几道亮火苗，不画圆的高光（272：直尖像彗星，圆芯像眼睛）；冰锥是三根贴地飞的长锥，尖朝前，一前两后，地上留几道浅痕（272：立着的直棱留给冰墙）；雷击是从画面顶上劈下来的一道粗折线，雷云是一整条压低的云，折线细一号；冰墙是一根根高直棱，出来以前地上先冒小尖；火雨是三颗拖着尖的墨球，落地窜起一丛火；扫光是一道和判定一样宽、里面有光往前跑的平光；空间切割是撕开的两道毛边，中间黑，漏几粒冷光，打完再用 0.35 秒合上、变淡（272）；引星是拖着直尾的四角星。
- 影手的五招都伸出一只手：火蜥蜴从贴地的手心爬出去（长身子、甩尾巴、背上一排火尖）；雷鸟折着飞下来啄，翅膀是两道折线；石魔像是两只从天上砸下来的石拳：四根指头、一个拇指、一道裂缝，手腕是几块没连上的小碎石（272，273 缩小、错开）；火蜥蜴、雷鸟、石魔像、引力井抬手时胳膊都从空洞下面伸出去（273）；共鸣爆发是一把贴着地绷紧、两头打着结的线，抬手时攥着线头的拳头压在腰前（离地约 35 像素），不挡胸口的空洞（272）；引力井是地上往里转的圈，最外圈就是拽得到的范围。
- 冰狼：影子伏低，胸前罩着一只墨做的狼头（抬手时压在腰前，露出胸口的空洞，扑出去才抬起来，272），扑过去身后一步一道爪痕，三条往后划的短冰痕，不立起来（272）。手上放招的五招和跪下时，杖头的水晶暗成夜墨。
- 地上画不画预警红（272，三个职业的招一样）：直线、落点、拽人的画；慢慢飞过来的（火球这一类）不画，看它飞；近身大范围的（大横斩、烟鞭、气浪、共鸣爆发、旋刃、排热冲击这一类）第一下不画，和别的首领一样，看抬手的姿势和胸口发白的空洞，所以抬手时手和兵器别盖住空洞。慢半拍的第二下，近身的也画：淡影子常被它自己挡住。

- **影子的喷火重画**（枪手那一招，227、229、242 的试玩都说像蓝云或者水囊）：不再画一团从枪口出来的东西，改成**地上一排窜起来的墨火苗**：枪口往下压，火苗从近到远一丛接一丛从地面冒出来，每丛三根尖往上舔、互相错开半拍，尽头那丛最高。判定一个数不变（身前 110、纵深 18），火苗铺满它。 枪口画成一只朝下张开的喇叭，口沿一圈冷青，只吐一条火舌（275：原来三道平行的青线像爪痕）。

## 刺客的技能特效（M10）

规矩照前三个职业：都是主角这一边的东西，星光白金做高光；影子用深靛加里侧一线暗一档的星光金（“主角的影子”那张卡），不用夜墨和冷青；毒用毒黄绿，沙用沙黄，麻痹用药紫，火和酸用灯火橙；陷阱用铁灰加猎绿的亮面；不画轮廓线。身体怎么动见“匕首的动作（M10）”，画的先后照“画面让路（M9）”。

| 技能 | 画什么 |
|---|---|
| 快刺、反撩、拧刀 | 刺是一根 14 像素的细亮线，一闪就没；撩是一道细弧；拧刀在敌人身上开一个小十字，往外扯时拖出几条短线 |
| 飞刀、拔刀 | 飞刀 5 像素，转着飞，后面一截布条；拔出来时每把一声、一道往回划的弧，几把合成一个数字，插得越多字越大（到 1.5 倍为止） |
| 愣一下 | 敌人头顶冒一个歪着的小问号（象牙白，6 像素），脸还朝着老地方，身子晃一晃。首领正在出招时不冒问号，免得像停手了（305） |
| 扫腿 | 贴地一整圈灰，灰里一道弧；被扫起来的敌人脚先离地 |
| 烟雾弹 | 一团石墙灰的烟，翻卷，六成不透明；主角在里面只剩眼睛两点光和红围巾一角；丢了主角的小怪头顶转一个小圈；预警的边线画在烟上面；主角脚下一圈暗金细线，找得到自己（305） |
| 甩刀 | 半空一把扇面打开，刀一把接一把落，落点一声声“笃” |
| 乱刺 | 面前一片密密的短亮点，中间那条线慢慢往前压；最后一下炸成一朵 |
| 影步 | 脚下的影子先窜出去，拉成一条线到敌人背后；人沉下去，再从那里站起来；中间留一条淡下去的深靛 |
| 锁链钩 | 铁灰的链子一节节看得见，钩尖一点星光金；拽人时链子绷直、抖；拽自己时脚下两道印；鸦羽 5 件拽过来的小怪画在大个子前面，主角又在小怪前面（305） |
| 影印 | 见“主角的影子”；换位时两头同时闪一下，像翻过一张牌；落地那一圈是鸦羽紫，不用金色，免得像首领的预警（305） |
| 缚链 | 链子在敌人之间拉成一条条弧，打一个，那一下顺着链子一节节亮过去，再落到别人身上；拴着五个以上又挤在一起时，只画锁和拉得开的链子（305） |
| 影分身 | 影子站着晃，敌人打它时它像纸一样歪一下；时间到了碎成纸片往下落 |
| 影杀 | 挨刀的敌人脚下先亮起鸦羽紫的半圈（0.24 秒里看得见会打到谁），背后同时站起影子，一刀从胸前穿出一截星光金；没有人背对着主角时，只打最近的一个，它朝主角那一侧亮半圈细线（305） |
| 毒层 | 敌人身上从脚往上染一层半透明的毒黄绿，贴着它自己的轮廓，首领的弱点不染，层数越多爬得越高；跳血的数字是毒黄绿的小字，几层合成一个；拔刀的那一刻，敌人身上往外溅一蓬毒黄绿，刀越多溅得越多（313） |
| 五瓣小花 | 敌人头顶一朵五瓣的小花，11×11（288 试玩：原来 9×9，1 倍下像一个黑方块）：中毒毒黄绿、致盲沙黄、灼烧灯火橙、麻痹药紫、流血血红，有哪种亮哪瓣，没有的是暗的；五瓣全亮时花转起来。毒牙的敌人用它代替一排图标。305b：描边只沿着亮的花瓣走，不再垫一整块深底；没有的那几瓣只留一个小点；花下面一根梗指着它是谁的。带异常的小怪超过五个时，只有引爆够得着、离主角最近的五个画花（一个都够不着时，就是最近的五个），其余画一排小点，有几种画几点，各带自己的深边（305d：原来垫一条深底，像小黑条）；首领一直画花。308：引爆以后余毒还在、身上又一种异常都没有时，花瓣和小点都不画，只留花茎和两片叶子，淡着（七成不透明），最后 1 秒一闪一闪；再挂上一种，照常开花。画谁不画谁，照上面五个和首领的规矩 |
| 蛇吻 | 一道弯的绿光窜出去，尽头两个并排的小牙印 |
| 撒沙 | 一扇沙黄的颗粒，扑到脸上；致盲的敌人眼睛那里一条横的沙 |
| 引爆 | 响指处一圈很小的波纹；半拍以后，敌人身上的颜色一齐往里一缩，再炸开，几种异常就几种颜色的碎片；数字一个，1.5 倍大，砸下来停 0.4 秒（和“重创”同一档）；一次炸到超过三个，碎片按三个人的份量分，每人少一点，潮水的绿圈和五味的五色环只画最近三个（305b） |
| 酸液瓶 | 瓶子碎开，一滩灯火橙偏绿的水，冒泡，六成不透明（295 试玩：再实会抢过敌人的预警圈）；敌人身上的甲片掉下来一块；甲片大一圈、飞得高一点，白闪过了还看得见（305b） |
| 麻痹针 | 一根 1 像素的药紫细线穿到头；麻痹的敌人隔一会儿抖一下，身上跳两粒药紫，胸前一道比身子宽的折线，像小闪电，药紫、中间一线星光白金（305d：原来三粒加一道小折线，像胸口一片紫点） |
| 撕裂 | 伤口左右撕开，一道比一道长；血红的点子里混着它身上有的那几种颜色；一刀打中超过三个，只给最近三个画整道伤口，其余只喷血点（305b） |
| 射箭、满弓 | 箭 9 像素，尾羽是红的；满弓的箭后面一圈气浪 |
| 狩猎标记 | 猎物脖子上系着一根红绳，绳头飘在身后；头顶一只小小的鹿角记号（猎绿的亮面）；首领被标记，弱点早亮的那 0.25 秒从暗金先跳到一半亮 |
| 捕兽夹、爆炸陷阱、营火 | 见“物件”；三十个陷阱同屏时，离主角 200 像素以外的只画一个剪影 |
| 箭扎深 | 身上的箭一起往里一沉，尾羽同时抖，爆出一圈短的星光金 |
| 箭雨 | 先看见地上几个小黑点，外面一道灰紫的边，再是一支支斜着扎下来的箭，箭杆粗一倍、后面拖一条金线（305c）；和敌人的落点预警分得开：没有红圈 |
| 蓄力射击 | 弓越弯，箭头上的光越大；松手是一条贯穿的亮线，两边的草往外倒；没拉满的线细、暗，外面没有那层金光（296） |
| 炸开的陷阱（296） | 一丛往外倒的灯火橙火舌，不是圆团；一圈 0.4 秒里推到边就没；三角的碎陶片翻着飞在火上面，烟；不留圈，和敌人的预警分得开。火边响过的陷阱，原地留一个淡影子，慢慢撑开，重新张好时几点火星、一声。营火管得到的陷阱，两头各亮一粒火星；管到多远，地上零星一圈余烬（305c） |
| 影缚 | 影子站到另一头，两个人之间地上一条很淡的深靛带子连着脚 |
| 影葬 | 画面先暗两档，只剩眼睛和敌人的弱点；每一波，敌人背后同时站起影子，几十道细线从身前穿出来；最后一波完了，灯从主角腰上亮回来 |
| 毒巢 | 绿雾绕着主角的膝盖转，走过的地方草尖发绿；异常传开时，一滴对应颜色的珠子划弧飞过去；每种颜色的头一颗外面一圈亮边，画在引爆的碎片上面（305b） |
| 瘟疫之潮 | 毒黄绿的雾从主角身后涌起来，两人高，一浪接一浪往前卷；浪头里翻着瓶子、羽毛和沙；浪过去，每个敌人头上的花都全亮了 |
| 围猎 | 陷阱腾空时牙张开，拖一截苔草，扑到身上“咔”一声；猎物脖子上的红绳绷直，指着最近的那只 |
| 终猎 | 弓拉到比人高一倍，箭尖的星光金把脸照亮；放出去是一道贯穿整屏的宽光带，沿路的陷阱一个接一个跳起来炸 |

- 同屏太多时先合并画面，不砍数量：五十层毒画成一种高度；陷阱、小夹子超过十二个时合成一笔画；影子同时超过六个时只画最近的六个（伤害照算）。
- 每帧画布调用照旧 95 分位 ≤ 1500（`draw188` 加刺客三派）。

**你的影子学刺客的招**（M10）：影子照旧是主角的剪影放大（没转职是短皮甲、围巾拉到鼻梁，转职以后照这一派），手里两把夜墨的匕首，刃各约 30 像素，胳膊伸直、上身探出去时刀尖到身前 84 像素（影匕的判定最远就到这里，画面要真的伸到）；猎人是一张约 110 像素的弓。它自己的大横斩要扫到 116，匕首够不着：影舞者、毒牙和没转职的从手腕甩出影链横抡，猎人抡弓，都画到 120。链子、沙、瓶子、夹子、箭都是夜墨身、冷青边，不用鸦羽紫、毒黄绿、猎绿，也不用星光白金；靠形状认：链子是一节节的环，沙是散开的点，瓶子碎成三角片，夹子是两排牙，箭有尾羽。影子没有背刺、没有毒层、没有标记（那几样是主角自己的）。主角是影舞者时，两边都有影子：主角的影子永远有红围巾、里侧那一线暗金，你的影子永远有眼睛。

- 落地（304，`render/shadowKnives.ts`）：匕首是一片薄刃，刃口一线冷青；两只手各一把，后面那只手压低、刀尖朝后。撒沙、酸液瓶、麻痹针、捕兽夹、爆炸陷阱用后面那只手：从肩膀长出来的同色像素胳膊，有手指，不描亮边，那时手里没有匕首；大横斩的链子是一环扣一环，末端一小截刀尖。猎人的弓平时竖在身前、不画弦（305c，斜在身上像两道条纹），射箭时才拉弦；近身的招把弓顺着胳膊伸出去、用弓梢的刀捅，也不画弦。影舞者的两只手腕各垂一截铁链，毒牙的刀弯成爪子，站着就分得开（305c）。大横斩的链子一环平一环侧，往下坠着。
- 扫腿起手身子压低，一条腿往后收；出腿是贴地的腿风，打中那一下前后两边都扫到，头跟着脚尖走，尾巴再收成半圈，后面一串灰，扫完腿还伸在前面 0.3 秒；乱刺是三把高低错开、带护手的匕首；锁链钩是两只往回弯的锚爪；缚链从手腕一路搭到地上，末端一颗坠子；撕裂是左右两组爪痕交叉。
- 甩刀三把一组斜着落下来，扎在地上还在抖；影步先沉成地上一摊墨，再从圈里站起来，落点先开一圈涟漪；影杀从那摊墨里先冒一小截尖，再捅到比人高。
- 蛇吻身后拖一条贴地扭动的蛇身，背上一排菱形的鳞；撒沙是散开的方点，没有边；酸液瓶是圆肚细颈的瓶子，落地碎成三角片；麻痹针是一根带尾羽的大针，后面拖几截断开的冷光。
- 捕兽夹张开着飞出去，落地时两排牙一合；箭雨的箭落地还插着；标记箭一人长，尾羽最好认；爆炸陷阱是一只箍了两道的矮罐子，放在圈里靠影子那边，不被主角挡住，引信上的冷光越闪越快；蓄力射击是一支贯穿全场的箭，箭杆和判定一样宽。

## 骑士的技能特效（M11）

规矩照前四个职业：都是主角这一边的东西，星光白金做高光；圣光的边用晨曦杏，锁链用镣铁蓝，龙火用灯火橙加白芯、龙红的边；不画轮廓线。冷青只在惩戒骑士的匣缝和夜罚者的眼睛里出现。身体怎么动见“剑盾的动作（M11）”，画的先后照“画面让路（M9）”。

| 技能 | 画什么 |
|---|---|
| 直劈、反削、盾砸 | 劈是一道短的竖光，削是一道平的细弧；盾砸在盾面前面压出一块扁扁的白气，撞上时气一碎 |
| 举盾、弹回去 | 挡住时盾面溅两三粒火星；完美举盾时一圈小波纹从盾心往外，弹回去的东西拖一道星光金，头尾掉了个个儿 |
| 还礼 | 灯笼里的光从盾上泼出去，像一瓢水，挡的越重泼得越大；数字和这一下合成一个，字大一档 |
| 冲锋 | 盾前面一弯推起来的灰；小怪贴在盾上往后仰；撞墙时墙上掉几块碎石 |
| 盾击 | 盾沿划一道往上的短光；落地晕着的敌人头上转两颗小星（暗金，不闪白） |
| 重锤 | 落地一圈扁的灰环，裂缝“咔咔”往前走，缝里一线星光金 |
| 横扫 | 三道宽弧，一道比一道高；地上的草、灰跟着打旋 |
| 审判之锤 | 敌人头上慢慢凝出一柄锤：先是锤头，再长出柄；地上一圈晨曦杏的影子标着落点（没有红圈，和敌人的分得开）；落地碎成光片 |
| 复苏、祈祷 | 每一拍一圈很小的光从膝下往外推；头顶后面一支支小烛亮起来，被打断时一口气全灭，冒三缕烟 |
| 圣光护盾 | 身上一层半透明的光壳，六角一片一片，挨打的那片亮一下；快没了时只剩几片；碎的时候往外炸开 |
| 圣域、光路 | 见“物件” |
| 三阶的那道光 | 每一下打中，伤口上再闪一道竖着的细光，晚 0.05 秒；和伤害数字合在一起 |
| 罪状 | 敌人头上五格小锁，5×5 一格，记上哪条，哪格扣上、亮成那条的颜色：虚弱布灰、破甲暗金、禁锢镣铁蓝、灼罪灯火橙、恐惧药紫偏灰；惩戒骑士的敌人用它代替一排图标 |
| 抽长夜 | 惩戒打中时，一缕墨色的烟从敌人身上抽出来（边上垫一圈灰蓝，不然暗房间里看不见），断断续续，飞进匣子，进缝的那一下冷青闪一点（冷青只在匣缝上出现）；罪状越多，烟越粗 |
| 破甲斩 | 斜光中间顿一下，甲片往两边崩 |
| 审讯锁链 | 三条镣铁蓝的链子，一节节看得见，尽头是小锁；拽人时绷直 |
| 焚罪 | 脚下先一圈封蜡似的印记，再窜起一柱火，罪状越多柱子越高 |
| 威压 | 踩下去一圈沉沉的暗波，匣缝里的光往外漏一下；发抖的小怪身子左右晃一像素 |
| 处刑 | 剑停在头顶时，剑刃上一格一格亮，几条罪状亮几格；落下来一道笔直的白线，地上一条细缝 |
| 开匣 | 匣盖弹开，往外喷一圈铁灰的烟和碎锁片 |
| 换形、龙火、五种样子 | 见“龙「火花」” |
| 龙息五种 | 喷火一柱往下；盾焰一扇往前，越久越长；钻地时地面拱起一条线，出来时石板飞开；俯冲一道斜的火尾；骑乘的龙息一大团往前滚 |
| 龙突五种 | 扑击是一道红影；龙盾击盾面推着一堵热浪；螺旋突刺一圈圈亮线套在路上；空中冲刺两道翼尖的细线；龙骑冲锋四只脚印在地上烧着 |
| 龙威五种 | 守护是一圈转着的火环，飞来的东西碰到就成灰；龙盾格挡是一人高的火墙；螺旋绞杀一个立着的火漩涡，人往里卷；振翼两股带火星的风；践踏一圈石板翘起来 |
| 行走圣坛 | 十二支小烛绕着脚下走，每一拍全亮一下 |
| 黎明降临 | 画面先静半拍，天顶一道竖缝亮开，光柱落在主角身上再往两边推；远处的墙头镀一层晨曦杏。只有光和云，天上不画圆的东西 |
| 宣判 | 地里升起来的链子在背后织成网，抄罪状时一把小锁沿着链子滑过去，扣到另一个头上 |
| 末日审判 | 画面顶上落下一把平头巨剑，剑身上一行行名字亮起来，插进地里时每个敌人头上的锁一起扣响 |
| 人龙一体 | 主角胸口的印记里透出橙光，头发梢带一点火；收尾五种照上面各形的样子放大一圈 |
| 真龙降临 | 见“真龙” |
| 被看准（所有职业） | 主角脚边一圈细细的冷青刻痕，半径 40、压扁到 0.35，**圈多大，就要走出多大**；站得越久，里面多出一圈圈往里收的靶环，刻得越深；按着方向键走时圈**留在原地**，走出去、跳、翻滚的那一刻整圈断开，碎成几截散掉；普攻、技能带着人往前冲，或者被打飞时，圈**贴在脚下跟着人走**，一看就知道没甩掉。画在地上，压在预警下面，不是描边；四秒以前什么都没有 |

- 同屏太多时先合并画面，不砍数量：罪状的小锁超过五个敌人时，只给最近的五个画全，其余画一粒镣铁蓝的点（照 305b 的五瓣小花）；火苗按敌人合成一簇。
- 每帧画布调用照旧 95 分位 ≤ 1500（`draw188` 加骑士三派，龙骑士五种样子各一个场景）。

**你的影子学骑士的招**（M11）：影子照旧是主角的剪影放大（没转职是圆盾和单手剑，转职以后照这一派）。左手一面夜墨的圆盾，盾沿伸出去到身前 96 像素（影盾的判定最远就到这里）；右手的影剑沿用原来那把。它自己的大横斩照旧用影剑，画到 120，不用另想。龙骑士学来的三招，从背后探出一只夜墨的龙头（影龙，伸到 150），两点冷青的眼睛，左角也缺一个尖。锁链用影链（刺客那一条，链头换成一把方锁）；龙威两只龙头一左一右贴着地扫出去，画到前后各 110。都是夜墨身、冷青边，不用晨曦杏、镣铁蓝、龙红，也不用星光白金：靠形状认，锤子是方头，锁是方的，火是往上舔的尖。影子没有还礼、圣能、罪匣和换形（那几样是主角自己的）。

## 套装和史诗的特效（M5 起）

都是主角这一边的东西：照“剑士分支的技能特效”的规矩（可以用星光白金做高光，不用冷青和夜墨，不画轮廓线）。改技能本身的，画在那个技能原来的特效上；另外打出来的（`CLASS.md` 叫“跟出来的伤害”）各有自己的样子，一眼和技能本身分得开。

| 来源 | 画什么 |
|---|---|
| 巡夜者 5 件（坠星斩） | 落地以后每再按一次：主角原地再跺一下剑（剑尖往地上一戳），落点炸开一圈白金冲击环，贴着地面往外扩（椭圆，第一圈半径 110、第二圈 150），扩到头散成一圈星屑；环的边比坠星斩原来的冲击波亮一档 |
| 灰烬 5 件（旋刃） | 转的时候脚下拖一串灰白的灰烬（象牙白和石墙灰的小点），人照走路的样子移动；转完一圈灰烬往里卷，把敌人吸过来，再斩一刀，刀光比旋刃的宽一圈 |
| 黄铜 5 件（弧光斩） | 三道白金弧光呈扇形飞出（中间一道直飞，两道往纵深两边斜开）；打中第一个敌人时炸开一团黄铜色 `#c9a24a` 的火花，带几片小齿轮的碎片 |
| 晨曦 5 件（挑天斩） | 主角身前升起一道白金光柱（宽 56，从地面往上 0.15 秒升到约 90 像素高），柱子周围先有一圈往里收的光纹（被拽的敌人跟着滑），然后柱子一亮，敌人一起被挑上天 |
| 血誓部 2、3 件（暴走） | 再开暴走时照旧一吼一圈血红冲击纹；身上的血红蒸汽每多一层浓一档；增益那一排暴走的狼嘴图标右边写层数（“×{层数}”，血红小字） |
| 血誓部 5 件 | 被链着的敌人身上，和主角一样冒几缕血红蒸汽，头顶挂破甲的碎盾图标 |
| 狼牙 2、3 件（鲜血链接） | 每秒一颗血红光点沿血线从敌人跑回主角胸口（和转嫁的方向相反）；连三个时，主角胸口拉出三条血线 |
| 守墓人 2 件（降灵） | 阵被吸之前先往上喷一道幽蓝白的光柱（比镇魂斩的矮一半），再缩成一团光飞进主角脚下 |
| 守墓人 5 件 | 场上的阵一起喷光、一起缩成光团飞向主角；附身的样子几种叠着画（冰霜、火苗、毒泡同时有） |
| 剑冢 2 件 | 就是原来“剑灵附体”的样子：左臂符文一亮，一道半透明的幽蓝白剑影跟着斩出去，比剑长一截 |
| 剑冢 3 件 | 吸阵时不画附身的样子；剑上缠一圈幽蓝白的魂火，吸几个阵缠几圈（超过 3 圈画 3 圈，增益那一排写“×{层数}”），放出剑术技能时魂火顺着刀光甩出去 |
| 剑术院 5 件（拔刀术） | 出刀以后主角身上留一道很淡的白金残影 0.6 秒（能斩回来的提示）；斩回来时化成一道往回走的白金细线，斩痕和第一刀交叉成一个 X |
| 白冠 3 件 | 换剑以后 5 秒里，手里兵器的刀光边上多一层上一把兵器的影子（巨剑的宽弧、太刀的细线、双刀的交叉、光剑的光刃），淡淡的，5 秒后散掉；剑圣那一排兵器名后面小一号写上一把的名字 |
| 流星雨 | 收招时，身前一把接一把落下 5 把白金细剑（像星星拖着短尾巴，从画面上方斜着落下），落地插一下就散成星屑，地上闪一小圈 |
| 雷鸣 | 拔刀术蓄满闭合闪一下的同时，一道象牙白 `#efe3c8` 的竖雷从画面上方劈在最近的敌人头上（亮 3 帧，不一闪一闪，免得像弱点闪烁），地上炸开一圈同色的细电弧；挨雷的敌人头上挂雷印的图标（见“异常状态”）。雷和电弧都落在敌人身上，所以不用星光白金 |
| 回旋 | 收招时主角身边留下一道短短的白金弧形剑光（像一小截弧光斩，两头画钝，不画成两头尖的弯钩，免得看着像天上的东西），绕着主角转（椭圆轨道，半径 46），转三圈以后散成光点；几道同时转时各自错开 |
| 破绽 | 打断成功时，手里乌黑的剑整把亮一下星光白；被打断的那个身上一道又粗又长的白金斩痕（停 0.2 秒），再以它为中心炸开一圈白金冲击环 |
| 饮血者 | 每回三次血，主角身边炸开一圈血红的血浪（从脚下往外推的一圈，边上溅血点） |
| 饿狼 | 夺血的血红手形光一下分成三只，各抓一个；三股血线一起流进主角胸口 |
| 镇魂的小亡灵 | 见下面的卡 |
| 不眠 | 骑士身上的魂火比平时亮一档、不会变淡；降灵时每名骑士举起断剑往下一劈，场上每个阵同时往上喷一道矮的幽蓝白光柱（阵不碎） |
| 千刃 | 剑气出手时分成三道，中间一道照原来，两道往纵深两边斜开；三道的样子都照手里的兵器 |
| 剑匣 | 换剑以后的第一招打中时，剑柄里弹出一把白金小剑刺向那个敌人（样子照剑域的飞剑，按手里的兵器） |

枪手的（M8）：

| 来源 | 画什么 |
|---|---|
| 巡夜者 5 件（手雷） | 炸开以后蹦出三颗拇指大的小雷，先在原地挤作一堆弹一下，再拖着火星往两边滚，滚完在原地冒火星，各炸一小团；被子弹打中的那颗先闪一圈星光白再炸，子弹穿过去接着打下一颗（229） |
| 灰烬 5 件（快枪） | 朝前扇着击锤走，出手以后不转身：倒退时脚往后迈，身子和枪口照旧朝前（229）；灰白的灰拖在走过来的那一边；最后一发打出一圈往里收的灰，把敌人卷过来 |
| 黄铜 5 件（散弹） | 枪口喷出三团黄铜色的火球，成扇形，打中炸出几片小齿轮 |
| 晨曦 5 件（上踢） | 照剑士那一根光柱，从踢起来的脚尖往上升 |
| 攻城营 2、3 件 | 加特林转身时脚下磨出一圈火星；燃烧弹的子弹束从星光金变灯火橙 |
| 攻城营 5 件（烧红） | 整套铁甲从散热口往外红透，四秒里越来越暗，最后一冷、全身一层灰；热量条变成一条晃眼的灯火橙 |
| 炮匠 2、3 件 | 第二发炮口还冒着上一发的烟；炮弹落地弹起，划一道矮弧，再炸一次 |
| 发条工坊 5 件 | 炸开的烟里翻着跟头掉出两个小发条兵，落地就跑 |
| 钥匙串 2、3 件 | 滚过去时身后甩出一串钥匙的弧光，碰到的机械一起转钥匙；炮台的三脚架站起来走 |
| 荒野 3、5 件 | 换弹时枪口自己喷一下新颜色的火；枪舞的火环换一次弹换一次颜色 |
| 赌徒 2、3 件 | 装满时弹巢里有一颗星光金的；瞄满打倒敌人时，空中转着落下一枚筹码 |
| 礼花 | 五朵小礼花一颗接一颗在身前炸开，围巾红、暗金、象牙白，每朵半径约 22；不像首领的弱点，不闪白 |
| 惊雷 | 照剑士「雷鸣」的雷，从画面顶上劈在手雷炸开的地方 |
| 流萤 | 一颗亮着的子弹拖着星光金的细尾绕着转，三圈以后像火星一样灭掉 |
| 冷枪 | 照「破绽」的画法，亮的是整把枪，斩痕换成一个贯穿的弹孔 |
| 焚城 | 火舌扫过的地面留一条 6 像素高的火线，火苗前后两排、一格进一格退地错开，连成一条宽带（229），慢慢矮下去 |
| 闷雷 | 放汽以后枪身侧面的表盘打满，下一发炮口先闷一下、再炸开一大团 |
| 蜂后 | 每放一台机械，枪口飞出两只更小的旋翼蜂：黑黄条纹，桨离开身子转，尾巴一根针（222） |
| 发条心 | 枪柄的小窗亮一下，机械们跟着抖一抖，每台头上蹦起一颗小齿轮心，再打一轮（222） |
| 六响 | 第六发是一颗人头大的星光金子弹，拖一条横贯画面的尾 |
| 回头客 | 子弹飞到头打个转，拖着暗金的弧飞回来，回到手边消失 |

魔法师的（M9）：

| 来源 | 画什么 |
|---|---|
| 巡夜者 5 件（引星） | 按住时星屑悬在头顶，从拳头大长到水桶大，拽着它的一根光绳绷在手里抖；落点的细环跟着方向键挪、越来越宽；松手，绳子断，砸下来的环比原来厚一倍 |
| 灰烬 5 件（扫光） | 光绕着主角转一整圈，像灯塔：转到身后时画在人后面、窄而暗，转到身前时画在人前面、宽而亮；刚扫到每个敌人的那一下有很短的顿帧，后面几下不顿（275）；地上拖一圈灰白的灰，最后往里一卷 |
| 黄铜 5 件（闪现） | 路上留下三团黄铜色的火球，一团比一团大；起点那团闪完 0.12 秒才炸，后两团各隔 0.15 秒，溅小齿轮（275） |
| 晨曦 5 件（气浪） | 照剑士那一根光柱，从杖尾撩起的地方往上升 |
| 天气房 3、5 件 | 反应炸开时外面多一圈淡一档的环；墙被火打中，整排冰柱同时变白、化成一片翻滚的热汽，往敌人那一侧铺开；被雷打中，冰柱一根接一根往两边崩，不排成一列（272） |
| 三色 2、3 件 | 多出来的两道雷细一半；连锁越往后，光点越大、颜色越实，敌人身上套的一圈也越大越粗（272） |
| 三相 | 第三个元素技能的边上多缠两圈细边，三种颜色拧在一起（火雨每一颗都缠着）；杖头三根小枝一起亮；战斗里的装备一排，这一格星下面三个小点，攒到第几个亮几个（272） |
| 避雷针 | 敌人头上斜插一根 12 像素的铁针，麦黄的尖；落雷时针先亮，再从头顶上方不远处引下一道短的细电，针尖迸一圈小刺（272：和从画面顶上劈下来的雷击分得开） |
| 立约人 2、5 件 | 精灵脖子上多一圈草绳；三只凑近、转一圈，合成一只大的（见“精灵”） |
| 音叉 2、3 件 | 线的亮芯多一层细抖；被缠住的小怪脚踝上绕两圈绿线，被拖着走，脚下两道印 |
| 共鸣宝珠 | 线宽一倍，里面流着小光点；交叉的地方一颗绿色的小结，炸开时像拨了一下弦 |
| 引路灯 | 光精灵坐在肩头，线每扫中一下它亮一点，攒满了跳起来，几点光落进胸口 |
| 钟楼 3、5 件 | 旧我实一档（五成 → 六成五）；法术从门里出来分成两道，边上各带一小段刻度 |
| 怀表 2、3 件 | 账旁边多一圈走得慢的秒针；逆转以后脚下留三秒的脚印，再按一次，脚印往前亮过去 |
| 倒悬沙漏 | 逆转以后，下一个技能的键外圈有几粒暗一档的砂慢慢往上流，各个键不同步（272：原来太吵）；放出去砂停住 |
| 回音 | 大飞弹后面紧跟着一颗同样圆、淡一格的影子（象牙白带紫边）；亮满时放的招，旧我比平时实、边上双线 |
| 星尘 | 五片星屑一片接一片从杖头洒出去，落地各亮一下；比流星雨轻，没有剑形 |
| 晴雷 | 照剑士「雷鸣」的雷，从画面顶上劈在星屑砸下来的地方 |
| 行星 | 一颗带环的小石头绕着主角转三圈，石头自己也在转，三圈以后碎成砂 |
| 哑钟 | 照「破绽」的画法：亮的是整口黑钟，同时一声闷钟；斩痕换成一圈往外荡的钟形波纹 |

**镇魂的小亡灵**（灵阵师的史诗「镇魂」，每放一个法阵从阵里站起来一个，约 20 高，只在 5 秒里出现；不挨打，不画任何描边）
- 三点：半透明的幽蓝白小骷髅骑士，只有上半身，下面化成雾接在阵里冒出来；头盔里一点魂火；手里一把短剑。
- 其余：从法阵中心往上冒出来，跟着主角飘，出手时短剑拖一道小小的幽蓝白弧；5 秒到了缩回成一团魂火散掉。比亡灵骑士小一半，没有马、没有长剑。
- 配色：幽蓝白 `#bcd7ff`、深靛的阴影；不用冷青，不用星光白金。
- EN：`small translucent pale ghost-blue skeletal knight, upper body only, rising out of a glowing rune circle as mist, a spirit flame in the helm, a short sword`

刺客的（M10）：

| 来源 | 画什么 |
|---|---|
| 巡夜者 5 件（甩刀） | 八把刀一排排插在地上，柄上的布条在飘；再按一次，全部拔地而起，拖着弧线往回飞，像一群鸟回来 |
| 灰烬 5 件（乱刺） | 人绕着敌人转，留下一圈灰和三四个淡影（他自己的剪影，深靛提亮一档）；最后一下灰往里一卷 |
| 黄铜 5 件（烟雾弹） | 三颗冒铜烟的小球滚出去，一颗接一颗炸，烟里是亮的铜屑；烟偏铜色，比平时淡一半，三团叠起来也看得见里面的敌人；铜屑只用黄铜色和金色，不用星光白（那是他的眼光）；他自己脚下一圈细金线（291） |
| 晨曦 5 件（扫腿） | 照剑士那一根光柱，从扫出来的那一圈里往上升 |
| 鸦羽 3、5 件 | 背刺的十字旁边多落一片黑羽；钩子分成一排，拽过来的敌人像陀螺一样被拧过去半圈 |
| 断链 2、3 件 | 链子粗一档，分过去的那一下更亮；两个影印一深一浅，要跳的那个外面一圈细的鸦羽紫 |
| 影之牙 | 背刺以后慢半拍，一道深靛的同样的刺从同一个地方穿出来 |
| 无灯巷 | 倒下的敌人脚底留一摊影印，匕首柄上的小灯亮一下 |
| 蛇医 3、5 件 | 毒雾铺宽一圈，和毒沼一样大；毒沼见“物件”，引爆时整滩往上掀，像掀开一张绿布 |
| 五味 2、3 件 | 碎片外面多一圈五色的环，五段各一色、连成一整圈（碎片也是这五色，断开的就混在一起，301）；五瓣花灭了又一瓣一瓣亮回来 |
| 蝎尾 | 第五下的刺是一个钩形的弧，缺的那一瓣当场亮 |
| 药罐子 | 几颗不同颜色的珠子从敌人身上弹出来，划弧，砸中谁，谁头上亮一瓣；一群人一起弹时，每种颜色只有一颗是带亮边的大珠子，其余是小粒（305b） |
| 灰林猎人 3、5 件 | 夹子外面紧贴着多一道带齿的铁箍；每支箭落地的地方弹开一只 8 像素的小夹子，合上以后夹在敌人脚上直到松开（309） |
| 诱饵 2、3 件 | 主角走路时手腕上一粒铃铛轻轻闪；踢出去的陷阱贴着地打转飞，像踢一只罐头 |
| 追星 | 三支箭分开又合拢，各拖一条细的星光金尾巴 |
| 罗网 | 夹子一合，一张灰白的网从两边弹起来罩下去，网里的敌人缩成一团 |
| 星钉 | 五根四棱的光钉一根接一根从半空钉进地里，“笃笃笃”，半秒后散成砂；钉帽是平的，没有护手和柄，免得像剑（292） |
| 旱雷 | 照剑士「雷鸣」的雷，劈在甩刀落下来的那一片里、离正中最近的敌人身上；没人就劈在正中的地上（292） |
| 燕子 | 一把分叉的小飞刀绕着主角飞三圈，拐弯时翅膀一侧 |
| 袖里刀 | 照「破绽」的画法：小臂上那条刃整条亮一下，斩痕换成一个很细的叉 |

骑士的（M11）：

| 来源 | 画什么 |
|---|---|
| 巡夜者 5 件（重锤） | 每再按一次，裂缝里往前窜出一段白金的光，一段比一段高，像点燃的导火线 |
| 灰烬 5 件（横扫） | 人一路转过去，灰拖成一条；最后灰往里一卷，再墩一下盾 |
| 黄铜 5 件（冲锋） | 盾面上三只小火药桶，撞一次炸一只，黄铜色的火花带齿轮片；人被顶得一颠，接着往前撞 |
| 晨曦 5 件（盾击） | 照剑士那一根光柱，从盾沿往上升 |
| 晨祷 5 件 | 第三支小烛亮起来的同时，光壳从脚底合上 |
| 烛台 2、3 件 | 小烛淡得慢一半；多出来的血变成一圈烛泪似的光滴往外甩 |
| 铁律 3、5 件 | 头上的小锁多一道铁边；处刑的长缝里一格格亮，走到谁脚下谁挨 |
| 判词 2、3 件 | 罪火的芯多一层；化身时一枚封蜡大印“啪”地盖在地上，圈里的人头上扣两把锁 |
| 红鳞 3、5 件 | 火苗高一截；举盾挡住那一下，盾顶的龙头叼住一团火，下一次龙突带着它去、再带着它回来 |
| 缰绳 2、3 件 | 跑起来后面两道长一点的风线；换形后手腕上的铃铛亮着，亮着放的那一招铃铛响一声 |
| 星雹 | 五颗带坑的光雹子一颗接一颗砸下来，落地弹一下再碎 |
| 滚雷 | 照剑士「雷鸣」的雷，劈在重锤落地的地方，雷脚往外滚两圈 |
| 回力盾 | 一面小盾绕着主角飞三圈，盾面一正一反地闪 |
| 缺口 | 照「破绽」的画法：盾上断口整条亮一下，斩痕换成一道盾沿的印 |
| 曙光 | 每亮一支小烛，身边落一道手臂粗的光柱，像从云缝里漏下来的 |
| 晨钟 | 盾上的钟舌撞一下，一圈暗金的波纹贴着地往外推 |
| 判罪 | 普攻打中以后，敌人头上几把锁依次“咔”地震一下，一把一道短的横光 |
| 空匣子 | 变回来的一瞬，铁片翅膀整个炸开，碎栅栏往外飞 |
| 龙牙 | 换形的那团火里弹出一颗牙，拖着火尾转着飞 |
| 火种 | 敌人身上的火苗“砰”地鼓成一个火球再散开 |

## 残光的特效（M5.5，巡井）

残光是主角自己的光：照“剑士分支的技能特效”的规矩（可以用星光白金，不用冷青和夜墨，不画轮廓线）。残光打出来的都是“跟出来的伤害”，各有自己的样子，和技能本身、套装、史诗分得开：通用的残光一律是星光金的碎光（像星屑），分支的用这一派的颜色。记号是残光碎片里和 HUD 那一排里画的 3×3 小图。

| 残光 | 记号（颜色） | 画什么 |
|---|---|---|
| 星尾 | 一颗小星拖一道尾（星光金） | 后跳、翻滚起步的地方留下一颗星屑（3×3，一闪一闪），0.5 秒后炸成一圈星光金的碎光（半径 50，贴地的椭圆） |
| 追光 | 向右的箭头（星光金） | 重劈打中时，从刀尖往前飞出一道短短的星光金剑光（约 24 宽，比弧光斩细一半，拖一截尾），穿过敌人。M6 起从主角身后 20 像素起飞，掠过主角再往前，贴在身上的敌人也扫得到 |
| 迸光 | 四道放射线（星光金） | 敌人被打倒的那一刻，它脚下炸开一圈星光金的碎光（半径 60）；活人照旧跪地认输、化成尘土，光是从地上炸开的，不是从人身上 |
| 重落 | 向下的箭头加一道横线（星光金） | 落地那一刻脚下砸出一圈星光金的冲击纹（半径 70，贴地往外扩）；空中斩以后落地的那一圈粗一档 |
| 回锋 | 一面小盾加一道弧（星光金） | 完美格挡的碎光里，往前斩出一道星光白的长剑光（约 40 宽），飞 220 像素散成光点 |
| 碎星 | 一颗裂开的星（星光金） | 打断成功以后的 4 秒，技能栏的冷却遮罩上一层星光金的细闪，从上往下流；主角身上没有别的东西 |
| 连冲 | 两个并排的“>”（星光金，5×5，305） | 再冲的那两段，身后拖一串主角的星光金残影（三个，越后越淡）；动作照冲刺斩 |
| 连珠 | 一排三个点（星光金） | 连击数到了，主角身边炸开一圈星光金的碎光（半径 90），连击数字跳一下 |
| 放血 | 一滴血（血红） | 开暴走那一吼的同时，主角身上一股血红的雾往外一喷，血条一下缩下去（主角头顶一个合起来的“-{数}”自付数字） |
| 血债 | 一个链环（血红） | 血线断开的那一刻，断口在敌人身上炸开一团血红的血花，再往外推一圈血浪（半径 80） |
| 回阵 | 一个带箭头的圆圈（幽蓝白） | 被降灵吸走的阵化成的光团，2 秒后从主角胸口落回脚下，重新画出那个阵（照这种阵原来的颜色） |
| 阵眼 | 圆圈中间一个点（幽蓝白） | 放下法阵的那一刻，阵心往上喷一道矮的幽蓝白光柱（镇魂斩那道的一半高），再炸开一圈 |
| 剑鸣 | 两道斜线（星光白） | 换剑的那一刻，新兵器往前挥一下，射出一道这把兵器样子的剑光（巨剑宽、太刀细、双刀两道交叉、光剑裹着光刃）；飞多远和这把兵器的剑气斩一样，画得比剑气斩细一点、淡一档（M6 照 BACKLOG 154 做出来的样子改写，Q158 第 5 条） |
| 蓄锋 | 一只剑鞘（星光白） | 蓄满以后接着按住：剑鞘上每多攒一道就多亮一圈白金的小环（最多画三圈，超过照算）；出刀时多出来的几道剑光跟着第一道一起飞，一道比一道淡 |
| 余温（M8） | 一朵小火苗（灯火橙） | 排热冲击喷过的那一圈，地上留一环矮火，3 秒里慢慢熄；按纵深排，站在火里的人挡住后半圈（227） |
| 压膛（M8） | 一只裂开的表盘（灯火橙） | 过热那一下，散热口一起往外炸出一圈石墙灰的汽和灯火橙的火星（半径 90） |
| 备件（M8） | 一颗小齿轮（深黄铜 `#b06e30`，和通用的星光金分开） | 机械散架的地方弹出一颗转着的深黄铜齿轮（11 像素，中间一个洞，和弹壳的亮黄铜分开），落地还在转；走过去就吸进背包，机械技能的键一起亮一下（227） |
| 拧紧（M8） | 一把发条钥匙（深黄铜 `#b06e30`） | 滚过去的那台机械身上“咔”地亮一下，马上打一轮；正在打的，打完再亮一下、接着打（229） |
| 满膛（M8） | 六个点围成斜着的一圈（披风红） | 换弹以后的六发，每发旁边多一颗细一半的小子弹，斜着分开一点 |
| 回马枪（M8） | 一个向后的箭头（披风红） | 后跳在空中往前打三发，枪口火拖成一道弧 |
| 星火（M9） | 三个散开的小火点（麦黄） | 带着印的敌人倒下，身上那种颜色的光点蹦出来，划弧落到旁边的敌人身上 |
| 满堂彩（M9） | 三个叠着的小圆（麦黄） | 三种反应集齐，主角身边一圈三色的环炸开，像撒了把彩纸；数到第几种，记号上亮几个圆 |
| 余颤（M9） | 一根弯成波浪的线（翠绿） | 换位以后线粗一倍，一直抖，慢慢停下来 |
| 归巢（M9） | 一个朝下的箭头，两边底下各留一粒（翠绿；272：原来扎进圆圈，5×5 里像绿虫子） | 让位的精灵不淡掉，低头冲向敌人，撞上化成一团绿光 |
| 早到（M9） | 两个并排站着的人影：各一点头、一竖身子（奇术紫，272） | 旧我不等，在主角背后 24 像素站出来，跟着就放；出手时不换回原色（272：不然像两个主角） |
| 旧账（M9） | 一张折角的小纸（奇术紫） | 倒下的敌人头上，剩下的数字变成一张小纸片，飘到旁边那个头上，砸下去 |
| 错身（M10） | 两条交叉的短斜线，一实一虚（鸦羽紫） | 人滚过去以后，敌人背后站起半个影子补一刀，马上沉下去 |
| 借影（M10） | 一个朝下的半圆，底下三点（鸦羽紫） | 离开的地方，影子胀开成一朵深靛的花，里侧一线暗金 |
| 回味（M10） | 一滴往回钩的水珠（毒黄绿） | 炸完的敌人脚下，又往上爬三滴绿；小水滴的形状，颜色暗一档，只留一粒亮点（305d） |
| 脏招（M10） | 五个小点排成梅花，中间空着（毒黄绿） | 凑上一种，头顶的花那一瓣往外爆开，第五瓣炸得最大；画成一片大花瓣甩出去，不是一堆方块（305b） |
| 连环（M10） | 两个扣着的圆环（猎绿的亮面） | 第二只陷阱跳起来，跟着扑过去；踩响的那只和它之间扣着一串猎绿的圆环，0.45 秒（305c） |
| 散箭（M10） | 一支箭带三道岔（猎绿的亮面） | 倒下的猎物身上，箭往四面弹出去，尾羽划成几道红线 |
| 齐唱（M11） | 三根并排的竖线，中间高（晨曦杏） | 三支小烛一起往上一窜，身边推开一圈光 |
| 分灯（M11） | 一个点分出两条斜线，头上各一个点（晨曦杏） | 每一拍，从膝下飞出一粒烛火，划弧落到最近的敌人身上 |
| 连坐（M11） | 两个方块，中间一根横线连着（镣铁蓝） | 倒下的敌人头上几把锁弹出来，各飞向旁边一个人，扣上 |
| 收押（M11） | 四个朝里的小箭头（镣铁蓝） | 化身时链子往四面甩出去，一收，人全贴到身边 |
| 换鳞（M11） | 一片尖头朝下的鳞，中间一道竖线（龙鳞亮面） | 旧样子化成的火往外推成一圈，边上飞几片红鳞 |
| 喂饱（M11） | 一个张开的嘴，前面一个点（龙鳞亮面） | 倒下的敌人身上飘出一小团火，被火花一口吞了，它打个饱嗝冒一粒火星 |

## 特效

| 特效 | 画什么 |
|---|---|
| 点亮 | 白金色的火花炸开，颜色从被打中的地方涌回去，灰色的碎屑一片片剥落 |
| 打断 | 弱点由暗金变成星光白并闪烁；打断成功时迸出一团白金色的碎光，弹出“打断！”，固定在头顶 46 像素，高过那一摞伤害数字（242） |
| 夜雾 | 墨黑色、边缘发冷青色的雾，贴着地面爬，碰到的东西颜色变灰 |
| 夜雾（捞星，M5.5） | 照上一行的雾。每层的夜雾只剩 30 秒时，画面下沿的雾开始往上涨（30 秒涨到画面一半），上沿是一道冷青色的边，雾里的墙、地面和物件褪成灰（雾画在前摇预警、人物和描边的下面，状态提示照原样看得清，158 试玩改；被吞没时才盖住一切）；HUD 的“夜雾 {秒}”是冷青字，最后 10 秒字放大、轻轻跳。到 0：雾一下漫过整个画面（0.6 秒），雾里一根吊笼的绳子从画面上方垂下来缠住主角的腰，一绷，把人整个往上一提拽出画面；袋子（界面“下井的 HUD”里画的那只）从手里滑脱，沉进雾里，冒一串灰泡；接着画面切到井口：主角从吊笼里跌出来，落在井口的灯下，单膝着地，红围巾晃两下。整段不超过 2 秒（`STORY.md` 叙事铁律 4）。不用“陨落和重燃”的碎成火花、重新聚起来的画法（被吞没不是重燃） |
| 史诗掉落 | 一道金色光柱，柱顶有一颗四角星的影子，伴随一声清亮的星鸣。M5：光柱是史诗金 `#ffd23f` 往上渐淡（宽约 14，从地面一直通到画面顶），落地的那一刻整个画面慢下来约 0.3 秒（现实时间，0.3 倍速，玩家照常能动），柱子一直留到捡起来；装备在地上时外面一圈慢慢转的星光金小点。M5.5（M5 里程碑试玩：光柱细、被首领倒下的大字和数字盖住）：光柱宽 14 → 24，正中一道 4 像素的星光白芯；柱顶的四角星放大到 9 像素；落地那一刻地上炸开一圈史诗金的光环（半径 30，0.3 秒散开），整个画面闪一下星光白（2 帧、两成不透明度，和完美格挡同一种闪）；慢动作的那约 0.3 秒里，首领倒下的大字、合并的数字、“升级”这些字压到三成不透明度，给光柱让位，慢动作完了 0.2 秒恢复；慢动作倍速 0.3 → 0.2（时长仍是约 0.3 秒，`PILLARS.md` 要学的第 6 条）。史诗在画面外时（160）：那一侧的画面边上立一道 10 像素宽的史诗金竖光（从主角面板下面到地面），往画面里渐淡，半高处一颗四角星，下面一个指向外面的史诗金小箭头（不压摇杆和井灯的提示），走到看得见光柱为止 |
| 史诗掉落让位（M6） | 慢动作的约 0.3 秒里，回血的绿字和单个伤害数字也压到三成不透明度（M5.5 只让了首领大字、合并数字和“升级”），不堆在光柱中段 |
| 神器掉落（M5） | 一道神器粉 `#ff7ab8` 的细光柱（宽约 6、高约画面的一半），没有慢动作，一声轻一点的铃；柱子留到捡起来。M5.5：再细、再矮一档（宽 4、高约画面的三分之一，柱顶不画星），和史诗的金柱一眼分开 |
| 夜潮（M6，终幕） | 吸气：全场的雾和波纹往影子胸口流，空洞星光白闪烁，地上以影子为圆心画预警红，半径 1040，盖满整个场子（和判定同一个半径，影子靠墙时也一样），一圈圈细环往外走。吐出来：一圈贴地的墨浪（高 10 像素、边缘冷青，每秒 300 像素，画多高就打多高）从影子脚下推到墙，碰到的地面褪成灰。被灯挡下：浪在光柱前分成两股粗的绕过去，越往后越细（183）；影子被照得弯下腰，一只手臂从胸前抬起来、张开手掌挡在脸前，只有朝着灯的那一侧有一道灯火橙（183），空洞亮着星光白。吸气时被打断、有灯照上来的，也是这个挡眼弯腰的姿势，只是空洞不亮（已经打断过了，再打不出“打断！”）（171） |
| 慢半拍（M6，终幕） | 影子发怒以后，学来的招从前摇起，起手的地方就多一个更淡的影子（四成不透明度、只有冷青边）摆着同样的抬手姿势；第一下的判定全部结束后 0.6 秒，它把同一招再做一遍，做完散掉。淡影子和地上的预警从第一下的前摇起一直留到第二下，中间不灭；同一时间只有一个 |
| 影子学招（M6，终幕） | 影子放学来的招之前，头顶弹出技能名（冷青字，夜墨描边），身上闪过一格主角放这一招的姿势 |
| 影子的招，各有各的样子（183） | 都是夜墨身、冷青边，不用星光白金，判定一个数不变。裂空波（剑气斩一样，矮一半）：贴地的光带上立一道和影子一样高的竖月牙，画在人物后面，从剑飞到墙。轮斩：前摇里巨剑、太刀、双刀、光剑依次闪出来，出手时四道一起砍（带起的墨画在人物后面，不挡主角），前面两道、后面两道，不出身前 112、身后 90。拔刀术：身后一道又直又细的冷青线；饮血突进：身后一片散开的墨滴。四种圈炸开：冰魂一丛尖刺，炎魂三条墨色火舌，瘟魂一串鼓起来又破掉的泡，镇魂一把大剑直插进地里，都站半秒。暴走拽人的带子加宽、描两条边，箭头往影子那边走；放完歇着的几秒，弓着身子伏在剑上喘，剑尖抵着地面 |
| 《归天》（M6） | 主角化成一道星光沿着光柱往上走，围巾最后一个散开；天上的天洞从远到近一个个合上，每合上一个亮一颗星；最后画面正中亮起最大的一颗，底下落星镇的灯一盏盏熄掉（不是黑下来，是天亮了一点）。约 7 秒 |
| 《斩影》（M6） | 影子从胸口的空洞裂开，碎成一大片墨和冷青的碎片往下沉；画面往下落到落星镇的街，家家户户的门灯一盏盏点起来；天洞还在天上。主角单膝跪在街心，胸口的印记暗下去。约 7 秒 |
| 《新月》（M6） | 影子从那只手开始褪成银白色，一点点收成一弯月亮，升到落星镇的天上；月光照下来，夜雾退到镇外；全游戏第一次、也只有这里画月亮（弯的，银白 `#e6ecf5`，不是星光金）。主角站在街上抬头看，脚下有了一道影子。约 8 秒 |
| 陨落和重燃 | 主角碎成白金色的火花往上飘；在灯塔的灯火里重新聚起来，走出来 |
| 吸收星核 | 首领身上的星核飞出来，绕着主角转一圈，钻进胸口的印记 |
| 觉醒 | 身后炸开一颗巨大的四角星，配合各分支自己的特效。M4：镜湖里第一次觉醒时，光从主角胸口的印记溢出来冲上湖面，湖面倒影里的天洞边缘亮一圈，屏幕中间写“觉醒 · {觉醒技名}”（这一段演出约 3 秒）；之后在地下城里开觉醒只有四角星一闪加分支的特效（0.6 秒，白色描边表示这一下无敌） |
| 格挡（M4） | 按住：主角把剑横在身前，剑身一线白金光，身前一道很淡的白金弧（只在正面）；挡下一下时剑上迸几点火星、人往后滑一小段。完美格挡：剑上闪一下星光白，身前炸开一圈白金碎光，画面整体慢下来、边缘压暗一档 0.4 秒，头顶弹“格挡！”（星光金字）。刚按下的 0.2 秒照“状态提示”画白色描边。M5（M4 里程碑试玩：完美格挡的反馈偏克制）：碎光的圈放大一倍（半径 20 → 40，碎片多一倍、飞得远一倍），整个画面闪一下星光白（2 帧，不透明度两成），一声清脆的“叮”；觉醒状态里完美格挡时，“格挡！”换成这一派的颜色（血红、幽蓝白、星光白），反应画大一号：血星——从打你的那个敌人身上拉一条血线进血星，血星胀一下；统领——回敬的那一剑刀光大一圈、停 0.15 秒；剑域——两把飞剑拖长一倍的尾巴 |
| 血星（M4，血刃觉醒） | 头顶凝出一颗血红的星（直径从 6 像素起，血攒得越多越大，最大约 24 像素），慢慢转，往下滴血点；身上的血红蒸汽照暴走的画法。血光：血星朝目标射下一道血红的竖光，落地溅一圈血点，花掉的血越多光越粗。M5：血星下面一排血红小点（2×2，间隔 1），攒够几份（最大生命的一半一份）就几个点，就是血星坠会多几圈血浪；超过 6 个只画 6 个，右边写“×{份数}”（血红小字）；血星坠砸下去以后点清空 |
| 血星坠（M4，解放） | 血星落到主角身前，先放出一圈往里收的血红冲击纹把敌人拽过去（被拽的敌人身上拖出血线流进血星），然后炸开：一团血红的光，再一圈圈血浪往外推（几圈画几圈）；血星缩回最小，继续挂在头顶 |
| 统领降临（M4，灵阵师觉醒） | 主角身后地上画出一个大法阵（幽蓝白），亡骑统领骑着雾马从阵里升起来（见“亡骑统领沃伦”）。魂爆：统领举剑，整个画面闪一下幽蓝白，每个敌人身上冒一团带这个阵颜色的魂火（冰幽蓝白、炎灯火橙、瘟毒黄绿）。亡灵版本：统领身上照主角的动作挥一次，刀光是幽蓝白、比主角的大一圈 |
| 剑域（M4，剑圣觉醒） | 主角身边浮起一圈白金小剑（8 把，绕着转，样子跟着手里的兵器）。飞剑：从这一圈里飞出一把刺向被打中的敌人，刺中就散成光点（巨剑那种宽、太刀那种细长、双刀两把交叉、光剑那种裹着光刃）；一次飞出太多时几把画成一束 |
| 万剑齐发（M4，解放） | 剑圈往天上一收，屏幕上方亮起一排白金剑影，1.5 秒里轮着往下刺向每个敌人；把数多时几把画成一束（伤害照算） |
| 倒转（M4，赛勒斯） | 沙漏引擎整个翻过来，砂往上流，他身上的伤口一处处合上；被打断时沙漏卡住、砂撒一地。用星塔蓝和奇术紫，不用星光白 |
| 松绑（M5，玛格，刑台） | 处刑斩被打断、玛格松绑的那一刻：立柱上的锁链从中间崩开，三四截黑铁链子落到台上弹两下，溅几点灯火橙的火星；镜头往刑台那边推一下（见“界面”的镜头） |
| 升级（M3.5 起） | 主角脚下升起一圈白金色的光环（半径约 20，0.6 秒散开），身上闪一下星光，头顶弹出星光金的“升级”两个字；不打断动作，不锁操作 |
| 精英霸体（M2 起） | 精英怪前摇和出手时，轮廓画霸体的红黄交替描边（规格见 `docs/PILLARS.md`“状态提示”，和主角、首领共用同一个判断函数），头顶再冒一个小小的冷青盾形；霸体结束就一起消失 |
| 认输（活人，M2 起） | 跪下、武器掉在地上、两手举起；约 0.8 秒后化成一阵灰褐色的尘土散掉（不是星光、不是碎裂） |
| 星影碎裂（M2 起） | 见“首领”的星影卡：裂成夜墨和冷青碎片，一点白金光从裂缝透出后散掉 |
| 预警（M2 起） | 地上用预警红画出准确的范围：直线攻击是一条带子，落点是椭圆圈，大范围是整片填充；越接近生效越亮。画在地面层，人物盖在上面 |
| 对白气泡（M2 起） | 头顶一个深靛底、暗金边的小气泡，白字；尾巴指向说话的人；主角的气泡边框用星光金；落星镇里说话的人站在面板底下时，气泡贴着面板左边的空处，旁边画一个朝右的小箭头；字的左边都有说话人的头像，见“对话头像”（M6） |
| 法阵（灵阵师） | 地上一个发着幽蓝白光的圆形符文阵，阵里有一个半透明的亡灵 |
| 龙形切换（龙骑士） | 龙化成一团火焰，再在新的位置凝成新的形状 |
| 夜罚者变身（惩戒骑士） | 罪匣打开，冷青色的长夜涌出来包住骑士，长出翅膀 |
| 转职（M3 起） | 主角身上炸开一圈分支颜色的光，衣服和武器换成分支的样子（见“十五个分支的样子”） |
| 异常状态（M3 起） | 见下表。头顶一排 7×7 的小图标（最多 3 个），身上冒粒子。都不是描边：图标的轮廓用深夜蓝，冰块和锁链的边也不用纯白、红、黄 |

**异常状态的图标和粒子**（M3 起；PILLARS“状态提示”：异常状态不占描边）

| 状态 | 头顶图标 | 身上 | 颜色 |
|---|---|---|---|
| 减速 | 一个向下的箭头；M3.6 起减速分层（冰魂阵），图标右下角写层数（1 到 4，幽蓝白小字） | 脚下一圈淡淡的寒气，层数越多越浓 | 幽蓝白 `#bcd7ff` |
| 冰冻 | 雪花 | 全身罩一块半透明的冰块（填色，边缘是幽蓝白，不是描边） | 幽蓝白 |
| 束缚 | 一个锁链环 | 地上伸出的锁链缠着腿 | 幽蓝白 |
| 流血 | 血滴 | 往下滴的血红小点 | 血红 `#b3202a` |
| 灼烧 | 火苗 | 身上舔起几簇小火苗，芯子亮一点，背后垫一圈深夜蓝；高矮不齐，下宽上尖、左右舔，深色的底跟着火苗的形状走，个子越大簇越多，最多 14 簇（272）（271 改：原来的火星只有一两个像素，在橙色和深色的怪身上看不见） | 灯火橙 `#ff8a2a` |
| 中毒 | 气泡 | 冒出来的小泡 | 毒黄绿 `#b6e04a` |
| 破甲 | 一面裂开的盾 | 身上掉下几片碎片（M3.6 起破甲是“防御降低”，炎魂阵给） | 暗金 `#b08d57` |
| 鲜血链接（M3.6 起，挂在被连着的敌人身上） | 一滴血挂在一个链环上 | 连着主角的血线（见“剑士分支的技能特效”） | 血红 `#b3202a` |
| 雷印（M5，史诗「雷鸣」挂的） | 一道小小的折线闪电 | 身上偶尔爬过一道 1 像素的细电弧（同色） | 象牙白 `#efe3c8`（挂在敌人和首领身上 8 秒，照“颜色的规矩”不用星光白金，免得和首领弱点的闪烁混在一起；也不用纯白、纯黄） |
| 感电（M9，元素师的雷） | 一粒斜着的火花，两头带刺（271 改：原来是八根短刺的小圆点，和冰冻的雪花只差中间一点；雷印是折线，三样同时在也分得开） | 头发、衣角往外竖，隔一会儿抖一下；每另掉一次血，刺亮一下 | 麦黄 `#e6d98a` |
| 致盲（M10，刺客） | 一只眼睛，中间一条斜杠（沙黄） | 眼睛那里糊着一条横的沙，身子左右晃，脸不跟着主角转 | 沙黄 `#c8b28a` |
| 麻痹（M10，刺客） | 三道并排的小折线（药紫；和感电的火花分得开：一个是竖着三条，一个是斜的一粒） | 隔一会儿整个人抖一下，跳两粒药紫 | 药紫 `#c08ae0` |
| 虚弱（M11，惩戒骑士） | 一把往下弯的断剑，竖着画，断口朝下（布灰） | 手里的东西抬不高，出手时先往下坠一下 | 布灰 `#a8a49a` |
| 恐惧（M11，惩戒骑士） | 一张只有两个圆眼睛的脸（药紫偏灰） | 站着发抖，左右晃一像素，手抱着头；不跑 | `#a48fb8` |

持续伤害跳的小数字用同一个颜色，比普通伤害数字小一号。（M6，183d：流血的数字改用亮一档的血红 `#e04a52`（308 再亮一档，`#f2686c`：淡出时在夜空前还是看不清；代价、转嫁不变），右下垫 1 像素深靛的影子，和代价一样的办法——原来的血红在暗场景里看不清；图标和往下滴的血点照旧 `#b3202a`。）

**伤害数字的四种样子**（M3.5 起；PILLARS 手感清单：直接伤害、持续掉血、百分比掉血在画面上分得清。都不是描边）

| 怎么掉的血 | 画什么 |
|---|---|
| 直接伤害 | 照旧：主角打出的数字是黄 `#ffd23f`，暴击是橙 `#ff7a2a` 并大一号；怪物打主角的数字是红 `#ff4d4d` |
| 持续掉血 | 照上表：流血、灼烧、中毒各用自己的颜色，比直接伤害小一号 |
| 百分比掉血 | 象牙白 `#efe3c8`，和直接伤害一样大；数字左边贴一枚 5×5 的星光金小菱形（229；3×3 时像个加号，看成回血） |
| 代价和转嫁 | 主角自己付的生命：主角头顶一个血红 `#b3202a` 的小数字，前面带“-”；转给敌人的：敌人头顶血红的数字，和直接伤害一样大，没有暴击的样子。M3.6 起（BACKLOG 99，Q77 说血红在暗背景上看不清）：两种数字都改用亮一档的血红 `#e04a52`，右下垫 1 像素深靛 `#232a4a` 的影子（影子不是描边）；暴走每次流失的生命也用这个样子，但几跳合成一个数，每 0.5 秒弹一次 |
| 重创（M5.5，史诗「破绽」；QUESTIONS Q136 第 8 条） | 直接伤害的样子放大到 1.5 倍（暴击的话照暴击的橙），数字左边贴一道 6 像素的斜白金斩痕，停 0.6 秒再飘；和“打断！”同时出现时，“打断！”往上让 18 像素（放大的暴击数字半高 9 加“打断！”半高 6.5，再空出一点），暴击的“暴击”两个小字挪到数字下面 |
| 闪避 | 不是数字：主角头顶弹出“闪避”两个字，深靛描边的象牙白小字，往上飘 0.5 秒。M3.6 起（BACKLOG 99，Q78 说会被别的数字压住）：字和直接伤害的数字一样大，从主角头顶偏左 10 像素弹出 |
| 记账、结账（M9，奇术师） | 记着的时候不弹数字，敌人头顶一个奇术紫的“账”字加一个往上滚的数，深靛 1 像素影子；结清时变成一个直接伤害的数字，1.5 倍大，砸下来停 0.4 秒（和“重创”同一档，一次只弹一个） |
| 拔刀、扎深、引爆（M10，刺客） | 几把刀、几支箭、几种异常合成一个直接伤害的数字，插得越多字越大，到 1.5 倍为止；毒层跳的小数字几层合成一个，毒黄绿 |
| 背刺（M10，影舞者） | 照暴击的样子，左边多一个鸦羽紫的小斜杠（从背后来的记号），离数字 4 像素，颜色亮一档 `#d79ac8`（305：贴着像“/17”） |
| 链子传来的（305，影舞者） | 铁灰白 `#cfd6e2`，比直接伤害小一档，左边两节小链子；同一招的合成一个 |

**合并的数字（M5 起；M4 试玩：飞剑、魂爆的数字在敌人头上叠成一根柱子）**：主角自己的普攻和技能照旧每一下弹一个数。“一下打很多下”的来源——剑域的飞剑、统领（魂爆、亡灵版本、回敬）、亡灵骑士和小亡灵、套装和史诗“跟出来的伤害”（每个装备各算一个来源）——同一个来源 0.25 秒内又打中同一个敌人，不另弹一个数，而是加到刚才那个数上：数字跳一下变大，右边跟一个小一号的“×{次数}”（同一个颜色）；只要其中有一下暴击，整个数照暴击的样子画。持续掉血、百分比掉血、代价和转嫁照旧各自分开（它们的样子本来就不同）。枪手的百分比掉血（穿甲弹）是例外：同一个敌人身上只加进自己那一个数（242，双枪一下两发，不合并会糊成一团）。瘟疫之潮滚着的那几秒也是例外：同一个敌人身上，中毒、流血、灼烧各自累加成一个数，不写“×{次数}”（305b）。

## 界面

- 强调色用星光金；面板底色用夜空蓝和深靛；边框是铁艺花纹和尖拱。
- 生命条是红色，魔力条是蓝色。
- 图标的母题：星、灯笼、剑、盾。
- 标题字用粗重的衬线字形，带哥特式的装饰；“坠星”两个字里，“星”字的一点画成一颗拖着尾巴坠落的星。（做法见下面“标题的字（M6，183b）”。）
- **选职业（M3 起）**：五张竖卡排成一排（竖屏两排），深靛底、暗金铁艺边。剑士卡上画主角现在的样子；另外四张画三点的剪影（夜墨填充、暗金细边：枪手的宽檐帽和长风衣、魔法师的兜帽和法杖、刺客的兜帽和一对匕首、骑士的圆盾和长剑），下面写“后续版本”，整张卡压暗。
- **拜师面板（M3 起）**：三张横卡，左边一个约 40 像素的师父小像（照“导师和分支师父”的卡），右边分支名、师父、一句话、两个技能名；卡边用分支颜色的细线（血红、幽蓝白、白金）。M3.6 起右边写招牌技能名和一行被动名（被动名小一号），文字见 `STORY.md`“M3.6 用的文案”；转职面板的卡跟着一样改。
- **选择角色（M3 起）**：六张卡（电脑和横屏 3×2，竖屏 2×3），深靛底、暗金铁艺边，和选职业的卡同一套。有角色的卡左边画主角小像：就是游戏里的主角画法（主角的三点 + “五个基础职业的样子” + 转职后“M3 落地：剑士三个分支在 38 像素下怎么画”），站立姿势，不另画、不用新美术卡；转职的卡边加分支颜色的细线（同拜师面板：血红、幽蓝白、白金），没转职的只有暗金边。空卡不画人，只写“新建角色”，比有角色的卡暗一档。删除按钮小而靠角，不用星光白金。
- **转职面板（测试阶段，BACKLOG 79；M7 起只在 `?dev` 下出现）**：四张卡（没转职、血刃、灵阵师、剑圣），每张照“拜师面板”的卡的样子：左边约 40 像素的小像，右边文字，深靛底、暗金铁艺边。三派的卡画师父小像，卡边用分支颜色的细线（血红、幽蓝白、白金），和拜师面板一样。“没转职”卡左边画主角小像（同“选择角色”卡上的画法：游戏里的主角画法、站立姿势、没转职的剑士样子），边框只有暗金 `#b08d57`，不加分支色线。现在是哪一派，那张卡的按钮灰掉（压暗、不发光），其余按钮照普通面板按钮。电脑和横屏四张排一排，竖屏四张上下排。不新增美术卡。
- **分支的 HUD（M3 起，BACKLOG 81 改成不设上限）**：剑圣在生命条下面一排白金小剑，现在几层连斩就画几把，没有层就不画；灵阵师一排幽蓝白小圈，地上现在有几个法阵就画几个，没有就不画。两样都是超过 6 个时只画 6 个，后面写“×{个数}”（法阵）或“×{层数}”（连斩），文字见 `STORY.md`“分支的 HUD”，字用和这一排同样的颜色（小剑白金、小圈幽蓝白），系统字体，和小剑、小圈一样高。不再画熄灭的空位。血刃没有额外的 HUD，看画面四边的暗角；鼠标移到生命条上，右上角的信息框写血怒的效果，不加图标（BACKLOG 236）。左上角名字旁边写分支名。
- **经验条（M3.5 起）**：左上角名字旁边写“Lv {等级}”；生命条和魔力条下面一条 2 像素高的细条，底色深靛，填充星光金（主角的颜色），满了闪一下。手机竖屏和横屏同样位置，不和触屏按钮、首领血条重叠。
- **装备面板（M3.5 起）**：左边一块是九个栏位，围着一个主角小像排（和选择角色卡上的小像同一种画法）：左列武器、上装、下装、头盔、鞋子，右列手套、手镯、项链、戒指；每格画上面“装备图标”里的部位图标和品级色边，空格只画暗金细框。中间是属性：主属性四行，结果属性两列。右边是背包列表，顶上一排排序和筛选按钮；“新”是一枚星光金小点，“能穿”是一个暗金小勾，上锁的在图标左上角画一把小锁（暗金）；需求等级不够的整行压暗，等级数字用预警红以外的暗红（酒红 `#6e1a2a`）。竖屏改成上下三块：栏位、属性（可以收起）、背包。
- **蒂莉的糖摊（M3.5 起）**：和其他面板一样的深靛底、暗金铁艺边；标题旁画一个约 24 像素的蒂莉小像（照“落星镇的人”的卡：背着挂满糖袋和小灯的货架）；两栏“出售”“回购”做成两个页签。（M6 起这个小像换成“对话头像”，182。）
- **铁匠铺的分解栏（M3.5 起）**：强化面板加一个“分解”页签；标题旁画一个约 24 像素的布鲁诺小像；顶上一排五种材料的图标和数量。（M6 起这个小像换成“对话头像”，182。）
- **修炼场面板（M3 起；M7 起玩家看得到“木桩”、一键复位、“伤害统计”三块，“放怪”“主角”只在 `?dev` 下）**：和调参面板一样的简单 DOM 面板，夜空蓝底、暗金边，分“木桩”“放怪”“主角”“伤害统计”四块，可以收起；不追求好看，追求一眼找得到开关。
- **技能栏（M3.6 起，`CLASS.md`“技能栏”）**：电脑在画面右下角，两排各 7 格：上排 Q W E R T Y Alt，下排 A S D F G H Ctrl（Ctrl、Alt 两格比别的宽一半）。每格约 20×20 逻辑像素，深靛底、暗金细框；左上角一行小字写键名，中间写技能名的前两个字（照旧，不画技能图标）；冷却时格子从上往下盖一层半透明的夜空蓝，冷却数字缩小放在右下角（不压技能名，Q62）；会认错的几个写简称（剑气斩“气斩”、饮血突进“突进”，M4 起，`STORY.md`“技能栏上的简称”）；觉醒里觉醒技那一格写解放名的简称，格子边框换成这一派的颜色（血红、幽蓝白、白金），解放过以后压暗；消耗放在左下角（魔力蓝字、生命红字，照 BACKLOG 76）；空格子只画框，不写字。等级不够的格子压暗，角上写“Lv {等级}”（照 M3.5）。不压主角、首领血条和经验条。
- **手机的技能键（M3.6 起）**：14 格分两页，第一页是下排 A S D F G H Ctrl，第二页是上排 Q W E R T Y Alt；横屏围着攻击键排一圈 7 个，竖屏排在攻击键上方两行（上 4 下 3）；空格子不画，但位置不让给别的键。攻击键旁边一个小一圈的“翻页”键（深靛圆钮、暗金边，上面写字，右上角一个小点表示现在是第几页：第一页一个点，第二页两个点）。按钮上照旧写技能名的前两个字。M4 起（M3.6 试玩第三次报告）：冷却数字只写在按钮下沿外面一行小字（或者按钮右下角外侧），不压技能名和键名；冷却的遮罩照旧盖在按钮上。翻页键画的大小不变，点得到的范围至少 44×44 CSS 像素。
- **技能页（M3.6 起，K、落星镇“技能”、暂停菜单“技能”打开）**：和装备面板同一套深靛底、暗金铁艺边。上面一块是技能栏，和战斗里一样排成两排 14 格，但格子放大到约 40×40，空格子写“空”。下面一块按派别分组（通用、血刃、灵阵师、剑圣，现在这一派排在通用后面），每组一行行列技能名；本派那一组最后一行列被动名（小一号，不能拖）。学会了的照常亮；学会了、不在技能栏的名字后面一行小字；还没学会的整行压暗，后面写需要的等级和来源。拖着的技能跟着鼠标（手指）走，半透明；能放下的格子亮一圈暗金。最下面是固定键的动作（照 BACKLOG 82）。竖屏上下排，技能栏在上、列表在下，列表可以滚动，技能栏不滚。
- **换剑面板（M3.6 起，剑圣）**：主角头顶上方出现一个菱形排开的四格小面板（每格约 18×18，深靛圆底、暗金细边），上格巨剑、左格太刀、下格双刀、右格光剑；每格画那把兵器的小剪影，下面写兵器名，电脑在格子角上写 W、A、S、D；手里那一把的格子压暗。面板开着时画面整体压暗一档、四边加深靛暗角，表示时间慢了。手机直接点格子。名字下面再写一句特色，小半档亮度（BACKLOG 235）；按住方向或鼠标停着的那一格边框亮一档，它的效果写在右上角的信息框里（位置照技能信息），松开方向或点一下才换上。M4 起（M3.6 试玩：手机上格子太小、互相压住）：画出来的格子不变，手机上每格点得到的范围放大到至少 44×44 CSS 像素，四格按方向分开（点在上半边算上格、左半边算左格……），不重叠。
- **主角身上的增益（M3.6 起）**：生命条下面（剑圣的小剑、灵阵师的小圈那一排的右边）一排 7×7 的小图标，图标右边写剩余秒数（整数）；轮廓深夜蓝，不用纯白、红、黄。暴走：一张张开的血红狼嘴；夺血的力量：一滴血红的血，上面一个小向上箭头；降灵：一张半透明的小亡灵脸，冰是幽蓝白带雪花、炎是灯火橙带火苗、瘟是毒黄绿带小泡。剑圣在小剑那一排的左边写手里的兵器名（白金小字，系统字体）。觉醒（M4）：这一排最左边一个大一号（9×9）的图标，右边写剩余秒数：血星是一颗血红的小星，统领降临是一顶带盔缨的幽蓝白头盔，剑域是一圈白金小剑；能解放时图标外面一圈分支颜色的光点闪，解放过以后不闪。鼠标移到生命条下面这几排的任何一样上，右上角的信息框写它的效果，移开就收（BACKLOG 236，文字见 `STORY.md`“状态的提示”）。
- **选地下城（M4 起）**：十座地下城分两组，每组上面一行小标题（第一章《落星边境》、第二章《冬至》，暗金字）；第二章那一组在第一章结尾以后才出现。锁着的写法照旧。
- **难度（M5 起）**：选地下城的列表顶上一排三个页签（普通、冒险、王者），和背包的筛选按钮同一种样子；选中的那个字是星光金、下面一道暗金细线，没选中的象牙白压暗一档。页签下面一行小字写史诗保底（象牙白，系统字体）。选了冒险、王者，这一档还没开的地下城整行压暗，旁边写锁着的字（照“需要 Lv”的位置）。第一座地下城首通以前不画这一排。地下城的 HUD 在用时后面写难度（普通不写）。不给难度另配颜色（免得和品级色混）。
- **结算的掉落（M5 起）**：掉落一栏里，史诗那一行整行围一个史诗金 `#ffd23f` 的细框，行首画一颗 5 像素的四角星（星光金）；神器那一行的字用神器粉。其余照旧。
- **装备信息（M5 起）**：神器那一件在属性下面一块：第一行套装名和件数，下面每一档一行（已经生效的照常亮，没生效的压暗一档），行首画这一套的记号；史诗那一件下面一行特效，行首一颗史诗金小星；分支专属写在品级后面，用分支颜色（血红、幽蓝白、星光白）的小字；别派专属的整件压暗。和背包、栏位同一个面板，竖屏照旧上下三块。
- **画面外的人说话（M5 起，照 BACKLOG 102 训练场的做法推到所有场景）**：说话的人在画面外时，气泡贴着那一侧的屏幕边，尾巴换成指向画面外的小箭头，箭头旁边画说话人的 12 像素小像（没有字）。M6 起气泡里已经有头像，12 像素的小像去掉，只留箭头（182）；183b 起框里第一行写名字，见“贴边气泡的名字”。
- **气泡和数字的上下（M5 起）**：对白气泡画在伤害数字上面。
- **镜头（M5 起）**：首领开始放标志招式的前摇时，首领有一半以上在画面外，镜头往首领那边移（0.4 秒移到），让首领整个进画面，但主角离画面边至少 60 像素（放不下就只移到主角离边 60 像素）；前摇结束后 0.6 秒慢慢回到跟着主角。处刑斩被打断、玛格松绑的那一刻同样往刑台那边推 1.2 秒（M5.5 改了，见下面“镜头（M5.5）”）。镜头移动不锁操作。
- **虚拟摇杆（M5 起，手机横屏、竖屏）**：摇杆画出来的那个圆底下有首领、精英或者地上的预警时，摇杆整体降到三成不透明度；没有了就 0.2 秒恢复。点得到的范围不变。
- **技能卡（M5 起）**：学会技能的技能卡淡入按现实时间算（0.2 秒就完全不透明），慢动作里也一样。
- **战斗里的装备一排（M5.5，QUESTIONS Q141 第 8 条：战斗里看不出套装和史诗在生效）**：在主角身上的增益那一排下面（地下城、百星井、修炼场都画；竖屏、横屏同样位置，不压生命条、技能键、首领血条）。最多三格，从左到右：防具套、首饰套、史诗武器。
  - 套装格：左边 7×7 这一套的记号（和装备图标左下角的记号同色），右边“{套装名} {件数}/{总件数}”（象牙白小字，系统字体）；字下面一排小点：防具套三个（2、3、5 件），首饰套两个（2、3 件），亮着的档填这一套的记号色，没亮的画深靛空心点（灰烬的记号是石墙灰，空心点改用暗一点的暗金细圈，免得看不见，又不抢亮着的那几个点）。同一套只穿了 1 件的不画。
  - 史诗格：一颗 5 像素的史诗金四角星，右边装备名。
  - 别派专属、等级不够、特效不生效的，整格压暗（照“装备信息”）。
  - 触发：这一套（这一把）的效果每触发一次，这一格整格亮一下（星光白，0.15 秒，连边框一起亮；同一格 0.5 秒内最多亮一次）；同一个来源 8 秒内第一次触发时，主角头顶偏左飘一行名字条“「{名字}」{件数} 件”或“「{装备名}」”（象牙白小字，前面一枚记号或小星），0.8 秒淡出，同时最多两条（新的顶掉旧的），画在伤害数字下面一层，不挡数字。
  - 窄屏（竖屏）三格放不下时，只画记号、件数和小点，不写套装名；史诗格只画星。窄屏的件数和名字条大一号。
- **残光一排（M5.5，巡井）**：装备一排的右边（放不下就下一行），每团吸进来的残光一个 7×7 的记号（见“残光的特效”），不写字。暂停菜单多一栏“这一趟的残光”：每团一行，记号、名字（星光金）、效果（象牙白）。
- **残光的说明卡（M5.5）**：主角离一团残光 40 像素以内时，它上方浮一张小卡（深靛底、暗金细边，约 120×30）：第一行名字（星光金），下面效果（象牙白，最多两行），最后一行小字“打一下，吸进来。”（压暗一档）。同时只亮一张（离得最近的那团）；竖屏贴着画面边，不出画。
- **百星井的面板（M5.5，落星镇）**：落星镇菜单多一个按钮“百星井”，面板和糖摊同一套（深靛底、暗金铁艺边）：标题旁一个约 24 像素的老霍克小像（照“落星镇的人”的老霍克，提着灯）；第一行是老霍克的话；下面三行（巡井、捞星、探底），每行左边一个 12 像素的小图（巡井：一盏提灯；捞星：一只袋子；探底：一根往下垂的绳子和箭头），中间名字和一行小字，右边“下井”按钮；锁着的整行压暗、写锁着的字；探底那一行下面一排“从第 {层数} 层下”的小按钮；最下面一行史诗保底（象牙白小字）。手机上按钮点得到的范围至少 44×44 CSS 像素，竖屏三行上下排。
- **下井的 HUD（M5.5）**：用时那一行前面加“{模式} 第 {层数} 层”；捞星在下面一行写“夜雾 {秒}”（冷青字）和一只 9×9 的袋子小图加件数（袋子：一只鼓起来的帆布袋，木褐，口上一根围巾红的绳，袋口漏一点星光金）；探底写“最深 {层数}”（暗金字）。层的横幅照“第 {room} 间”的横幅写“第 {层数} 层”，第 4 层起横幅下面一道冷青细线（不写字，表示这一层开始乱了）。
- **结算（百星井，M5.5）**：照原来的结算面板。捞星撤出来的那一趟，掉落一栏标题旁边画袋子小图；丢了袋子的那一趟，掉落一栏整栏压暗，栏里写“袋子丢在了第 {层数} 层。”。掉得出史诗、这一趟没出的，掉落一栏下面一行史诗保底（象牙白小字，同选地下城页签下那一行）。评级按每层平均的用时和挨打算，只有从井灯回镇的一趟才写；陨落、被夜雾吞没的不写评级（BACKLOG 159）。井口往下和被吞没的演出时收掉连击数。掉落多的时候列表自己滚动，“回落星镇”始终整个露在面板里。
- **镜头（M5.5，M5 里程碑试玩：竖屏松绑时玛格在画面外；QUESTIONS Q145 AI 代答改）**：处刑斩被打断、玛格松绑时（所有屏幕，改上面 M5 那一条的“推 1.2 秒”），镜头先保玛格：
  - 0.25 秒匀速推到正好让玛格和刑台的立柱（锁链落下的地方，左右各留 24 像素）整个进画面为止，移得最少。主角放得下就一起在画面里；放不下（真实打法多数是这样：两人隔 450–660 像素，竖屏 320、电脑 480 都装不下）就让主角暂时出画面，画面靠刑台那一侧的边正好是立柱外 24 像素、尽量往主角那边靠。
  - 停到打断后 0.65 秒（含推过去的 0.25 秒）；这段时间她往左走，镜头跟着她现在的位置。锁链落到台上、弹两下、火星，都在这一段里看得见。
  - 再 0.25 秒匀速回到跟着主角。打断后 0.9 秒（游戏时间，打断的顿帧不算）整套走完：维克多打断的僵直加之后的冷却，最早这时才能再起手，所以他的下一招前摇从头到尾都在画面里，主角出画面的时候没人打得到主角（这间屋只有他一个敌人）。
  - 这 0.9 秒画面直接走在推镜的位置上，不另加跟随的缓动（不然 0.25 秒推不到）；过了照旧。
  - 玛格那句话的气泡照旧；镜头回来以后她在画面外，照“画面外的人说话”贴边。
  - 首领标志招式的推镜照旧（主角离边 60、0.4 秒推、0.6 秒回）。镜头移动照旧不锁操作。
- **大字和对白让位（M5.5）**：首领的“狂暴了！”“首领来袭”这类大字放在画面上方四分之一处（不和首领身上的“打断！”叠在一起）；对白气泡碰到 HUD 的连击数那一块时往下挪，不压连击数（QUESTIONS Q128 第 8 条）；碰到“学会：……”的卡片也往下挪（306b）。
- **夜雾里的井灯（M6）**：亮着的井灯的光圈和进度圈画在涨上来的夜雾上面，不褪灰——站在光里夜雾是停住的，要一眼看得出。
- **捞星的袋子和探底的“最深”（M6）**：“夜雾 {秒}”“袋子 {件数}”“最深 {层数}”一样大，“最深”从暗金亮一档（`#d8b878`）；袋子小图画在“袋子”两个字前面、和字隔开；袋子里有神器或史诗时，小图后面一圈淡淡的星光金、四周四粒光点，慢慢一明一暗。
- **竖屏的残光（M6）**：竖屏三团残光的间隔收到 48，三团整个在画面里；说明卡不压“向右走，下到第 {层数} 层 →”那一行。
- **竖屏 HUD 的小字（M6）**：装备一排的件数、残光一排、“最深”“夜雾”这几行在竖屏上不小于 8 个 CSS 像素高（现在约 6）。
- **选地下城（M6）**：第三组小标题“终幕《天洞》”，只有一座，打通观星台以后才出现；行首画一个小天洞（夜墨圆、冷青边）。
- **灯的一排（M6，终幕）**：首领血条下面一排 5×7 的小提灯，点亮了几个人就画几盏（最多十二盏，灯火橙）；用掉一盏熄掉一盏（只剩黑铁的轮廓）。没有字。竖屏放在 HUD 那一条里，不压血条。
- **影子跪下以后不出字（M6，终幕）**：从影子生命打空到离开这一间，画面正中不弹任何提示行（获得装备、有能穿的装备），只有它的“……不。”和主角最后那一句；掉落的光柱照旧，捡到什么看结算（171）。
- **结局的字（M6）**：全屏，背景是这个结局最后一格画面压暗一半；标题《…》用标题字，正文象牙白、居中，一页最多三句；右下角一颗慢慢闪的小四角星表示可以翻页（没有字）。
- **制作人员名单（M6）**：底是这个结局的最后一格画面（压暗一半），名字从下往上慢慢走，点一下加快；“举灯的人”一栏每人一个头像和名字，三个一排（竖屏两个一排）；走完停在“别让灯灭了。”和按钮上。
- **皮普的本子（M6）**：第三栏“看过的结局”，一行一个；没看过的只画一道横线。
- **设置（M6）**：和糖摊同一套面板（深靛底、暗金铁艺边），三个页签。音量条是一根暗金细杆，上面一盏小提灯当滑块，越往右灯越亮。按键一行一个动作，右边一个键帽（象牙白字、暗金边）；等着按新键的那一格灯火橙闪。手柄那一页上面画一个黑铁轮廓的手柄，每个键上（画不下的写在旁边）写它的名字；下面一行一个键，写它做什么，行和键帽跟按键页一样。没接手柄时，画的手柄压暗，下面照列。
- **手柄的键名（M6）**：最后用的是手柄时，技能栏格子角上的键名换成手柄的写法（RB+X 这类，中间不空格，小一号），技能页的格子和列表也一样；换剑面板四格写 ↑ ← ↓ →；换回键盘就换回来。句子里和设置页写“RB + X”。
- **竖屏的下半屏（M6）**：触屏按键那一半的底，从纯黑换成深靛石墙的暗纹、顶上一道暗金铁艺边、左右下角各一盏压暗的小灯；对比度低于按键，不放任何信息，不闪。
- **面板的铁艺边（M6，183b）**：所有面板共用一套，写在页面自己的样式里（渐变和内嵌的矢量图形），不用图片文件。底是夜空蓝，里面的分块是深靛。
  - 边：最外 1 像素暗金实线，往里空 3 像素，再一道 1 像素、四成不透明度的暗金线；圆角收到 3 像素（现在的 16 像素圆角不像铁）。
  - 四角：每个角一枚 28×28 的铁艺卷花——以角为圆心、半径 14 的四分之一圆弧，弧的两头各接一个直径 7 的小圈，对角线上一颗 4 像素的小菱形，都是暗金；矮屏（高度 460 以下）缩到 20×20。画成面板自己的背景层，内容滚动时不跟着跑，不挡点击，压在文字和按钮下面。
  - 标题：衬线粗体（系统自带的宋体一类，没有就退回系统字体的粗体，不下载字体），象牙白。标题下面一道 1 像素的细线，中间暗金、两头淡没，正中一颗 6 像素的暗金菱形；整条连间距不超过 9 像素高，矮屏 5 像素。
  - 面板里的卡和分块只有细边，不再画卷花。标题画面、开场字幕、结局的字没有框。修炼场和调参面板照旧。
- **标题的字（M6，183b）**：衬线最粗一档，字面从上往下象牙白到暗金，右下压一道酒红的厚边，外面一圈很淡的灯火橙光晕。“星”字下半的“生”，第一笔那一撇换成坠星：用代码画一颗小四角星盖在那一撇的左下头（约 0.28 个字高，星光白，心里最亮），尾巴往右上斜着拖出去约 1.1 个字长，从星光金淡到没有。尾巴垫在字的后面，从笔画的缝里和右上角外面露出来；星头在字的前面。位置和大小都按字号的比例写，字号变了跟着走。星头每 3 秒轻轻亮一下。（这颗星就是主角，用星光白金合颜色的规矩。）
- **标题画面（M6，183b，关键画面 K1 的游戏画法）**：代替标题后面的自动战斗演示；从标题点开的选择角色、起名、选职业、设置、操作说明，后面也是这一张。480×270，代码画，从远到近：
  1. 天：夜空蓝往下过渡到深靛，零散的小星，左半边（字底下）少画。三四个小天洞。
  2. 大天洞：中心约 (330, 56)，横 150、竖 76 的扁椭圆，里面全是夜墨，边缘一圈冷青、有毛刺。不许有浅色的圆面，免得看成别的。下沿挂五六道墨，最长的垂到坑的远沿。
  3. 心坑：远沿一道深色的弧线，高约 y 165；坑壁深靛，嵌着星光金的小碎点（星屑），越往下越暗，坑底一层冷青的薄雾。不画水晶阶梯。
  4. 诺瓦的背影：站在近沿一块突出的石头上，脚在约 (330, 214)，高约 76 像素（只在这张图上放大）。背对我们，看不到脸。乱蓬蓬的星白短发，发梢微亮；大剑扛在右肩上，剑身往左上斜出去，剑尖到约 (285, 120)；长围巾被风吹向右边，拖到约 x 425；身子两侧漏出一线星光白（胸口的印记在前面，看不见）。没转职的样子，不跟存档变。
  5. 落星镇：在诺瓦身后，也就是比他更靠近我们的画面下沿，坑的这一侧。右下角是主要的一片：高低错开的尖屋顶，从 x 392 到画面右边、y 205 以下，亮着十来扇灯火橙的窗，长明灯塔从屋顶里伸出来，塔顶到约 (445, 168)。左下角只露几个屋顶和三四扇窗，x 120 以内、y 228 以下。镇子的光从下面往上打，诺瓦的后背和剑的下缘有一道压暗的灯火橙边光。
  - 会动的只有这些，都很慢：围巾 6 帧、1.2 秒一轮，衣摆和发梢跟着晃；墨 6 到 9 秒一轮，慢慢拉长、断开、掉进坑里，几道错开；窗户各自隔 2 到 5 秒暗一下再亮，灯塔 4 秒一呼一吸。镜头不动，画面不闪。
  - 电脑、横屏：标题字、副标题、按钮、小字排成一栏，靠左对齐，放在画面左半边，从画面顶上往下排，右边不超过画面宽的一半（x 240）。底下只垫一层从左往右淡掉的夜空蓝，到 x 250 完全没有。不许挡住诺瓦、大剑、围巾、大天洞和右下角的镇子；右上角的系统按钮只压着天。
  - 竖屏：裁右边那一块（画面右边对齐，宽是竖屏能看见的宽，约 320），诺瓦正好在中间。顶上放 HUD 的那一条接着画夜空。标题字和按钮照旧在画面下面，居中，底用“竖屏的下半屏”那一套；画面上不再压黑。
- **贴边气泡的名字（M6，183b）**：气泡贴着画面边或者面板边、尾巴换成箭头时，框里第一行写说话人的名字（`people.json`），字号是正文的八成、不小于 10 个 CSS 像素，亮一档的暗金 `#d8b878`，和正文左边对齐；头像照旧在左边。人在画面里、尾巴指得到的，不写名字。
- **手柄的焦点框（M6，183b）**：“当前选中”是一整圈暗金细边，焦点是四个角的角标，两样可以同时在一个按钮上。角标是象牙白的直角，每边长 10、粗 3 个 CSS 像素，外面描 1 像素深夜蓝（压在橙色主按钮上也看得清），离按钮边 3 像素；列表的行、栏位、技能格往里收 2 像素，行底照旧加一层暗金褐。不用星光白金。最好用单独一层跟着焦点走，不会被滚动的列表裁掉。
- **按住 RB、RT、LB、LT（M6，183b）**：按住时，那一组的格子（LT 只有两格）边框换成 2 像素的象牙白，格底从深靛提亮一档（`#2b3258`），键名变象牙白；其余格子降到五成不透明度。松开立刻恢复。冷却的遮罩、秒数、等级不够的压暗照旧画在上面，看得出这一格现在能不能放。觉醒那一格的分支色边不换，只提亮格底和键名。手机上接着手柄时，只亮现在这一页里属于这一组的键，不自动翻页。
- **压着星光的按键和字（M6，183b，终幕三处亮起来以后）**：星光或者影子的手落在触屏按键底下时，压着它的那几个键变淡，没压着的不动：摇杆降到三成；技能键降到三成，横屏的技能键平时就是半透明的，降到一成二（和主角在按键后面时一样）。按下去的那个键照旧全亮。电脑和手机上，星光的光柱碰到左上角金币、武器名、第几间那几行时，这几行一起降到三成；生命条、魔力条不降（竖屏的字在画面上方那一条里，碰不到）。移开就恢复，点得到的范围不变。
- **镜头（M6，183b）**：竖屏上，首领大字“首领来袭”出来时，首领没有整个在画面里，镜头照标志招式的推法往首领推：0.4 秒推到，停到大字散掉，再用 0.6 秒回到跟着主角。主角离画面边至少 60 像素，放不下就只推到这里。终幕三处亮起来时主角还在动的，等主角站定 0.3 秒再推过去；三处都看到过一次就不再推。都不锁操作。
- **影子的跳（M6，183b）**：你的影子放坠星斩、断头台跳起来时，画出来的头顶最高到首领血条和那排灯下面，剑拖在身后，整个不出画；只是画法，判定照旧。
- **照算的等级（M6，183b）**：神器、史诗跟着主角长过以后，栏位格子、背包和别处的图标，右下角标都写照算的等级（45，不写原来的 20）。和本来就是这个等级的装备区分：数字从象牙白换成星光金，左边加一个同色的向上小三角（约 3×3 像素）。没长过的照旧是象牙白数字、没有三角。
- **“不在技能栏”那一行（M6，183b）**：整行垫一条酒红 `#6e1a2a` 的底，象牙白字、加粗；行首画一个 7 像素的空方框（暗金边、里面空着，就是一格空的技能栏）。史诗的，上面那行特效压暗一档，行首的小星也从史诗金变成石墙灰，表示现在不起作用。不用预警红。
- **面板能往下滑的提示（M6，183d）**：面板装不下、底下还有东西时，下边框线上、右下角的卷花旁边挂一块小牌子，里面一个暗金的向下箭头，轻轻上下动；滑到底就没有了。不挡中间的按钮，也点不到。小屏上铁匠铺、糖摊、百星井整页能用手指滑，“返回”不压在别的字上。
- **角花让位（M6，183d）**：≡ 或者暂停键压在面板右上角时，那一角的卷花不画，另外三角照旧。

- **选职业（M8）**：枪手卡画枪手现在的样子（和剑士卡一样是游戏里的主角画法），另外三张照旧是剪影。标题画面（K1 的游戏画法）不随职业变，照旧是扛剑的诺瓦：那是这个游戏的封面。
- **弹巢（M8，枪手）**：主角身上的增益那一排左边，六个 3×3 的黄铜小点围成一圈（双枪客两圈），打掉一发暗一个；装弹时一个个亮回来；赌徒 2 件时，第一颗是星光金的。点射照样看得清：主角枪口旁边不另画数字。
- **热量条（M8，重炮手）**：弹巢右边一条 34×4 的横条，底是深靛，从左往右填木褐 → 灯火橙；八成的地方一道暗金细线（到这里响哨，该排热了）；穿着攻城营 3 件时，正中间多一道象牙白细线，从这里起加特林打燃烧弹（229）。过热时整条变石墙灰、一格格往回退，条上写“过热”；攻城营 5 件烧红时整条灯火橙、边上一圈细闪，从右往左暗下去就是还剩几秒，写“烧红”。闷雷装着热量时，条上面一根星光白的细线，走完就散（221）。炮匠 2 件能再打一发时，加农炮的键亮起来，不写冷却，边上走完那 2 秒（221）。这一条不用红、黄交替闪（那是霸体的描边）。
- **机械的小图标（M8，发条师）**：弹巢右边，场上几台机械画几个 7×7 的小剪影（炮台、旋翼蜂、铁卫、发条兵各一种），底下一道细线是发条还剩多少（黄铜 → 走完前 3 秒变灯火橙）；超过 6 台画 6 个，后面写“×{个数}”。总动员里细线变成星光金，不再变短，长短还是剩下的那么多；剩不到一半的，线变灯火橙，场上那台头顶也挂灯火橙的小钥匙。细线的底有多长，就是这一次上到多长：填满就是全速（245）。
- **手里的子弹（M8，双枪客）**：弹巢两圈小点（左右并排，一把枪一圈）直接画成这种子弹的颜色，右边写子弹名（小字）；双弹舱里两圈各一种颜色，写“燃烧弹+爆裂弹”。
- **换弹面板（M8，双枪客）**：照换剑面板（同一套画法、同样的位置和让位规则），五格：上、左、下、右和正中间；每格一颗这种颜色的子弹小图加名字；中间那格角上写换弹自己的键。手里这一种的格子边框亮一档。
- **头顶的靶子（M8，齐射）**：照“特效”里的齐射，不占描边，也不画在异常图标那一排里（在它上面）。
- **公会仓库（M8）**：和糖摊同一套面板；标题旁是皮普的头像；左栏背包、右栏柜子（竖屏两个页签）。别的职业的武器图标压暗一档，下面写那一行小字。
- **选职业（M9）**：魔法师卡画魔法师现在的样子，刺客、骑士两张照旧是剪影。
- **水晶（M9，魔法师）**：主角身上的增益那一排左边（枪手画弹巢的位置），一颗 9×11 的菱形水晶，三个面，亮几格就有几个面从星塔蓝变成星光金；亮满时外面一圈慢慢转的四个小星点，要放的技能格右上角都亮一个小菱形（提示下一个不花魔力）。擦过一招亮满时，水晶弹一下。
- **飞弹的颜色、法球（M9，元素师）**：水晶右边三粒小点（火、冰、雷），现在带的那一种大一圈；元素轮转里换成现在绕着的法球，一种一格，写“×{个数}”。
- **元素轮转的觉醒图标（M9，元素师，262）**：主角身上的增益那一排最左边，9×9，一个首尾相接的圆环分成三截（灯火橙、幽蓝白 `#bcd7ff`、麦黄 `#e6d98a`），每截朝顺时针的那一头鼓出一个小尖，中间一粒星光白；轮廓深夜蓝，右边写剩余秒数。环是整圈的，中间不断开（断了会像月牙）；图标自己不转，和旁边那几格法球分得开。能解放时外面一圈光点三种颜色轮着闪，解放过以后不闪。
- **共鸣核心的觉醒图标（M9，召唤师，263）**：主角身上的增益那一排最左边，9×9，中间一粒 3×3 的星光白，三根 1 像素的翠绿 `#3fcf6e` 短线往上、左下、右下伸出去，每根头上一颗 2×2 的翠绿圆点（上面那颗 3×2，居中）；轮廓深夜蓝，右边写剩余秒数。只有线和点，外面不画圈、不画弧（会像月牙，也和元素轮转的圆环分得开）；图标自己不转，每次网亮，三颗圆点跟着亮一下。能解放时外面一圈翠绿的光点闪，264 做了星灵才有，263 不闪。
- **时空回廊的觉醒图标（M9，奇术师，265）**：主角身上的增益那一排最左边，9×9，两重门框套在一起，门里站着一点光，底下对齐：外框奇术紫 `#9b6bff`，占满 9×9，左、右、上三条 1 像素的边；内框淡紫 `#cdb5ff`，宽 5、高 6，居中，也是三条边；正中一根 1×3 的星光白。框里和外面一圈垫深夜蓝，右边写剩余秒数。全是直边，没有圆也没有弧（小钟面和三色环是圆的，共鸣核心是三根线，都分得开）；图标自己不动。能解放时外面一圈奇术紫的光点闪，解放过以后不闪。
- **精灵（M9，召唤师）**：水晶右边，身边几只画几个 7×7 的小剪影（蜥蜴、狼、鸟、石头各一种），超过 6 只画 6 个，后面写“×{个数}”；最早来的那只（再召就让位）底下一道细横线。魔力条里被占着的那一截画成翠绿斜纹，从右往左，石魔像的那一段密一倍；共鸣核心里斜纹化开。
- **旧我和账（M9，奇术师）**：水晶右边一只 9×9 的小钟面，每个还没放的旧我是表盘上一个小点，走到十二点就放；记账时钟面外圈变成一圈往回走的细环，走完就结账；细环底下垫一整圈暗的，指针一直在，不能只剩一段弧（会像月牙）。终焉时刻停着时，细环走的是还停几秒，先开着的时停的账不另画环；回廊里没放的旧我多，表盘上只画最快要放的 6 个点（265）。
- **时差（M9，奇术师，261）**：站在自己的圈里时，主角身上的增益那一排最左边一只躺平的小钟面，奇术紫边，指针飞转，后面写还剩几秒；走出圈就没有。
- **头顶的针（M9，避雷针）**：斜插在头上，异常图标那一排在针尖上面，不叠；不占描边（266）。
- **选职业（M10）**：刺客卡画刺客现在的样子，骑士一张照旧是剪影。
- **选职业（M11）**：骑士卡画骑士现在的样子，五张卡都是彩色的，不再有剪影。
- **盾（M11，骑士）**：主角身上的增益那一排左边（枪手画弹巢、魔法师画水晶、刺客画腰带的位置），一面 13×13 的小圆盾，中间一盏灯笼：没有礼是暗的，存着时按多少亮三档，边上一圈往回走的细环是还剩几秒；最后两秒闪。
- **圣能（M11，圣骑士）**：盾右边三支 4×10 的小烛，几阶亮几支；最先要灭的那支越烧越短。
- **罪匣（M11，惩戒骑士）**：盾右边一只 11×13 的小方匣，空的是暗的，装进去的长夜从下往上涨（镣铁蓝，上沿一线亮）；满了匣盖一跳一跳，外面一圈镣铁蓝的光点；化身以后变成往下漏，旁边写剩余秒数。
- **龙的小像（M11，龙骑士）**：盾右边一个 13×13 的小图，画它现在的样子（龙头、盾、钻、翅膀、马鞍五种剪影，龙鳞亮面）；换形还没好时从下往上慢慢亮回来。324：照下面五个画，a 是 `#e06a50`，没亮的行是 `#6e4a48`，底下垫一圈深夜蓝；全亮那一下整个变 `#ffc266` 0.1 秒。离盾 3 像素。钻、翅膀、马鞍先画好，325、332、333 用。
- **换形面板（M11）**：和换弹同一个面板，五格换成这五个剪影；没学会的那格是一个灰的蛋。324：剪影放大一倍（26×26），现在的那一格边是 `#e06a50`，指着的那一格底亮一档；灰蛋 a `#8d8f99`、b `#62646f`、c `#45474f`，中间那几粒 c 是一道还没裂开的缝，名字也是灰的；在灰格子上松开，蛋左右晃 1 像素、0.2 秒，不出声、不闪红。

```text
解放           盾形           剑形           翼形           骑乘           灰蛋
.............  ...........a.  ...........a.  ..a..........  .............  .....aaa.....
.......aa....  a.........aa.  ..........aa.  ..aa.........  ..a..........  ....aabbb....
.a....aaa....  aa.aaaaa.aa..  .........aaa.  ..aaaa.......  .aaa......aa.  ...aabbbbb...
aa....aa.....  .aaa.a.aaa...  .......a.aa..  ..aaaaaa.....  .aaaa...aaaa.  ...abbbcbb...
aaaaaaaa.....  ..aaaaaaa....  ......aaa.a..  ..a.aaaaaa...  ..aaaaaaaaa..  ..aabbbcbbb..
.aaaaaaaaa...  .............  ....a.aaaa...  ..a.aa.aaaa..  ..aaaaaaaaa..  ..abbbccbbc..
aaaaa.aaaaaa.  aaaaaaaaaaa..  ...aaa.aa....  .aa.aa.aa.aa.  ...aaaaaaa...  ..abbbcbbbc..
aaaaaaaaaaaaa  aa.aa.aa.aa..  ..aaaaa.a....  .a..aa..aa.a.  .....aa......  ..abbbbbbbc..
aaaaaaaaaaaa.  aaaaaaaaaaa..  ...aaaa......  .a..a...aa.aa  .....aa......  ..abbbbbbbc..
.aaaaa.......  .aa.aa.aaa...  .aa.aa.a.....  .a..a...a...a  .....aa......  ..bbbbbbbcc..
..aaaaaaaaa..  ..aaaaaaa....  ..aa..aa.....  aa..a...a....  ....aaaa.....  ...bbbbbcc...
...aaaaaaa...  ...aaaaa.....  .aaaaa.......  a............  ....a..a.....  ....bcccc....
.............  .....a.......  aa..a........  .............  ....aaaa.....  .............
```

- **被看准（M11，所有职业）**：主角身上的增益那一排最右边，9×9，一只往里收的方靶（冷青，三层直边的方框，不画圆弧），右边写多疼百分之几。
- **腰带（M10，刺客）**：主角身上的增益那一排左边（枪手画弹巢、魔法师画水晶的位置），六把竖着的小飞刀，扔出去的变成空的刀鞘，快回来的那一把从下往上慢慢亮；猎人换成一只箭袋，露出还剩几支的尾羽。敌人身上插着的，刀鞘底下点一个小点。
- **影印（M10，影舞者）**：腰带右边一个 9×9 的小影子，外面一圈往回走的细环；没有影印时是空的。影印在画面外面时，画面边上朝它那边画一个鸦羽紫的小箭头（影缚时朝影子站的地方，按下去是去那里，300）。305：箭头大一倍；影印被右下角技能栏盖住时，箭头在技能栏上沿朝下指着它；站着的影子（影缚、影分身）只在被盖过半时才指。影分身在画面外或者被盖住时，同样一个暗金的箭头，高一截。
- 腰带的飞刀尖画尖（305b）：和旁边五只药瓶分得开。
- **药瓶（M10，毒牙）**：腰带右边五只 5×8 的小瓶，颜色照五瓣小花；引爆够得着的人里、最近那个带异常的，身上有哪几种，哪几只满着；还没学到的那一种，瓶子空着、没有颜色底线；凑够能打断首领的三种时，下面亮一条细线，五种全满时五只一起晃。
- **猎物和陷阱（M10，猎人）**：腰带右边先是一只小鹿角（有猎物时亮），再是地上的陷阱，一个一只 7×7 的小剪影，超过 6 只画 6 个，后面写“×{个数}”；快散掉的闪。爆炸陷阱是一只系红绳的小陶罐；站在营火边时，陷阱右边多一朵小火，火苗随剩下的时间变矮（296）。
- **账（M9）**：在异常图标那一排的上面，不占描边。

## M6 统一重画

ROADMAP M6“按哥特风格统一重画人物、首领和场景”。仍然全部用代码画，只改 `src/render/`，不改 `data/` 里的判定、部位长度、动作时间。

**不提高到 48 像素（M6 定，理由见 `DECISIONS.md` 2026-12-22）**：主角照旧约 38 像素高，首领、小怪照各自卡上的高度，画面基准照旧 480×270。细节从下面几样来，不从尺寸来：头发、围巾、披风、衣摆可以画到身体框外面（往外最多 8 像素），兵器照旧按写好的长度画（判定不超出画出来的武器）。

**所有人物都照这几条画**：
1. 轮廓：一圈 1 像素的深夜蓝 `#10142a`（暖色的人用酒红黑 `#2a0f18`；小怪里活人一律酒红黑，怪一律深夜蓝，179），画在剪影最外面、身体框以内。敌我都一样。它不是状态描边：霸体、无敌的描边仍然画在它外面，照旧一眼看得出。
2. 三档明暗：每块颜色有亮、中、暗三档，光从左上方来；大块的布和铁甲在中和暗之间用抖动过渡（油画的感觉）。一个精灵不超过 24 色。
3. 一条边光：背对主光的那一侧加 1 像素的边光——靠近灯火的场景用压暗的灯火橙，夜里、天洞里用深靛偏冷的灰蓝；敌人不许用星光白金做边光。
4. 会飘的东西跟着动：围巾、披风、头发、衣摆、锁链，每帧跟着速度拖后半拍，站着不动时也轻轻起伏。
5. 站姿不死板：站立至少 4 帧呼吸，走 6 帧、跑 6 帧，出招前有一帧明显的蓄力姿势。小怪每个动作至少 4 帧。
6. 先看剪影：把精灵涂成一色，1 倍大小下卡上的三点还认得出，才算画完。

**主角和三派**（卡：“主角：诺瓦”“M3 落地”）要补的：血刃的斗篷下摆锯齿、绷带上符文点更亮；灵阵师的半透明锁链看得见、魂火画成带尾巴的火苗不是方块；剑圣身上挂的太刀和短剑分得开；前滚翻缩成一团时还认得出是哪一派（血刃一角斗篷、灵阵师一团魂火、剑圣一截剑鞘）；拿在手里的史诗——破绽的握柄缠布、饿狼剑格上的狼皮认得出（183 做）；新姿势“单膝着地”（吊笼落地、终幕用）：一条腿跪、一只手撑地、围巾盖到肩上，再站起来。

**首领**要补的：赛勒斯一半黑一半白的脸和胡子；哈罗德调音光束的起点从水晶出来；十一个首领倒下、认输、被点亮的姿势各看一遍。

**场景**：第一章五座现在共用一张砖墙，照“场景”表各画各的——每座三层（远景、中景、地面），地上和墙上各有两三样只有这一座才有的东西；室外的四座看得见天洞往下滴墨。第二章五座、镜湖、训练场、镇门照“第二章的房间”加细。百星井第 10 层以后的矿脉压暗一档（现在横贯半屏，远看像闪电）；星影首领没有状态描边时，身子提亮一档，和深靛的井壁分得开。百星井混进来的中景剪影换成各座新画的中景。每座的主光色：黑泥洼冷青的鬼火、旧矿坑营火橙、灰烬林灰白、发条矿场蒸汽里的橙、黄铜大厅吊灯的暖金（用黄铜色，不用星光金）。落星镇重画时菜单不挡住任何一个点亮的人的头（赛琳娜在 1280×720 下现在被挡着）。

**特效**里点名偏弱的：巡夜者的冲击环再亮一档、带星屑；灰烬 5 件“边走边转”拖一圈灰烬；剑冢的魂火圈画粗到 2 像素；剑匣的飞剑多停两帧；残光「蓄锋」多出来的剑光画成横着飞的光刃，不像立柱；统领和亡灵骑士和主角重叠时降到四成不透明度。

补充（183，对照图在 `reports/shots-183/`）：
- 巡夜者的环外面加一圈柔光，沿着环往上扬星屑，隔几颗一颗小四角星。灰烬 5 件：转的时候脚边一整圈灰白的灰烬跟着转，走动时往身后拖。剑冢的魂火圈 2 像素、不透明，底下垫一圈深靛。剑匣的飞剑刺中以后插在敌人身上多留两帧。
- 蓄锋、追光都是横着飞的光刃，尖头朝前；追光起飞的地方（主角身后）先亮一颗四角星。连冲的残影是主角自己的轮廓，三个。
- 召唤物（亡灵骑士、统领）压在主角身上时，每一笔都不超过四成不透明。你的影子跪下以后，骑士、小亡灵、统领一律四成，画在影子、手、星光和主角后面。
- 手里的史诗：握柄被手和袖子挡住，所以破绽的酒红缠布从剑格外面缠起、垂一截布头，黑剑身上下各一道不反光的铁灰边；饿狼的灰狼毛在剑格外面炸开一圈，獠牙往前弯；镇魂剑身上下各一道淡靛边，符文加高。
- 血刃的前滚翻：斗篷甩出一只长角，下沿破破烂烂、带血红；缠绷带的手臂抱着膝盖。双刀的短剑有另一只手握着。剑圣背上收着的巨剑是窄的皮鞘，天蓝箍，长剑柄露出肩头。

补充（183c，对照图在 `reports/shots-183c/`）：
- **被打断**一律是大动作，涂成一色也和站着分得开：大工头、鲍尔整台往后仰，前轮离地（大工头两条铁臂甩向天，鲍尔的炮口垂下来）；哈罗德被自己的铁手套甩得往后倒；雷纳德的塔盾往前歪倒，胸口敞开；维克多（夜罚者一样）处刑斩被打断时大剑平着砸在地上，人被拽得单膝跪地，手还按着剑柄，别的招被打断时人往后仰、大剑被震得朝前上方荡开；星骸魔像的巨拳甩到背后；夜魇往后塌，独眼睁圆。
- **前摇各是各的样子**：雷纳德盾推是盾收到腰后，盾冲是起跑的低身子、后腿蹬直，盾墙是盾立在一臂之外、人直着顶在后面，三招都露着脸；奥古斯丁晨光把杖往前斜伸，晨曦才高高举起；赛勒斯星环是弯着腰两掌往前按，放出去才张开手；夜罚者罪匣开是挺胸、双翼摊平、剑举到一侧；星塔傀儡的铜拳收到肩后高处。
- 老霍克转灯：长戟绕着他平着转一圈（侧面看是扁的），朝镜头和背着镜头时变短，不画进地里。处刑斩两只手一前一后握着长剑柄，胳膊肘往两边撑开。维克多认输时大剑立着，剑身露出四十多像素。巴克逃跑时木槌留在他跪过的地方，直到主角离开这一间。
- 调音光束从脚下到落地点那一段淡，上下两条边线照画（整条都打人）。赛琳娜发怒时龙眼外面一圈 1 像素的亮红。夜罚者再黑一档；墨影、夜魇的墨身提亮一档、冷青边更亮，在天洞的墨地上看得见。骷髅兵三根肋骨隔开，中间透出后面的颜色。

补充（183d，对照图在 `reports/shots-183d/`）：
- 黄铜大厅的长桌：桌布分成一道道宽窄不一的褶，左亮右暗，下沿一弧一弧地垂，镶黄铜流苏；桌上是盘子、高脚杯、扣着盖的大盘、果盘；整体比背景的帷幔暗。空着的上座：酒红软垫、黄铜包边、行会齿轮，周围一小团很淡的黄铜光，暗地上看得见。
- 黑泥洼的地雾是一条条长短不一、两头散开的雾带，中间露出底色。鬼火是一团圆的冷光，尾巴拖在它刚飘过来的方向，没有直立的柄。灰烬林的倒木肋骨：间距、长短、倾角都不一样，有的断了半截。
- 星阶首领房的水晶门：本来是一座尖拱门，断成两截——左半边还立着，弯过拱顶，断口参差；右边只剩一截矮桩，上半截倒在地上、斜靠着矮桩。门是浅灰蓝，比阶梯和赛琳娜都亮一档。
- 地牢远处的蜡烛：铁托架、烛盘、半截蜡烛，照亮身后一小圈石头。观星台：几丛高水晶从底下长上来，高过矮墙一大截，弯进来的几根抓着墙沿；墨滴从天洞底下一滴滴松开、越落越快，大小和间距都不一样。镜湖水里的天洞没有墨丝（倒过来像灌木）。
- 训练场的兵器架一架一样：巨剑竖着、又宽又高；太刀横架着、三把、弯的，中间一把在鞘里；短剑一排五把，黄铜护手朝上、尖朝下挂着。第四架又是巨剑。
- 墨影背后和头后的冷青边宽 2 像素，从上往下由亮到暗；剑脊的冷青也宽一档。

### 主角在大个子身后（185）

- 主角被大个子（十一个首领，倒下、认输、跪着的也算，夜罚者，星影，星骸魔像、夜魇；按种类定，`view.json` 的 `behind.kinds`）挡住时，在它们上面再画一遍主角：身子五成五不透明（四成在你的影子身上看不清，最多六成），状态描边（霸体红黄、无敌白）照旧十成。只画在被它们盖住的像素上，没被挡住的地方一点不变，所以不闪、不跳。
- 小怪成堆也算（273）：身前贴着三只以上（`behind.many`），就和一个大个子一样，主角在它们上面再画一遍。
- 只画主角的身子、围巾和手里的兵器，不画脚下的影子、残影和特效。不加新的描边颜色。
- 天洞三处亮起来时一样；《归天》《斩影》《新月》的演出里不画。

## 对话头像（M6）

说话的人在气泡左边有一个 24×24 的头像（半身，用代码画；竖屏 20×20），框是暗金铁艺边，底是深靛；主角的框用星光金。表情只有一种。也用在：皮普的本子里“点亮的人”、制作人员名单的“举灯的人”、糖摊和铁匠铺和百星井面板标题旁的小像（换掉现在的 24 像素小像）、左上角主角的头像（照现在这一派）。图纸和请帖说话时没有头像，画一张小纸。

补充（182）：24×24 连框算在内，竖屏同一张缩到 20。脸都略朝右，光从左上来。你的影子和主角同一个轮廓，也跟着这一派，外沿描一圈暗冷青（夜墨画在深靛底上看不出来）。一个人不超过 24 色，外框、底和轮廓线不算在内。面板上：标题旁 48 像素（矮屏 40），本子和名单 24（竖屏本子 20）。

**大字、对白、提示行让位（182）**：只管首领的大字（“狂暴了！”“首领来袭”）——大字在的时候，伤害数字飘进那一条就降到四成、画在大字后面；捡东西的提示行先不画，计时停住，大字散了再接着出。气泡不压连击数、大字、首领血条、灯那一排、指向首领的箭头、提示行。你的影子生命打空时，没说完的举灯那句和“{人名}的灯”马上收掉，捡金币、药瓶不弹数字。

每个人的三点（从各自的卡来，放大到脸）：

| 谁 | 头像上认得出的三点 |
|---|---|
| 诺瓦 | 乱蓬蓬的星白短发；红围巾；眼睛里一点星光（每只眼睛两个星光金的亮点，底下是深蓝；血刃：血怒时眼睛红；灵阵师：脸侧一团魂火；剑圣：高马尾） |
| 诺瓦（枪手，M8） | 星白短发从宽檐帽底下冒出来；红围巾；帽子上的护目镜反一点光（重炮手：铁面罩推在额头上；发条师：圆护目镜戴在眼睛上，镜片里还是那两点星光；双枪客：不戴帽子，披风红的领子） |
| 玛格 | 灰白粗辫子搭在肩上；眉头紧皱；围巾红的围巾和肩上的灯钩 |
| 皮普 | 圆眼镜反一点光；睡乱的头发；耳朵上夹一支羽毛笔 |
| 老霍克 | 驼背压低的帽檐；花白大胡子；胸前灯照亮的下巴 |
| 布鲁诺 | 光头；络腮胡；脸上的煤灰（抹在受光的脸颊上，额头一点浅的，不画在暗的一侧，免得像阴影） |
| 蒂莉 | 缺一颗门牙的笑（缺口宽 2 像素）；两条短辫子；肩头一只扎着口的条纹糖袋（183d 从头顶挪下来，在头顶像尖帽子） |
| 哈罗德 | 额头上推着黄铜护目镜；凹下去的脸颊；破了边的星塔领子 |
| 芬恩 | 插羽毛的尖帽；笑得眯起来的眼；鲁特琴的琴头 |
| 莉拉 | 短发；挑起一边的眉毛；一面圆的手鼓，鼓边嵌黄铜小镲，手指按在鼓面上 |
| 格林 | 推到额头的护目镜；满脸油污；咧嘴大笑 |
| 托比 | 扣在头上的铁桶；桶沿下两只大眼睛；鼓槌 |
| 艾米 | 歪掉的学徒帽；鼻尖一点墨；怀里的书脊 |
| 奥德里克国王 | 歪着的王冠；深眼窝；灰白长须 |
| 赛琳娜 | 带角的头盔推到脑后；脸上一道旧疤；红鳞的领子 |
| 奥娜 | 蒙眼的布；白发；手杖顶的镜片 |
| “火桶”巴克 | 铁桶头盔的两道眼缝；红头巾；引线的火星 |
| “黄铜亲王”鲍尔 | 单片眼镜；金牙（黄铜色）；描金领子 |
| 雷纳德 | 短金发；端正的眉；象牙白护颈 |
| 赛勒斯 | 一半白一半黑的脸和胡子；星图领子；背后沙漏的一角 |
| 维克多 | 光头带疤；锁链压着的领口；背后罪匣漏的冷青光 |
| 奥古斯丁 | 雪白的须发；平直的嘴；没有装饰的白领子 |
| 你的影子 | 和主角一样的剪影；整张脸是夜墨；两点冷青的眼睛 |
| 乌尔夫 | 狼头兜帽；满脸血红刺青；两股白胡辫 |
| 莫甘 | 压低的兜帽；苍白的下巴；魂灯的幽蓝白光 |
| 凯瑟琳 | 银发高髻；挑剔的眼角；肩上的白冠纹章 |
| 奥托（M8） | 满脸烟灰只有眼圈干净；耳朵里两撮棉花；嘴角的烟斗 |
| 吉莉（M8） | 大得盖住半张脸的圆护目镜；炸开的灰卷发；头顶的小飞机 |
| 杰西（M8） | 压低的帽檐；嘴角一根干草；褪色的酒红领巾 |
| 诺瓦（魔法师，M9） | 星白短发；搭在肩后的深蓝兜帽边；红围巾；眼睛里那两点星光（元素师：三粒小光绕着头，火、冰、雷；召唤师：耳后别一片叶子，脖子边探出半只火蜥蜴的头；奇术师：背后一个淡一格的自己，差半个肩） |
| 温蒂（M9） | 塌尖的破帽子；只有一边的眉毛；嘴角叼着的瓶塞和一缕烟 |
| 伊莎贝拉（M9） | 正中分开的红蓝长发，往两边飘；挑起的眉；弯掉的铜徽 |
| 卢恩（M9） | 侧着的头；肩上的光精灵；系着小音叉的细辫 |
| 诺瓦（刺客，M10） | 星白短发；红围巾拉到鼻梁，只露眼睛；兜帽边。眼睛里那两点星光（影舞者：背后一片深靛的影子，里侧一线暗金，肩膀缺了一大块；毒牙：耳后别一只小绿瓶，围巾外罩灰布；猎人：一圈灰毛领，脸上一道泥） |
| 独眼凯（M10） | 皮眼罩上的铜币；歪着的一边嘴角；竖起来的大衣领 |
| 渡鸦夫人（M10） | 半张乌鸦面具；深色的嘴；高过头顶的黑羽领，领边一只乌鸦 |
| 多萝西（M10） | 皮革鸟嘴面具；架在嘴上的小圆眼镜；探进画面的一截绿蛇 |
| 艾薇（M10） | 两道横的泥印；灰毛领；背后露出的一截弓梢 |
| 诺瓦（骑士，M11） | 星白短发；红围巾绕两圈，压在银白的护颈上；肩后露出半面圆盾。眼睛里那两点星光（圣骑士：头后面三支小烛；惩戒骑士：背后一只匣子的角，一段链子；龙骑士：火花的头搭在肩上，左角缺尖） |
| 戈德温（M11） | 从护颈里翻出来的大白胡子；歪过来听的耳朵；发暗的银灰护肩 |
| 罗兰（M11） | 往后梳的白发，一边烧焦；红铜鳞甲的领子；肩后古斯塔夫的一只眼睛 |

- EN：`gothic pixel art portrait bust, 24x24 readable silhouette, {人物卡的 EN}, dramatic side light, dark indigo background, antique gold iron frame, no text`

## 声音（M6）

全部用 WebAudio 合成，不加载文件。

- **四条音量**：总音量、音乐、音效、环境声（`STORY.md`“设置”）。
- **背景音乐**：`data/music.json`，每首是一段循环（30 到 60 秒），两到四个声部加很轻的打击，调子都偏小调、慢；音色只用管风琴、羽管键琴、钟、低音弦、人声哼鸣这几种的合成近似。音乐压在音效下面，首领放标志招式的前摇时再压低一档，让预警的声音听得见。

| 哪里 | 气氛 | 主奏 |
|---|---|---|
| 标题、选择角色 | 空、慢，一声一声的钟 | 钟、管风琴长音 |
| 落星镇 | 暖，像摇篮曲；点亮的人越多，声部越多（三档，跟着窗户亮灯的档） | 羽管键琴、哼鸣 |
| 第一章的地下城、巡井 | 阴、脚步感 | 低音弦拨奏、钟 |
| 第二章的地下城、镜湖 | 教堂、更高更空 | 管风琴、人声 |
| 首领 | 快一倍，鼓点压着 | 管风琴、低音弦、鼓 |
| 天洞 | 落星镇那一段旋律倒着放、慢一半 | 哼鸣、低音 |
| 你的影子 | 首领那一首，每一句慢半拍再重一遍 | 管风琴、低音弦、鼓 |
| 捞星、探底 | 几乎没有旋律，水滴一样的钟；越深越密 | 钟、低音 |
| 结局 | 落星镇那一段旋律完整地放一遍（《归天》钟、《斩影》羽管键琴、《新月》哼鸣加管风琴） | 见左 |

- **环境声**：落星镇十二层照旧一人一层，谁也不盖过谁：打铁、敲铁皮、鼓这几层偏响的压下来，哼歌、翻书、祷词这几层听得见；国王的祷词只在别的声音停下的空当里念。
- **要补的音效**：夜雾剩 30 秒一声低沉的冷青色长音，最后 10 秒每秒一声；被吞没一声闷响；夜潮吸气（往里抽的风声）和推出来（低沉的浪）；举灯（一声轻的钟，按第几个人一个音往上走）；影子学招（主角那一招的声音降低八度、反着放）；影子孩子学会一次一声小铃；三处亮起来以后所有声音只剩一个长音；坐吊笼、开旧矿灯的铁箱；面板的点击。

- **M8 加的音效**（同样只用合成，写进 `data/sfx.json`）：手枪一响（短、干，尾音是一点铁皮颤）；重弹低半个八度；贴脸的枪托是木头砸在肉上的闷响，后面跟一点金属；弹巢甩开和拍上各一声；打空时扣扳机“咔”的一下；加农炮、迫击炮低而厚，和敌人的炮声分得开（敌人的更闷，主角的带一点星屑的亮音）；加特林是一条连续的嗡鸣加密集的点，不是十几声手枪叠在一起；喷火一阵风声；热量到八成，汽哨轻轻响一声，过热一声长的泄汽；机械的脚步和钥匙声都小，几台同时在也不盖过打击；吹哨（齐射）两个音往上走；换弹按子弹各一个音；外骨骼从天上落下来先一道往下的呼啸，再一声重响。枪声照首领曲的规矩：不比首领曲低 5 dB 以上，连续开火的那几种不比一声手枪响 3 dB 以上。
- **M9 加的音效**：飞弹一声很轻的玻璃响，第二下高半个音，大飞弹低而长、尾音往上卷；水晶亮一格一个音，亮满是三个音叠在一起的清响，擦过一招亮满时前面先有一下倒吸的风；替主角挡掉一半时碎玻璃；引星从高到低一声长哨再一记闷响；扫光是一条稳的长音，上下挪时音高跟着动；火球是风箱，冰锥是三声脆的，雷击是干的一劈，三种反应各一声：热汽“嘶”，冻裂“喀”，过载“嘭”，连锁每多一个高一个音；精灵各有一声短的叫声，几只一起时错开；共鸣线扫中人是拨弦，绷紧是一声很高的弦响，绷断是一串；共鸣核心开启是一声低的弦音、上面一根接一根叠起五度和八度，留一条渐弱的长音（263）；网亮是几根弦一起轻轻一拨，短，比扫中人的拨弦低八度、小声，连着放技能也不吵；收网是一声往上滑的弦、末尾“嘣”地勒紧；共鸣核心结束不另做声音，用精灵走时的那一声告别；传送门开的时候一声往上的低音，穿过去“呼”一下，关的时候往下落；逆转是一段倒着放的风声，到了“嗒”两声；时差是两下很慢的秒针压着一声低音，过期时音往回抬；引力井是倒着放的低音，空间切割是一根很细的高音、裂开时“嚓”一声，时停一下把所有声音压低一档、只剩一声一声的秒针，结账时补回来；时空回廊开启是杖尾杵地的那一声连着四下，一下比一下轻、低半个音；终焉时刻两掌一分开，声音跟着颜色一起往里抽，停住时只剩秒针，一秒一声，时间一动是一口风冲回来，结账那一声压在上面（265）；旧我的声音是原声低半音、小四成；星灵站起来是两声低音一起往上抬、带一口长长的风，末尾一颗铃；踩一圈是“嗒嗒”两下很轻的闷响，上面带一点铃，小声；角挑是一声往上翘的风，底下的音跟着高一个八度；下来不另做声音（264，原来写蹄子没有声音、只有铃：听不出在跑）；温蒂的瓶子“噗”；哑钟打断成功时一声闷的裂钟，没有余音。声音多的时候照枪声的规矩：同一种 0.05 秒内只响一次，不盖住首领的预警声。
- **M10 加的音效**：快刺是很短的一声气音，反撩高半个音，拧刀是一声闷的“噗”再一声金属往外抽；飞刀出手“嗖”，插住“笃”，拔出来一把一声、一把比一把高；敌人愣一下时一声很轻的疑问（按怪物的叫声往上挑）；扫腿是布擦过地；烟雾弹“噗”一声以后，所有声音闷一档，直到出来；影步、影印是一口气往里吸再吐出来，影杀前有半拍完全没有声音；链子是一串由松到紧的环；影分身像翻一页纸；毒层跳血是很小的“咕”，几层合成一声；撒沙“哗”；引爆先是一声干脆的响指，半拍以后几种异常各一声一起响；瓶子碎、针“咻”；捕兽夹张开“嘎吱”、合上“咔！”，爆炸陷阱“嗤——嘭”；弓弦绷紧由低到高，松手一声厚的弹响；标记箭后面跟一声口哨；影葬灯灭时全场静半拍；毒巢是一把瓶子一起碎，异常落到谁身上，很轻的一滴；瘟疫之潮是远处的浪，三浪一浪高半音，过完两声小铃：手指好了；围猎是一声往上挑再落下来的口哨，跟着两声夹子响；陷阱扑出去是弹簧一弹加一阵风；终猎拉弓是越来越高的低吟，松手低到像一口钟。声音多的时候照枪声的规矩：同一种 0.05 秒内只响一次，不盖住首领的预警声。
- **M11 加的音效**（同样只用合成，写进 `data/sfx.json`）：劈是短的一声风，削高半个音，盾砸是一声闷的“嘭”加一圈铁皮的嗡；举盾是皮带一紧，挡住“当”，完美举盾“叮”一声往上走、尾音拖长；还礼时先有半拍抽气，再是比平时低半个八度的一撞，存得越多越低；冲锋是一串越来越快的铁靴，撞墙一声石头裂；重锤落地是鼓，裂缝一路“咔咔”；锤子凝出来是一个越升越高的长音，落地是钟；祈祷每一拍一个音，三拍正好一个和弦，被打断时三根弦一起断；圣域亮一下是很轻的合唱一口气；锁链是一串由松到紧的环，罪状扣上一声小锁，罪匣满了三道锁依次弹；化身是所有声音往里一吸、停半拍、再一声很低的铁门；处刑举剑时什么声音都没有，落下来才响；火花有自己的叫声：平时“咕噜”，喷火前吸一口气，换形是一声短的“呼”，骑乘时低一个八度，咬是“咔”，古斯塔夫打喷嚏；龙火是风箱加噼啪，和敌人的火分开（敌人的更闷）；黎明降临先静半拍，再一口管风琴；末日审判是一声从高到低的长钢音加一记闷响；真龙是最低的一声吼。被看准时，每多一格一声很轻的“嗒”，像有人在拨算盘。

## 关键画面

用于标题画面、结局卡和将来的商店页。按“立绘和关键画面”的模板生成。生成 K9 的《新月》时，把“不要”里的 moon 去掉。

| 编号 | 名字 | 画什么 | EN |
|---|---|---|---|
| K1 | 标题图 | 诺瓦的背影，剑扛在肩上，站在心坑边上；头顶的星空里有一个巨大的黑洞往下滴墨；身后是落星镇的灯火（游戏里的画法见“界面”的“标题画面（M6，183b）”） | `back view of a young adventurer with star-white hair and a long red scarf, greatsword on the shoulder, standing at the edge of a vast crater, a huge black hole in the starry sky dripping ink, the lights of a gothic town behind` |
| K2 | 摘星仪式 | 观星台上站着四个人：国王、大主教、大法师、行会会长；一只巨大的铁笼吊在半空，一颗星被拽了下来，拖着光 | `four robed figures on a gothic observatory at night, a giant iron cage hanging in the air, a star being dragged down from the sky trailing light` |
| K3 | 捡到 | 冒烟的坑底，玛格举着灯，从碎石里抱起一个发光的婴儿 | `a lamplighter woman holding up a lantern in a smoking crater, lifting a glowing baby from the rubble` |
| K4 | 落星镇 | 夜里整条街灯火通明 | `the gothic town street fully lit at night, crowded, lanterns everywhere` |
| K5 | 铁笼 | 灰烬林里那只巨大的空铁笼，诺瓦站在笼子前面 | `the young adventurer standing before a giant empty iron cage in an ash-white forest` |
| K6 | 觉醒 | 镜湖上倒映着满是黑洞的星空，诺瓦举起武器，光从胸口迸发出来 | `a young adventurer raising a weapon over a mirror-still lake reflecting a sky full of black holes, light bursting from the chest` |
| K7 | 请帖 | 落星镇门口，雷纳德和一排圣骑士；门里是举着灯的镇民；中间一根挂着请帖的旗杆 | `paladins outside a lantern-lit town gate, townsfolk holding lanterns inside, a banner pole with a letter between them` |
| K8 | 刑台 | 维克多的行刑剑举在半空，诺瓦的剑砸在他背后的罪匣上，火星四溅 | `a greatsword striking the reliquary on an inquisitor's back as his executioner blade is raised, sparks flying, gothic crypt` |
| K9 | 三个结局 | 《归天》：一颗新星升起，天洞一个个合上。《斩影》：巨大的影子碎裂，天洞还在，家家户户点着灯。《新月》：一轮银白色的月亮第一次升起 | `three endings: a new bright star rising as black holes close; a giant shadow shattering above lantern-lit homes; a silver moon rising for the first time` |

## 发布用的画面（M7）

照旧全部用代码画。没有月亮；星光白金只给主角、星屑、弱点和掉落物；灯火橙只给火和城镇。

### 图标（192）

| 名字 | 大小 | 三点 |
|---|---|---|
| 《坠星》的图标 | 32×32 的像素格，放大到 512、192、180、64、32 | 深靛 `#232a4a` 的方块，外圈一道暗金 `#b08d57` 细边；正中一颗四角星（星光白心、星光金边，就是主角胸口的印记），往右上拖一条尾巴；左下角两扇亮着的尖拱小窗，灯火橙 |

- 尾巴是直的，不许弯成弧，免得看成别的。四边留 3 格空，手机把图标裁成圆的也不切到星。
- 两扇窗用暗金描窗框、隔一道横档，不然缩小了像两块砖。180 是 5 倍放大（160）加一圈 10 像素的深靛，iPhone 切圆角时细边还在。
- 给安卓裁圆用的另出一张 512（`icon-mask-512.png`）：不画外圈细边（裁了只剩几段），画面缩到四分之三，整颗星连尾巴都在正中八成里。
- 用在：网页的小图标、手机“添加到主屏幕”、电脑版的安装包和窗口。
- EN：`pixel art app icon, a four-pointed white-gold falling star with a straight tail on deep indigo, two tiny lit gothic windows below, thin antique gold frame, no text`

### 关键画面怎么出图（197、198）

出图都由 `npm run store` 生成，放在 `store/`，按游戏的 480×270 画，整数倍放大（1920×1080 是 4 倍），不带 HUD。

| 编号 | 怎么来 |
|---|---|
| K1 标题图 | 标题画面的画，去掉字和按钮 |
| K2 摘星仪式 | 新画，见下面的布局 |
| K3 捡到 | 新画，见下面的布局 |
| K4 落星镇 | 落星镇的画面，十二个人都在，窗全亮，去掉菜单和气泡 |
| K5 铁笼 | 灰烬林首领房，首领还没出来，主角站在笼子前面；笼子为这张图另画（227）：一只鸟笼样子的大铁笼横躺在灰里，圆底立在左边，笼顶的黄铜圆环在右边，笼门朝我们敞着、垂到地上 |
| K6 觉醒 | 镜湖，光从胸口迸出来的那一刻；用灵阵师，光柱和四角星压在主角身后，看得见脸和胸口的星印（227） |
| K7 请帖 | 镇门，请帖还挂在旗杆上，主角站在中间 |
| K8 刑台 | 审判庭地牢，处刑斩举到顶、被主角打断的那一帧 |
| K9 三个结局 | 不出图：三格都是剧透，商店页、下载页都用不上（`DECISIONS.md` 2026-12-23）。上面表里的卡留着，以后真要用再出 |

**K2 摘星仪式**（480×270，从远到近）
1. 天：夜空蓝往下过渡到深靛，星比游戏里任何一张都密，因为星星还没坠落；没有天洞，只有右上 (392, 18) 刚被扯破的一个小黑口，冷青边。
2. 观星台：断面朝着我们的圆石台，中心 (240, 214)，横 300、竖 44，深紫灰的石头；后沿一圈尖拱石栏，左右各一根细尖塔。
3. 铁笼：四条锁链从画面顶上垂下来，吊在 (240, 96)，约 56 宽、64 高，暗金的骨架，笼门用三个铰链挂在右边的立柱上，朝右敞开（227）。
4. 星：从黑口斜着被拽向笼口 (262, 88)，星光白的头、星光金的尾巴，拖约 150 像素；头周围几根绷直的细链子勾着它。它是唯一的亮处，石台上一片淡淡的白金反光。
5. 四个人：背对我们，约 52 高，脚在台子的近沿，从左到右 国王 (142, 206) 王冠和拖地披风、大主教 (196, 198) 白袍举着摘星杖、大法师 (286, 198) 深蓝长袍背着沙漏、行会会长 (340, 206) 圆身子和金链子。各照自己的卡，年轻十二岁：国王站得直，大主教的胡子是灰的。
- 三点：四个背影、吊着的开门铁笼、拖着光被拽下来的星。

**K3 捡到**（480×270，从远到近）
1. 天：占上面三分之一，正中一个还在滴墨的大天洞，冷青边；四周几颗星。
2. 坑壁：左右两边斜下来的焦黑石头，嵌着刚碎的星屑，星光金的小点比标题画面多一倍；几处细烟往上飘。
3. 坑底：碎石中间一小片被砸平的地方，中心 (286, 206)。婴儿裹在一团星光白的光里，约 25 宽（连伸出来的手约 30，再小就认不出了），只看得出圆脸和一只伸出来的小手；光把周围的碎石照成白金色。
4. 玛格：从左边跪过来，约 84 高，脚在 (214, 226)，一只手高举着灯（灯火橙，照亮她半边脸和肩），另一只手伸向婴儿。照她的卡，年轻十二岁，头发还是深的。
- 三点：高举的灯、碎石里发白光的婴儿、头顶滴墨的天洞。两种光各照一边：左边暖，右边白。

### 商店页的图（198）

标题的两个字在商店图上用代码画的点阵字（一个字 32×32 格，照“标题的字（M6，183b）”的颜色和那颗坠星），不用系统字体，这样每台机器出来的图一样。点阵版的星头画大到约 0.4 个字高，缩小了还看得见。游戏里的标题照旧用系统字体。

| 用在哪 | 大小 | 画面 |
|---|---|---|
| 小横幅 | 462×174 | K1 裁到诺瓦的上半身和大剑在右边，左边是标题字，占一半以上 |
| 头图、库头图 | 920×430 | K1，标题字在左 |
| 主横幅 | 1232×706 | K1，标题字在左上 |
| 竖横幅 | 748×896 | K1 裁出诺瓦和大天洞，标题字在下 |
| 库封面 | 600×900 | 同上 |
| 库背景 | 3840×1240 | K1 往两边接着画，没有字 |
| 库标志 | 1280×720，透明底 | 只有标题字 |
| 截图 | 1920×1080 | 真实游玩的画面，带 HUD，见 `SPEC.md` M7“10.” |

尺寸是写这份文件时记的，出图那天照 Steamworks 的说明再对一遍，对不上以官方为准。
