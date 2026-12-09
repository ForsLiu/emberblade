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
- **角色高度**：现在主角约 38 像素。M6 统一重画时，可以提高到 48 像素左右，给哥特式的细节留出像素；判定框和相关数值同比例调整。由 designer 决定，并记进 `DECISIONS.md`。

## 总则

- **先剪影后细节**：每张卡上的“三点”，在卡上写的像素高度下必须认得出。
- **光**：两种主光——星光（冷的白金色）和灯火（暖橙色）。夜空里有星星，也有黑色的天洞。**这个世界没有月亮**，画面里不能出现月亮，直到《新月》结局。
- **颜色的规矩**：
  - 星光白金只属于：主角的印记和技能高光、星屑、首领的弱点、掉落物。敌人身上除了弱点，不许出现星光白金。
  - 夜墨和冷青属于长夜：长夜本身、夜兽、熄灭的人（灰色，加上冷青色的纹路）。
  - 灯火橙属于火和灯：城镇、火把、爆炸。火系敌人可以用。
- **像素的规矩**：轮廓用深夜蓝或酒红黑，不用纯黑；每个精灵不超过 24 色；不抗锯齿；可以用抖动做出油画般的过渡。
- **动画**：小怪每个动作 4 到 6 帧；主角普攻每段 5 到 6 帧。披风、围巾、头发和衣摆要有跟随飘动，这是哥特风格的关键。任何东西挨打都有 1 帧白闪。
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
| 血红 | `#b3202a` | 血刃 |
| 幽蓝白 | `#bcd7ff` | 灵阵师的亡灵 |
| 奇术紫 | `#9b6bff` | 奇术师 |
| 翠绿 | `#3fcf6e` | 召唤师 |
| 毒黄绿 | `#b6e04a` | 毒牙 |
| 猎绿 | `#4a6b3a` | 猎人 |
| 龙红 | `#c8322a` | 龙骑士的龙 |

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
| 骑士 | 银白板甲，红围巾绕在护颈上；圆盾上有灯笼纹章；长剑 | `silver plate armor with the red scarf around the gorget, round shield with a lantern emblem, longsword` |

### 十五个分支的样子

转职后在基础样子上加这些。

