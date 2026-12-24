export type Phase = "lobby" | "talent" | "playing" | "ended";

export interface Talent {
  id: string;
  name: string;
  mark: string;
  description: string;
}

export interface Item {
  id: string;
  name: string;
  mark: string;
  description: string;
}

export interface RoundEvent {
  id: string;
  name: string;
  description: string;
}

export const TALENTS: Talent[] = [
  {
    id: "quickdraw",
    name: "快手",
    mark: "01",
    description: "每轮第一次使用道具不计入额度。",
  },
  {
    id: "ballistician",
    name: "沉着装填",
    mark: "02",
    description: "本局第一次重新装弹不消耗主行动。",
  },
  {
    id: "spotlight",
    name: "聚光灯宠儿",
    mark: "03",
    description: "每局第一次触发聚光灯效应时，额外获得一件随机道具。",
  },
  {
    id: "scavenger",
    name: "拾荒人",
    mark: "04",
    description: "开局多带一件随机道具。",
  },
  {
    id: "ironcoat",
    name: "铁皮外套",
    mark: "05",
    description: "开局带有一层防弹插板。",
  },
  {
    id: "gambler",
    name: "老练赌客",
    mark: "06",
    description: "每轮开始时，得知自己下一发的弹种。",
  },
  {
    id: "medic",
    name: "夜班医护",
    mark: "07",
    description: "首次降至 1 点耐久时，立即恢复 1 点。",
  },
  {
    id: "deflector",
    name: "偏转手",
    mark: "08",
    description: "每局第一次遭遇集火时，自动令攻击跳弹。",
  },
  {
    id: "doublepocket",
    name: "双层口袋",
    mark: "10",
    description: "道具持有上限提高到 4 件。",
  },
  {
    id: "duelist",
    name: "决斗家",
    mark: "11",
    description: "本局第一次打出实弹时额外造成 1 点伤害。",
  },
  {
    id: "lucky",
    name: "幸运偏差",
    mark: "12",
    description: "每轮第一次打出空弹后，有 50% 概率获得一件随机道具。",
  },
  {
    id: "heavyhand",
    name: "硬骨头",
    mark: "13",
    description: "开局额外获得 1 点耐久。",
  },
  {
    id: "fateweaver",
    name: "命运织工",
    mark: "14",
    description: "使用命运硬币时，有利结果概率提高到 80%；选择此天赋时立刻获得一枚命运硬币。",
  },
  {
    id: "laststand",
    name: "绝境翻盘",
    mark: "15",
    description: "本局第一次受到致命伤害时，有 35% 概率保留 1 点耐久。",
  },
  {
    id: "luckyguard",
    name: "幸运护符",
    mark: "16",
    description: "每轮第一次受到实弹伤害时，有 25% 概率抵消 1 点伤害。",
  },
  {
    id: "steadyhand",
    name: "稳枪手",
    mark: "稳",
    description: "每轮第一次打出空弹时，有 40% 概率扳回实弹。",
  },
  {
    id: "trickreload",
    name: "拆弹巧手",
    mark: "拆",
    description: "每轮第一次重新装弹不消耗主行动。",
  },
  {
    id: "frugal",
    name: "精打细算",
    mark: "省",
    description: "每轮第一次付费使用道具时，有 40% 概率不计入额度。",
  },
  {
    id: "packrat",
    name: "囤货客",
    mark: "囤",
    description: "道具持有上限提高到 5 件。",
  },
  {
    id: "executioner",
    name: "收割者",
    mark: "收",
    description: "每次淘汰对手后恢复 1 点耐久，最多恢复到耐久上限。",
  },
  {
    id: "secondwind",
    name: "回光客",
    mark: "回",
    description: "每轮第一次降至 1 点耐久或更低时，恢复 1 点。",
  },
  {
    id: "berserker",
    name: "孤注武者",
    mark: "狂",
    description: "以 2 点耐久开局；每轮第一次打出实弹额外造成 1 点伤害。",
  },
  {
    id: "bodyguard",
    name: "护桌人",
    mark: "护",
    description: "每轮第一次受到实弹伤害时，有 35% 概率抵消 1 点。",
  },
  {
    id: "stalker",
    name: "猎迹者",
    mark: "猎",
    description: "连续两次对同一对手开火时，第二次若为实弹则额外造成 1 点伤害；每轮限一次。",
  },
  {
    id: "bountyhunter",
    name: "悬赏客",
    mark: "赏",
    description: "每次淘汰对手时，有 50% 概率获得随机道具。",
  },
  {
    id: "slowburn",
    name: "余烬酒客",
    mark: "余",
    description: "每轮第一次重新装弹时，有 40% 概率恢复 1 点耐久。",
  },
  {
    id: "watchful",
    name: "听风人",
    mark: "听",
    description: "每轮第一次被实弹瞄准时，有 35% 概率令其变为空弹。",
  },
  {
    id: "tavernregular",
    name: "酒馆常客",
    mark: "常",
    description: "每轮开始时，有 30% 概率获得一件随机道具。",
  },
  {
    id: "catlike",
    name: "猫步客",
    mark: "轻",
    description: "每轮第一次受到致命伤害时，有 30% 概率以 1 点耐久活下。",
  },
  {
    id: "hotblood",
    name: "热血客",
    mark: "热",
    description: "耐久首次降至 1 点或更低后，下一发实弹额外造成 1 点伤害。",
  },
];

