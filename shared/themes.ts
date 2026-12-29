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
  { id: 'last-meal', text: '最後の晩餐に食べたいジャンル', category: 'グルメ', sampleA: '寿司', sampleB: '焼肉' },
  { id: 'desert-island', text: '無人島に1つだけ持っていくなら', category: 'もしも', sampleA: 'ナイフ', sampleB: 'ライター' },
  { id: 'breakfast', text: '朝ごはんといえば', category: 'グルメ', sampleA: 'ごはん派', sampleB: 'パン派' },
  { id: 'gift', text: 'もらって嬉しいプレゼント', category: '日常', sampleA: '食べ物・消えもの', sampleB: '形に残るもの' },
  { id: 'superpower', text: 'もし超能力が1つ使えるなら', category: 'もしも', sampleA: '瞬間移動', sampleB: '透明人間' },

  // グルメ・食の好み
  { id: 'ramen', text: 'ラーメンの味といえば', category: 'グルメ', sampleA: '醤油', sampleB: '豚骨' },
  { id: 'sweet', text: '甘いものを食べるなら', category: 'グルメ', sampleA: '和菓子', sampleB: '洋菓子' },
  { id: 'drink', text: '普段よく飲む飲み物', category: 'グルメ', sampleA: 'コーヒー', sampleB: 'お茶' },
  { id: 'convenience-snack', text: 'コンビニでつい買ってしまうもの', category: 'グルメ', sampleA: 'ホットスナック', sampleB: 'スイーツ' },
  { id: 'curry', text: 'カレーの具材で外せないのは', category: 'グルメ', sampleA: 'お肉', sampleB: 'じゃがいも' },
  { id: 'sushi-neta', text: '回転寿司で最初に頼むネタ', category: 'グルメ', sampleA: 'サーモン', sampleB: 'マグロ' },
  { id: 'spicy-sweet', text: '味の好みとして強いのは', category: 'グルメ', sampleA: '辛いもの', sampleB: '甘いもの' },
  { id: 'noodle', text: '麺類で一番好きなのは', category: 'グルメ', sampleA: 'うどん', sampleB: 'パスタ' },
  { id: 'icecream', text: 'アイスの定番フレーバー', category: 'グルメ', sampleA: 'バニラ', sampleB: 'チョコ' },

  // ライフスタイル・性格
  { id: 'season', text: '一番好きな季節', category: 'ライフスタイル', sampleA: '夏', sampleB: '冬' },
  { id: 'time-of-day', text: '自分が元気な時間帯', category: 'ライフスタイル', sampleA: '朝型', sampleB: '夜型' },
  { id: 'indoor-outdoor', text: '休日の過ごし方の傾向', category: 'ライフスタイル', sampleA: 'インドア', sampleB: 'アウトドア' },
  { id: 'pet', text: '飼うならどっちの動物？', category: 'ライフスタイル', sampleA: '犬', sampleB: '猫' },
  { id: 'home-area', text: '将来住むならどんな場所？', category: 'ライフスタイル', sampleA: '都会のど真ん中', sampleB: '自然豊かな田舎' },
  { id: 'bath', text: 'お風呂の入り方', category: 'ライフスタイル', sampleA: '湯船にじっくり', sampleB: 'シャワーでサッと' },
  { id: 'shopping', text: '買い物をするときのスタイル', category: 'ライフスタイル', sampleA: 'ネット通販', sampleB: '実店舗で見て買う' },
  { id: 'plan-trip', text: '旅行の計画の立て方', category: 'ライフスタイル', sampleA: 'きっちり予定を組む', sampleB: '行き当たりばったり' },
  { id: 'alarm', text: '朝の目覚め方', category: 'ライフスタイル', sampleA: '一発で起きる', sampleB: 'スヌーズ常連' },
  { id: 'weather', text: '落ち着く天気', category: 'ライフスタイル', sampleA: '快晴', sampleB: '雨の日' },

  // エンタメ・カルチャー
  { id: 'movie-genre', text: '映画を観るならどのジャンル？', category: 'エンタメ', sampleA: 'アクション', sampleB: 'ミステリー' },
  { id: 'music-scene', text: '音楽を楽しむなら', category: 'エンタメ', sampleA: 'ライブ会場', sampleB: 'イヤホンでじっくり' },
  { id: 'book-format', text: '本・マンガを読むなら', category: 'エンタメ', sampleA: '紙の本', sampleB: '電子書籍' },
  { id: 'game-type', text: 'ゲームで遊ぶなら', category: 'エンタメ', sampleA: '対戦・協力マルチ', sampleB: '1人でストーリー没頭' },
  { id: 'theme-park', text: '遊園地で好きなのは', category: 'エンタメ', sampleA: '絶叫系アトラクション', sampleB: 'パレード・食べ歩き' },
  { id: 'karaoke', text: 'カラオケでの過ごし方', category: 'エンタメ', sampleA: 'ガンガン歌う', sampleB: '聴いて盛り上げる' },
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
  { id: 'scary-things', text: 'ホラー映画やお化け屋敷は', category: '日常', sampleA: '好き・楽しめる', sampleB: '苦手・避けたい' },
  { id: 'surprise', text: '誕生日のサプライズは', category: '日常', sampleA: 'されたい・嬉しい', sampleB: '普通に祝ってほしい' },
  { id: 'fashion', text: '服を選ぶときに重視すること', category: '日常', sampleA: 'デザイン・おしゃれさ', sampleB: '着心地・動きやすさ' },
  { id: 'seat', text: '新幹線や飛行機で選ぶ席', category: '日常', sampleA: '窓側', sampleB: '通路側' },
  { id: 'homework', text: '締切がある作業の進め方', category: '日常', sampleA: '早めに終わらせる', sampleB: 'ギリギリで本気を出す' },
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