| 分支 | 加什么 | EN |
|---|---|---|
| 血刃 | 右臂缠着红绷带，上面的符文发红光；破斗篷；锯齿大剑带血槽；进入血怒时眼睛发红，身边冒红雾 | `right arm bound in red bandages with glowing red runes, torn dark cloak, jagged greatsword with a blood groove, red mist and glowing red eyes in rage` |
| 灵阵师 | 左臂爬满幽蓝白的符文刺青，缠着一条半透明的锁链；灰色长大衣；刻着符文的长剑；身边绕着几团幽蓝白的小魂火 | `left arm covered in pale ghost-blue rune tattoos with a spectral chain, long grey coat, rune-grooved longsword, small pale blue wisps orbiting` |
| 剑圣 | 白蓝两色的学院外套；高马尾；身上带三把剑（背上大剑、腰间弯刀、后腰短剑）；剑刃边缘一线白金色的光 | `white and azure academy coat, high ponytail, three blades worn: greatsword on the back, curved blade at the hip, short sword at the lower back, white-gold aura along the edge` |
| 重炮手 | 厚重铁甲；背上的架子挂着加农炮和加特林；散热口透出橙光 | `heavy iron armor, back rack holding a cannon and a gatling gun, heat vents glowing orange` |
| 发条师 | 帆布工作围裙，圆形护目镜；背包里塞满上着发条钥匙的小黄铜机器人；几架黄铜小飞机嗡嗡地绕着飞 | `canvas work apron, round goggles, backpack full of tiny brass robots with wind-up keys, brass drones buzzing around` |
| 双枪客 | 暗红短披风；两把转轮手枪；腰带上插着红、蓝、黄几种颜色的子弹；动作像杂技 | `short dark red cape, two revolvers, a belt of red, blue and yellow rounds, acrobatic stance` |
| 元素师 | 长袍镶着红、冰蓝、黄三色的边；三颗元素法球绕身旋转 | `robe trimmed in red, ice blue and yellow, three element orbs orbiting` |
| 召唤师 | 翠绿镶边的长袍；顶端带音叉圆环的法杖；身边跟着小火蜥蜴、小狼崽、小雷鸟；之间连着翠绿的共鸣光线 | `emerald-trimmed robe, staff topped with a tuning-fork ring, a small salamander, a wolf pup and a little thunderbird around, emerald resonance lines between them` |
| 奇术师 | 紫色长袍上是钟表齿轮的纹样；身边浮着一个沙漏和两个圆环传送门；身后拖着淡淡的残影 | `violet robe patterned with clock gears, a floating hourglass and two ring-shaped portals, faint afterimages trailing` |
| 影舞者 | 黑色围巾的末端像影子一样摆动；前臂装着锁链钩；脚下的影子比正常的长，影子边缘有一圈白金色的光 | `black scarf tails that move like shadows, a chain hook on the forearm, a shadow longer than it should be, rimmed with white-gold light` |
| 毒牙 | 斜挎一排绿玻璃药瓶和紫色药瓶；蛇牙形状的匕首；布面罩；病态的黄绿色镶边 | `bandolier of green and purple glass vials, serpent-fang dagger, cloth mask, sickly yellow-green trims` |
| 猎人 | 森林绿的兜帽斗篷，肩上一圈毛皮；长弓和箭袋；腰间挂着捕兽夹、绳索钩爪和一袋草药 | `forest-green hooded cloak with a fur mantle, longbow and quiver, bear trap, grappling hook and herb pouch at the belt` |
| 圣骑士 | 白金色铠甲；塔盾上嵌着一盏圣灯；祈祷时身边升起几圈光环 | `white and gold armor, tower shield set with a holy lantern, rings of light rising while praying` |
| 惩戒骑士 | 黑铁铠甲缠着锁链；背上一只罪匣，缝隙里漏出冷青色的光；行刑大剑。夜罚者形态：墨黑色、有翼的骑士，冷青色的眼睛，胸口一道白金色的裂痕 | `black iron armor wrapped in chains, a reliquary box on the back leaking cold cyan light, executioner greatsword` ／夜罚者：`ink-black winged armored avatar with cold cyan eyes and a white-gold crack on the chest` |
| 龙骑士 | 红铜色鳞纹铠甲；带角的头盔；长枪；身边跟着自己的龙（见下） | `red-bronze scale armor, horned helm, a lance, accompanied by a young red dragon` |

### 龙「火花」（龙骑士的伙伴）

- 平时：红色的幼龙，大小像一条大狗，喉咙和翼膜透出灯火橙的光，一对弯角。
- 骑乘：长到马那么大，背上有鞍。
- 盾形：一面鸢形盾，盾顶是张着嘴的龙头。
- 剑形：一把由红鳞拧成的螺旋钻剑，龙头构成护手。
- 翼形：骑士背后的一对红色龙翼。
- 解放：飞在骑士身边。
- EN：`young crimson dragon the size of a large dog, ember-orange glowing throat and wing membranes, curled horns` ／盾形：`kite shield topped with an open-mouthed dragon head breathing fire` ／剑形：`spiral drill blade of twisted red scales with a dragon head forming the guard` ／翼形：`pair of crimson dragon wings on a knight's back`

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
| 奥德里克国王 | 40 | 熄灭在王座上的老国王，王冠歪在一边，袍子褪成灰色 | `old king slumped on a throne, crown askew, robes faded grey, cold cyan veins, gothic sealed chapel` |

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

## 首领