export const ITEMS: Item[] = [
  {
    id: "plate",
    name: "防弹插板",
    mark: "护",
    description: "抵挡下一次实弹命中。",
  },
  {
    id: "patch",
    name: "急救贴",
    mark: "+",
    description: "恢复 1 点耐久，不能超过你的耐久上限。",
  },
  {
    id: "lens",
    name: "读弹镜",
    mark: "◉",
    description: "查看自己下一发的弹种。",
  },
  {
    id: "beer",
    name: "退膛啤酒",
    mark: "啤",
    description: "退出自己当前未发射的一发子弹，只把弹种告诉你自己。",
  },
  {
    id: "coin",
    name: "跳弹硬币",
    mark: "↗",
    description: "令下一次命中你的实弹跳向随机存活玩家。",
  },
  {
    id: "shuffle",
    name: "洗牌铃",
    mark: "⟳",
    description: "随机重排自己尚未打出的弹膛。",
  },
  {
    id: "jammer",
    name: "干扰火花",
    mark: "×",
    description: "指定一名玩家；他下一发实弹会变为空弹。",
  },
  {
    id: "speedloader",
    name: "快速装弹器",
    mark: "装",
    description: "立刻装入一组全新弹药，不占用主行动。",
  },
  {
    id: "tonic",
    name: "暖身药剂",
    mark: "暖",
    description: "恢复 2 点耐久，不能超过你的耐久上限。",
  },
  {
    id: "cigarette",
    name: "香烟",
    mark: "烟",
    description: "只有弹匣打空后才能使用，恢复 1 点耐久。",
  },
  {
    id: "handcuffs",
    name: "手铐",
    mark: "铐",
    description: "指定一名对手，让他下次轮到行动时跳过。",
  },
  {
    id: "expiredmedicine",
    name: "过期药",
    mark: "药",
    description: "50% 恢复 2 点耐久，50% 损失 1 点耐久。",
  },
  {
    id: "smoke",
    name: "烟雾护幕",
    mark: "雾",
    description: "抵挡下一次实弹命中。",
  },
  {
    id: "fatecoin",
    name: "命运硬币",
    mark: "命",
    description: "抛出后 50% 恢复 1 点耐久，50% 损失 1 点耐久；可能致命。",
  },
  {
    id: "wilddie",
    name: "百面骰",
    mark: "骰",
    description: "35%恢复1点耐久，25%获得插板，25%获得随机道具，15%损失1点耐久。",
  },
  {
    id: "reverse",
    name: "逆命弹",
    mark: "逆",
    description: "反转自己下一发子弹的弹种：实弹变空弹，空弹变实弹。",
  },
  {
    id: "pocketwatch",
    name: "停摆怀表",
    mark: "时",
    description: "下一次受到致命伤害时，有 50% 概率保留 1 点耐久。",
  },
  {
    id: "burst",
    name: "连发装置",
    mark: "连",
    description: "下次开火连续打出两发；至少需要两发剩余弹药。",
  },
  {
    id: "overcharge",
    name: "火药加码",
    mark: "爆",
    description: "下一发实弹额外造成 1 点伤害。",
  },
  {
    id: "reserve",
    name: "备用弹壳",
    mark: "备",
    description: "向弹膛补入两发随机弹种，最多保留 8 发。",
  },
  {
    id: "voucher",
    name: "续杯券",
    mark: "券",
    description: "本轮可以无限次使用道具。",
  },
  {
    id: "mark",
    name: "悬赏标记",
    mark: "标",
    description: "指定一名对手；其下次受到的实弹伤害增加 1 点。",
  },
  {
    id: "swindle",
    name: "扒手袖口",
    mark: "偷",
    description: "从指定对手背包随机偷走一件道具。",
  },
  {
    id: "blankseal",
    name: "哑火封条",
    mark: "哑",
    description: "令自己下一发子弹必为空弹。",
  },
  {
    id: "luckyshot",
    name: "银弹预言",
    mark: "银",
    description: "令自己下一发子弹必为实弹。",
  },
  {
    id: "highroller",
    name: "豪赌圣杯",
    mark: "赌",
    description: "四选一随机结果：恢复 1 点、获得插板、获得道具或损失 1 点。",
  },
  {
    id: "silverbullet",
    name: "穿甲弹",
    mark: "穿",
    description: "下一发实弹无视防弹插板。",
  },
  {
    id: "mirrorplate",
    name: "镜面护符",
    mark: "镜",
    description: "抵挡下一发实弹，并反转攻击者的下一发弹种。",
  },
  {
    id: "contract",
    name: "血契酒票",
    mark: "契",
    description: "损失 1 点耐久，换取两件随机道具；不能致死。",
  },
  {
    id: "snapshot",
    name: "窥弹符",
    mark: "窥",
    description: "查看指定对手的下一发弹种，仅自己可见。",
  },
];

