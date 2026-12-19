export interface CharacterProfile {
  id: string;
  name: string;
  title: string;
  avatar: string;
  accentColor: string;
  frameColor: string;
}

export const CHARACTERS: CharacterProfile[] = [
  {
    id: 'chi',
    name: '花圈白寶',
    title: '元氣牌咖',
    avatar: '/avatars/char1.png',
    accentColor: '#f9a8d4',
    frameColor: '#ec4899',
  },
  {
    id: 'hachi',
    name: '藍耳小貓',
    title: '聽牌達人',
    avatar: '/avatars/char2.png',
    accentColor: '#7dd3fc',
    frameColor: '#0284c7',
  },
  {
    id: 'usagi',
    name: '草裙兔兔',
    title: '胡牌旋風',
    avatar: '/avatars/char3.png',
    accentColor: '#fde68a',
    frameColor: '#d97706',
  },
  {
    id: 'momo',
    name: '蓬尾飛鼠',
    title: '摸牌幸運星',
    avatar: '/avatars/char4.png',
    accentColor: '#bae6fd',
    frameColor: '#2563eb',
  },
];

export function getCharacterById(id: string): CharacterProfile {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