M1 的三个首领（老霍克、巴克、哈罗德）共用小样里首领的外形和招式，只换名字和配色；M2 起按下面的卡重画。
- 老霍克：沿用小样首领的原配色。胸口发光的那块就是他的灯。
- “火桶”巴克：主体 `#7a4b2a`，亮部 `#a8703f`，暗部 `#4a2c18`，点缀 `#d92b2b`（红头巾）。
- 铁笼匠哈罗德：主体 `#3a4a8a`，亮部 `#5a6aa8`，暗部 `#252f52`，点缀 `#c9a24a`（黄铜）。

**“火桶”巴克**（约 66）
- 三点：铁桶头盔上开着两道眼缝；背上绑着一只引线点着的炸药桶（弱点）；手里一把巨大的木槌。
- 其余：红头巾，打满补丁的皮甲。活人，没有熄灭。
- EN：`huge bandit chief wearing an iron bucket helmet with eye slits, a powder keg with a lit fuse strapped to his back, giant wooden mallet, red bandana, patched leather armor`

**铁笼匠哈罗德**（约 66）
- 三点：瘦高的工匠，星塔长袍破破烂烂；黄铜护目镜；一只巨大的铁手套，上面嵌着发光的调音水晶（弱点）。
- 其余：熄灭的灰色和冷青纹路。身后是那只巨大的铁笼。
- EN：`gaunt engineer in tattered star-tower robes, brass goggles, a huge iron gauntlet set with a glowing tuning crystal, greyed skin with cold cyan veins, a giant broken iron cage behind`

**大工头**（约 80，宽约 90）
- 三点：巨大的发条采矿机，两条冲压铁臂；肚子是一座锅炉（弱点）；驾驶舱里坐着熄灭的格林。
- EN：`giant clockwork mining machine with two stamping iron arms, a glowing boiler belly, a cockpit with a greyed-out operator inside, rails and ore carts`

**“黄铜亲王”鲍尔**（人约 40，王座宽约 80）
- 三点：富态的商人，金牙，单片眼镜；描金的黄铜铠甲套在丝绸外面；坐在一架装着两门小炮的蒸汽王座上，王座下面的锅炉是弱点。
- EN：`plump merchant prince with gold teeth and a monocle, gilded brass armor over silk, riding a brass steam throne fitted with two small cannons, a glowing boiler under the throne, baroque decoration`

**雷纳德**（约 62）
- 三点：年轻的圣骑士团长，短短的金发；白金色铠甲和白披风；塔盾上嵌着一盏圣灯（弱点）。
- EN：`young earnest paladin commander with short blond hair, white and gold armor, white cape, tower shield set with a holy lantern`

**赛勒斯**（约 62）
- 三点：瘦高的大法师，长袍上是星图；半边脸和胡子是老的、白的，另半边是年轻的、黑的（时间实验留下的）；身后浮着一座巨大的沙漏引擎（弱点）。
- EN：`tall thin archmage in a robe of star charts, one half of his face and beard old and white, the other half young and dark, a huge floating hourglass engine behind him, astronomical clock gears`

**维克多**（约 64）
- 三点：光头带疤的大审判官，黑铁铠甲缠满锁链；背上的罪匣是弱点；一把行刑大剑。
- 夜罚者形态（约 80）：墨黑色、有翼的骑士，冷青色的眼睛，罪匣敞开着。
- EN：`grand inquisitor with a scarred bald head, black iron armor wrapped in chains, a glowing reliquary box on his back, executioner greatsword, gothic crypt` ／夜罚者：`ink-black winged armored avatar with cold cyan eyes and an open glowing reliquary`

**守阶人赛琳娜**（约 64）
- 三点：熄灭的龙骑士，灰色铠甲；她的龙和她融在一起，化成背后的一对灰翼和手里的螺旋长枪；枪尖上龙的眼睛是弱点。
- EN：`greyed-out dragon knight woman, her dragon fused into grey wings on her back and a spiral lance in her hands, the dragon's eye on the lance glowing, cold cyan veins, crystal stairway`

