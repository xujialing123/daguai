export interface Boss {
  id: string;
  name: string;
  description: string;
  hp: number;
  maxHp: number;
  title: string;
  imagePrompt: string;
  image: string;
}

export interface UserStats {
  id: string;
  name: string;
  totalDamage: number;
  damageByBoss: Record<string, number>;
  titles: string[];
}

export const INITIAL_BOSSES: Boss[] = [
  {
    id: "high-energy",
    name: "高精力 Boss",
    description: "中年矮小的女性，短发。精力充沛到让人崩溃。",
    hp: 20,
    maxHp: 20,
    title: "精力无限者",
    imagePrompt: "A short, middle-aged woman with short hair, high energy expression, dynamic pose, cartoon style, vibrant colors",
    image: "/images/high-energy.png"
  },
  {
    id: "high-eq",
    name: "高情商 Boss",
    description: "年轻男性。总能用言语让你不知所措。",
    hp: 20,
    maxHp: 20,
    title: "情商主宰",
    imagePrompt: "A young handsome man with a charming smile, stylish clothes, charismatic aura, cartoon style",
    image: "/images/high-eq.png"
  },
  {
    id: "high-intelligence",
    name: "高智感 Boss",
    description: "戴圆框眼镜的女性。智力碾压一切。",
    hp: 20,
    maxHp: 20,
    title: "智慧之巅",
    imagePrompt: "A woman with round glasses, intellectual appearance, studious and calm, holding a book, cartoon style",
    image: "/images/high-int.png"
  }
];
