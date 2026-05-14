import { RIDDLES } from "../data/riddles";

export async function fetchRiddle() {
  // Simulate a bit of loading for better UX
  await new Promise(resolve => setTimeout(resolve, 500));
  
  const randomIndex = Math.floor(Math.random() * RIDDLES.length);
  return RIDDLES[randomIndex];
}