export const ROUND_EVENTS: RoundEvent[] = [
  {
    id: "supply",
    name: "补给空投",
    description: "一名背包未满的玩家捡到随机道具。",
  },
  {
    id: "spotlight",
    name: "聚光灯偏移",
    description: "本轮第一发命中的实弹额外造成 1 点伤害。",
  },
  {
    id: "static",
    name: "霜雪之夜",
    description: "本轮每人第一次使用道具不计入额度。",
  },
  {
    id: "quiet",
    name: "静场",
    description: "没有额外规则，专注行动。",
  },
  {
    id: "awakening",
    name: "灵感迸发",
    description: "随机一位夜客从三项新天赋中选择一项。",
  },
  {
    id: "lastcall",
    name: "最后一杯",
    description: "每位夜客本轮第一次重新装弹不消耗主行动。",
  },
  {
    id: "bounty",
    name: "悬赏时刻",
    description: "本轮首位造成伤害的夜客获得一件随机道具。",
  },
  {
    id: "bloodmoon",
    name: "血月当空",
    description: "本轮每发实弹都造成 2 点伤害。",
  },
  {
    id: "crosswind",
    name: "偏航气流",
    description: "本轮每位玩家的第一发子弹都有 25% 概率反转弹种。",
  },
  {
    id: "luckybreak",
    name: "好运连庄",
    description: "本轮首次打出空弹有 35% 概率获得道具；首次造成实弹伤害有 15% 概率恢复 1 点耐久。",
  },
  {
    id: "jackpot",
    name: "酒馆分红",
    description: "每位存活玩家各有 25% 概率立刻获得一件随机道具。",
  },
  {
    id: "blackout",
    name: "烛火熄灭",
    description: "本轮隐藏下一发弹种提示，弹药数量仍正常显示。",
  },
  {
    id: "rapidfire",
    name: "连发回合",
    description: "每位玩家本轮第一次开火都会追加一发。",
  },
  {
    id: "doubletime",
    name: "续杯时刻",
    description: "本轮每位玩家的道具使用额度增加 1 次。",
  },
  {
    id: "moonshield",
    name: "月光护幕",
    description: "本轮每位玩家第一次受到实弹命中时，抵消 1 点伤害。",
  },
  {
    id: "openbar",
    name: "掌柜請客",
    description: "本轮每位玩家第一次使用道具不计入额度。",
  },
  {
    id: "reversehour",
    name: "逆时针",
    description: "本轮每位玩家的第一发子弹都会反转弹种。",
  },
  {
    id: "tavernstock",
    name: "后厨开仓",
    description: "每位存活玩家各有 50% 概率获得一件随机道具。",
  },
  {
    id: "bountywave",
    name: "连环悬赏",
    description: "本轮每位玩家第一次造成伤害后，获得一件随机道具。",
  },
  {
    id: "lastdance",
    name: "最后一舞",
    description: "本轮每位玩家第一次受到致命伤害时，有 20% 概率以 1 点耐久活下。",
  },
  {
    id: "prizefight",
    name: "拳台之夜",
    description: "本轮每位玩家第一次打出实弹时，额外造成 1 点伤害。",
  },
  {
    id: "poker",
    name: "全场梭哈",
    description: "每位玩家本轮第一次打出空弹时，有 50% 概率获得随机道具。",
  },
];