**大主教奥古斯丁**（约 60）
- 三点：须发皆白、腰板笔直的老人；素白长袍，没有任何装饰；手持摘星杖，杖头是一只空的笼形宝珠（弱点）。
- EN：`upright white-bearded archbishop in a plain white robe, holding a tall staff topped with an empty cage-shaped orb, ruined gothic observatory floating in the sky`

**你的影子**（终幕，约 120）
- 三点：一个和主角一模一样的巨大影子，墨黑色、边缘发冷青色的光；红围巾变成一缕黑烟；胸口是一个星形的空洞（弱点，吸气时发光）。
- 其余：剪影跟着玩家当前的职业变化。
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
| 失控发条兵 | 18×30 | 失控的黄铜采矿机器人；一只钻头手；冒着蒸汽 | `runaway brass mining robot with a drill hand, leaking steam` |
| 劫匪喽啰、火枪劫匪 | 16×36 | 星屑劫匪：破皮甲，红头巾，木棒或火枪（活人，打倒后跪地认输） | `scruffy bandits with red bandanas, clubs or muskets` |
| 夜魇（精英） | 30×44 | 没有固定形状的影子，只有一只冷青色的眼睛 | `shapeless shadow wraith with a single cold cyan eye, ink dripping` |
| 星骸魔像（精英） | 32×48 | 坑里的岩石堆成的魔像，胸口嵌着一块星核（弱点） | `rock golem built from crater stones, a glowing star shard core in its chest` |
| 晨曦卫兵、审判官 | 16×40 | 白金铠甲的教会卫兵；黑铁锁链的审判官（活人，打倒后认输） | `church guards in white and gold armor` ／`inquisitors in black iron with chains` |
| 星塔傀儡 | 20×40 | 星塔的魔法傀儡，身体是黄铜和水晶 | `arcane construct of brass and crystal` |
| 时之残影 | 16×38 | 半透明的紫色人影，动作会倒着放 | `translucent violet afterimage of a mage moving in reverse` |

## 场景

每个场景三层：远景（夜空和天洞）、中景、地面。室外都能看见天洞往下滴墨。

| 地点 | 画什么 | EN |
|---|---|---|
| 落星镇 | 心坑边上的哥特式小镇，石头房子和木梁，家家挂灯；中央一座长明灯塔；一条摆满灰像的小巷；镇外夜雾在爬，镇里是暖色 | `gothic frontier town of stone and timber at night, lanterns on every door, a tall beacon tower in the square, an alley lined with grey statues, cold mist crawling outside, warm light inside, a vast crater beyond` |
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

只在设定里出现的地方（以后的职业和地区用）：北境雪原（雪、狼、血誓部的帐篷）、剑冢（插满剑的古战场）、龙脊山（火山和龙巢）、鸦巢（下城区的地下迷宫）、灰林猎人小屋（林中木屋，挂满兽皮和陷阱）。

## 剑士的史诗武器

都是大剑，约 30 像素长。

| 名字 | 三点 |
|---|---|
| 流星雨 | 深蓝色的剑身里嵌着星星点点的星屑；挥动时洒下星光；剑格是一颗四角星 |
| 雷鸣 | 剑脊上一道闪电状的银线；剑身周围爬着细小的电弧 |
| 回旋 | 剑身细长，绕着三道不落地的光环 |
| 破绽 | 通体乌黑，平时没有任何光；只有打断成功时整把剑亮一下 |
| 饮血者 | 暗红色的剑身上有血槽，血槽里的血会流动 |
| 镇魂 | 剑身上刻满符文，剑柄挂着一串魂灯 |
| 千刃 | 剑身像是由许多片薄刃叠成的，挥动时会散开再合拢 |

## 特效

