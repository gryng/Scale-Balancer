export interface ThemePrompt {
  id: string;
  text: string;
  category: string;
  sampleA?: string;
  sampleB?: string;
}

export const THEME_DECK: ThemePrompt[] = [
  // 仕様書サンプルテーマ
  { id: 'color', text: '好きな色', category: '定番', sampleA: '黒', sampleB: '青' },
  { id: 'holiday', text: '休みができたら何がしたい？', category: 'ライフスタイル', sampleA: '旅行', sampleB: '爆睡' },
  { id: 'fruit', text: '好きなフルーツは？', category: 'グルメ', sampleA: 'いちご', sampleB: 'みかん' },
  { id: 'desert-island', text: '無人島に1つだけ持っていくなら', category: 'もしも', sampleA: 'ナイフ', sampleB: 'ライター' },
  { id: 'breakfast', text: '朝ごはんにこれがあると嬉しい', category: 'グルメ', sampleA: '目玉焼き', sampleB: '味噌汁' },
  { id: 'gift', text: 'もらって嬉しいプレゼント', category: '日常', sampleA: '食べ物・消えもの', sampleB: '形に残るもの' },
  { id: 'superpower', text: 'もし超能力が1つ使えるなら', category: 'もしも', sampleA: '瞬間移動', sampleB: '透明人間' },

  // グルメ・食の好み
  { id: 'curry-topping', text: '好きなカレーのトッピング', category: 'グルメ', sampleA: 'とんかつ', sampleB: 'チーズ' },
  { id: 'sweet', text: '甘いものを食べるなら', category: 'グルメ', sampleA: '和菓子', sampleB: '洋菓子' },
  { id: 'drink', text: '好きな飲み物', category: 'グルメ', sampleA: 'コーヒー', sampleB: 'お茶' },
  { id: 'convenience-snack', text: 'コンビニでつい買ってしまうもの', category: 'グルメ', sampleA: 'ホットスナック', sampleB: 'スイーツ' },
  { id: 'curry', text: 'カレーの具材で外せないのは', category: 'グルメ', sampleA: 'お肉', sampleB: 'じゃがいも' },
  { id: 'sushi-neta', text: '回転寿司で最初に頼むネタ', category: 'グルメ', sampleA: 'サーモン', sampleB: 'マグロ' },
  { id: 'travel-food', text: '旅行で食べたいのは', category: 'グルメ', sampleA: '海鮮', sampleB: 'ご当地ラーメン' },
  { id: 'noodle', text: '最強の麺類は', category: 'グルメ', sampleA: 'ラーメン', sampleB: 'パスタ' },
  { id: 'misdo', text: 'ミスドの最強メニューは？', category: 'グルメ', sampleA: 'ポン・デ・リング', sampleB: 'オールドファッション' },

  // ライフスタイル・性格
  { id: 'refresh', text: 'リフレッシュしたいときは？', category: 'ライフスタイル', sampleA: '温泉・サウナ', sampleB: '自然の中で散歩' },
  { id: 'small-joy', text: 'ちょっと嬉しいこと', category: 'ライフスタイル', sampleA: '信号に全部青で通れる', sampleB: 'レジがすぐ空く' },
  { id: 'sudden-day-off', text: '急な休みの日、何する？', category: 'ライフスタイル', sampleA: '昼まで寝る', sampleB: '映画やカフェに行く' },
  { id: 'pet', text: '飼うならどっちの動物？', category: 'ライフスタイル', sampleA: '犬', sampleB: '猫' },
  { id: 'home-area', text: '住むならどっち？', category: 'ライフスタイル', sampleA: '都会のど真ん中', sampleB: '自然豊かな田舎' },
  { id: 'room-point', text: '引っ越す時、部屋選びのポイントは？', category: 'ライフスタイル', sampleA: '駅からの近さ', sampleB: '部屋の広さ' },

  // エンタメ・カルチャー
  { id: 'favorite-movie', text: '好きな映画', category: 'エンタメ', sampleA: 'ジブリ作品', sampleB: 'ハリウッド大作' },
  { id: 'favorite-artist', text: '好きなアーティスト', category: 'エンタメ', sampleA: '米津玄師', sampleB: 'Mrs. GREEN APPLE' },
  { id: 'reread-manga', text: 'たまに読み返したくなる漫画', category: 'エンタメ', sampleA: 'スラムダンク', sampleB: 'ONE PIECE' },
  { id: 'favorite-game', text: '実は好きなゲーム', category: 'エンタメ', sampleA: 'マリオカート', sampleB: 'ポケモン' },
  { id: 'disney-ride', text: '好きなディズニーランド・シーのアトラクション', category: 'エンタメ', sampleA: 'スプラッシュ・マウンテン', sampleB: 'ソアリン' },
  { id: 'favorite-character', text: '好きなキャラクター', category: 'エンタメ', sampleA: 'ピカチュウ', sampleB: 'ちいかわ' },
  { id: 'youtube-tv', text: '動画コンテンツで見がちなジャンル', category: 'エンタメ', sampleA: 'バラエティ・お笑い', sampleB: '解説・ドキュメンタリー' },

  // もしも・究極の二択系
  { id: 'time-machine', text: 'タイムマシンで行くなら', category: 'もしも', sampleA: '過去', sampleB: '未来' },
  { id: 'lottery', text: '宝くじで1億円当たったら', category: 'もしも', sampleA: '堅実に貯金・投資', sampleB: '豪快に使う' },
  { id: 'world-travel', text: '海外旅行に行くなら', category: 'もしも', sampleA: 'ヨーロッパ', sampleB: 'リゾート・南国' },
  { id: 'animal-talk', text: '1日だけなれるなら', category: 'もしも', sampleA: '空を飛ぶ鳥', sampleB: '海を泳ぐイルカ' },
  { id: 'work-style', text: '理想の働き方', category: 'もしも', sampleA: '完全リモートワーク', sampleB: 'オフィス出社で交流' },
  { id: 'language', text: '一瞬でマスターできるなら', category: 'もしも', sampleA: '世界中の言語', sampleB: 'あらゆる楽器' },
  { id: 'fantasy-job', text: 'RPGの世界で選ぶ職業', category: 'もしも', sampleA: '剣士・戦士', sampleB: '魔法使い' },
  { id: 'free-month', text: '1ヶ月まるまる自由な休みがあったら', category: 'もしも', sampleA: '日本・世界一周', sampleB: '趣味に引きこもる' },

  // 日常・コミュニケーション
  { id: 'message-style', text: '連絡ツールで好むのは', category: '日常', sampleA: 'テキストメッセージ', sampleB: '電話・通話' },
  { id: 'dining-style', text: '外食するときの店選び', category: '日常', sampleA: 'いつもの定番店', sampleB: '行ったことない新規開拓' },
  { id: 'party-role', text: '飲み会・集まりでのポジション', category: '日常', sampleA: '話し役・盛り上げ役', sampleB: '聞き役・ツッコミ役' },
  { id: 'school-subject', text: '学生時代に好きだった科目', category: '日常', sampleA: '理系（数学・理科）', sampleB: '文系（国語・社会）' },
  { id: 'sports', text: 'スポーツはどっち派？', category: '日常', sampleA: '観戦する派', sampleB: '自分で体を動かす派' },
  { id: 'overcome', text: '克服するなら', category: '日常', sampleA: '高所恐怖症', sampleB: '虫が苦手' },
  { id: 'truly-scary', text: '本当に怖いのは', category: '日常', sampleA: '幽霊・心霊現象', sampleB: '生きている人間' },
  { id: 'fashion', text: '服を選ぶときに重視すること', category: '日常', sampleA: 'デザイン・おしゃれさ', sampleB: '着心地・動きやすさ' },
  { id: 'cool-word', text: 'かっこいいと思う言葉は', category: '日常', sampleA: '一騎当千', sampleB: '明鏡止水' },
  { id: 'procrastinate', text: '後回しにしがちなのは', category: '日常', sampleA: '部屋の片付け', sampleB: 'メール・連絡の返信' },
];

export function pickRandomTheme(usedTexts: Set<string>, excludeText?: string): ThemePrompt {
  const unused = THEME_DECK.filter(
    (t) => !usedTexts.has(t.text) && (!excludeText || t.text !== excludeText)
  );
  const pool = unused.length > 0
    ? unused
    : THEME_DECK.filter((t) => !excludeText || t.text !== excludeText);
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? THEME_DECK[0];
}