export interface PrivatePlayer {
  id: string;
  name: string;
  nickname?: string;
  characterKey?: string;
  host?: boolean;
  online: boolean;
  health: number;
  alive: boolean;
  talentId: string | null;
  bonusTalentId: string | null;
  inventoryCount: number;
  shotsFired: number;
  attackedByCount: number;
  jammed: boolean;
}

export interface PublicRoom {
  code: string;
  phase: Phase;
  round: number;
  players: PrivatePlayer[];
  turnPlayerId: string | null;
  order: string[];
  eventId: string;
  logs: LogEntry[];
  winnerId: string | null;
  spectatorCount: number;
  deadlineAt: number | null;
  talentDraftPlayerId: string | null;
  readyCount: number;
}

export type Effect =
  | { type: "shot"; source: string; aim: string; target: string; live: boolean; damage: number }
  | { type: "loot" | "focus" | "use"; target: string };

export interface LogEntry {
  id: string;
  text: string;
  kind: "system" | "shot" | "item" | "event" | "danger";
  round: number;
  at: number;
  fx?: Effect;
}

export interface SelfState {
  id: string;
  host?: boolean;
  ready: boolean;
  talentId: string | null;
  health: number;
  talentChoices: string[];
  bonusTalentId: string | null;
  items: string[];
  itemUses: number;
  paidItemUses: number;
  itemLimit: number;
  unlimitedItemsThisRound: boolean;
  freeItemAvailable: boolean;
  usedItemsThisRound: number;
  nextBullet: boolean | null;
  shotsFired: number;
  liveRemaining: number;
  ammoRemaining: number;
  blankRemaining: number;
  bonusPeekUsed: boolean;
  hasArmor: boolean;
  hasRedirect: boolean;
  jammed: boolean;
  activeEffects: ActiveEffect[];
  privateLogs: LogEntry[];
}

export interface ActiveEffect {
  id: string;
  name: string;
  description: string;
  category: "defense" | "offense" | "fortune" | "ammo" | "utility" | "control";
  source: "talent" | "item";
}

export type RoomMessage =
  | { type: "state"; room: PublicRoom; self: SelfState | null; isSpectator: boolean }
  | { type: "kicked"; message: string }
  | { type: "error"; message: string };

export type ClientMessage =
  | { type: "start"; fill?: boolean }
  | { type: "choose_talent"; talentId: string }
  | { type: "timeout" }
  | { type: "action"; action: "fire"; targetId: string }
  | { type: "action"; action: "reload" }
  | { type: "use_item"; itemId: string; targetId?: string }
  | { type: "kick"; targetId: string }
  | { type: "rename"; name: string }
  | { type: "leave" };