| 特效 | 画什么 |
|---|---|
| 点亮 | 白金色的火花炸开，颜色从被打中的地方涌回去，灰色的碎屑一片片剥落 |
| 打断 | 弱点由暗金变成星光白并闪烁；打断成功时迸出一团白金色的碎光，弹出“打断！” |
| 夜雾 | 墨黑色、边缘发冷青色的雾，贴着地面爬，碰到的东西颜色变灰 |
| 史诗掉落 | 一道金色光柱，柱顶有一颗四角星的影子，伴随一声清亮的星鸣 |
| 陨落和重燃 | 主角碎成白金色的火花往上飘；在灯塔的灯火里重新聚起来，走出来 |
| 吸收星核 | 首领身上的星核飞出来，绕着主角转一圈，钻进胸口的印记 |
| 觉醒 | 身后炸开一颗巨大的四角星，配合各分支自己的特效 |
| 法阵（灵阵师） | 地上一个发着幽蓝白光的圆形符文阵，阵里有一个半透明的亡灵 |
| 龙形切换（龙骑士） | 龙化成一团火焰，再在新的位置凝成新的形状 |
| 夜罚者变身（惩戒骑士） | 罪匣打开，冷青色的长夜涌出来包住骑士，长出翅膀 |

## 界面

- 强调色用星光金；面板底色用夜空蓝和深靛；边框是铁艺花纹和尖拱。
- 生命条是红色，魔力条是蓝色。
- 图标的母题：星、灯笼、剑、盾。
- 标题字用粗重的衬线字形，带哥特式的装饰；“坠星”两个字里，“星”字的一点画成一颗拖着尾巴坠落的星。

## 关键画面

用于标题画面、结局卡和将来的商店页。按“立绘和关键画面”的模板生成。生成 K9 的《新月》时，把“不要”里的 moon 去掉。

| 编号 | 名字 | 画什么 | EN |
|---|---|---|---|
| K1 | 标题图 | 诺瓦的背影，剑扛在肩上，站在心坑边上；头顶的星空里有一个巨大的黑洞往下滴墨；身后是落星镇的灯火 | `back view of a young adventurer with star-white hair and a long red scarf, greatsword on the shoulder, standing at the edge of a vast crater, a huge black hole in the starry sky dripping ink, the lights of a gothic town behind` |
| K2 | 摘星仪式 | 观星台上站着四个人：国王、大主教、大法师、行会会长；一只巨大的铁笼吊在半空，一颗星被拽了下来，拖着光 | `four robed figures on a gothic observatory at night, a giant iron cage hanging in the air, a star being dragged down from the sky trailing light` |
| K3 | 捡到 | 冒烟的坑底，玛格举着灯，从碎石里抱起一个发光的婴儿 | `a lamplighter woman holding up a lantern in a smoking crater, lifting a glowing baby from the rubble` |
| K4 | 落星镇 | 夜里整条街灯火通明 | `the gothic town street fully lit at night, crowded, lanterns everywhere` |
| K5 | 铁笼 | 灰烬林里那只巨大的空铁笼，诺瓦站在笼子前面 | `the young adventurer standing before a giant empty iron cage in an ash-white forest` |
| K6 | 觉醒 | 镜湖上倒映着满是黑洞的星空，诺瓦举起武器，光从胸口迸发出来 | `a young adventurer raising a weapon over a mirror-still lake reflecting a sky full of black holes, light bursting from the chest` |
| K7 | 请帖 | 落星镇门口，雷纳德和一排圣骑士；门里是举着灯的镇民；中间一根挂着请帖的旗杆 | `paladins outside a lantern-lit town gate, townsfolk holding lanterns inside, a banner pole with a letter between them` |
| K8 | 刑台 | 维克多的行刑剑举在半空，诺瓦的剑砸在他背后的罪匣上，火星四溅 | `a greatsword striking the reliquary on an inquisitor's back as his executioner blade is raised, sparks flying, gothic crypt` |
| K9 | 三个结局 | 《归天》：一颗新星升起，天洞一个个合上。《斩影》：巨大的影子碎裂，天洞还在，家家户户点着灯。《新月》：一轮银白色的月亮第一次升起 | `three endings: a new bright star rising as black holes close; a giant shadow shattering above lantern-lit homes; a silver moon rising for the first time` |
