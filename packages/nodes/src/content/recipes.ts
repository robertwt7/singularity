/** Built-in recipes for the Hands-free cook-along, and the parsing that turns pasted text into steps. */

export interface Recipe {
  id: string
  title: string
  serves: number
  minutes: number
  steps: string[]
}

export const RECIPES: Recipe[] = [
  {
    id: 'tomato-pasta',
    title: 'Weeknight tomato pasta',
    serves: 2,
    minutes: 25,
    steps: [
      'Bring a large pot of well-salted water to the boil.',
      'Thinly slice 3 cloves of garlic and halve 250 g of cherry tomatoes.',
      'Add 200 g of spaghetti to the boiling water and cook for 10 minutes.',
      'Meanwhile, warm 3 tablespoons of olive oil in a wide pan over medium heat and fry the garlic for 1 minute, until just golden.',
      'Add the tomatoes and a pinch of chilli flakes, and cook for 6 minutes, pressing them gently so they burst.',
      'Scoop out a mug of pasta water, then drain the spaghetti.',
      'Toss the spaghetti into the pan with a splash of pasta water until glossy.',
      'Tear in a handful of basil, season, and finish with grated parmesan.',
    ],
  },
  {
    id: 'pancakes',
    title: 'Fluffy pancakes',
    serves: 3,
    minutes: 25,
    steps: [
      'Whisk 200 g of flour, 2 teaspoons of baking powder, 1 tablespoon of sugar and a pinch of salt in a bowl.',
      'In a jug, whisk 1 egg, 250 ml of milk and 2 tablespoons of melted butter.',
      'Pour the wet ingredients into the dry and stir until just combined. Lumps are fine.',
      'Let the batter rest for 5 minutes while the pan heats over medium-low heat.',
      'Lightly butter the pan and add a small ladle of batter for each pancake.',
      'Cook for 2 minutes, until bubbles pop on the surface, then flip.',
      'Cook the other side for 1 minute, until golden. Keep warm and repeat.',
      'Serve stacked, with fruit and maple syrup.',
    ],
  },
  {
    id: 'fried-rice',
    title: 'Veggie fried rice',
    serves: 2,
    minutes: 20,
    steps: [
      'Use 2 bowls of cold, cooked rice. Day-old rice works best.',
      'Beat 2 eggs with a pinch of salt.',
      'Heat 1 tablespoon of oil in a wok over high heat, scramble the eggs for 1 minute, and set them aside.',
      'Add another tablespoon of oil and stir-fry 2 sliced spring onions, a grated carrot and a handful of peas for 3 minutes.',
      'Add the rice and stir-fry for 4 minutes, pressing it against the hot wok.',
      'Add 2 tablespoons of soy sauce and 1 teaspoon of sesame oil, and toss.',
      'Fold the eggs back in and serve straight away.',
    ],
  },
  {
    id: 'shakshuka',
    title: 'Shakshuka',
    serves: 2,
    minutes: 30,
    steps: [
      'Warm 2 tablespoons of olive oil in a deep frying pan over medium heat.',
      'Add a sliced onion and a sliced red pepper, and cook for 8 minutes until soft.',
      'Stir in 2 cloves of crushed garlic, 1 teaspoon of cumin and 1 teaspoon of paprika, and cook for 1 minute.',
      'Pour in a 400 g tin of chopped tomatoes, season, and simmer for 10 minutes until thick.',
      'Make 4 hollows in the sauce and crack an egg into each.',
      'Cover and cook for 6 minutes, until the whites are set and the yolks still soft.',
      'Scatter with herbs and crumbled feta, and serve with bread.',
    ],
  },
  {
    id: 'banana-bread',
    title: 'Banana bread',
    serves: 8,
    minutes: 70,
    steps: [
      'Heat the oven to 180 degrees and line a loaf tin with baking paper.',
      'Mash 3 very ripe bananas in a large bowl.',
      'Stir in 75 g of melted butter, 1 egg, 150 g of brown sugar and 1 teaspoon of vanilla.',
      'Add 190 g of flour, 1 teaspoon of baking soda and a pinch of salt, and fold until just combined.',
      'Pour into the tin and bake for 55 minutes, until a skewer comes out clean.',
      'Cool in the tin for 10 minutes, then lift out onto a rack.',
    ],
  },
  {
    id: 'salmon-traybake',
    title: 'Lemon garlic salmon traybake',
    serves: 2,
    minutes: 35,
    steps: [
      'Heat the oven to 200 degrees.',
      'Toss 400 g of baby potatoes, halved, with olive oil and salt on a tray, and roast for 15 minutes.',
      'Mix the zest and juice of a lemon, 2 cloves of crushed garlic and 2 tablespoons of olive oil.',
      'Add 2 salmon fillets and a handful of green beans to the tray, and spoon the lemon mix over the salmon.',
      'Roast for 12 minutes, until the salmon flakes easily.',
      'Rest for 2 minutes, then serve with the pan juices spooned over.',
    ],
  },
]

/**
 * Splits pasted recipe text into steps: numbered lines if there are any, then bulleted ones, otherwise
 * one step per line, otherwise sentences. Ingredient-style headings are dropped.
 */
export function splitSteps(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  const numbered = lines.filter((l) => /^(\d+[.)]|step\s+\d+[:.)]?)\s*/i.test(l))
  const bulleted = lines.filter((l) => /^[-*•]\s*/.test(l))
  const clean = (l: string) => l.replace(/^(\d+[.)]|[-*•]|step\s+\d+[:.)]?)\s*/i, '').trim()
  // Numbered lines are the method; bullets are often the ingredient list.
  if (numbered.length >= 2) return numbered.map(clean).filter(Boolean)
  if (bulleted.length >= 2) return bulleted.map(clean).filter(Boolean)
  if (lines.length >= 2) return lines.map(clean).filter((l) => l && !/:$/.test(l))
  return (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? []).map((s) => s.trim()).filter(Boolean)
}

/** A cooking time mentioned in a step, in seconds (the longer end of a range), or null. */
export function findTimer(step: string): { seconds: number; label: string } | null {
  const m = /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/i.exec(step)
  if (!m) return null
  const n = parseFloat(m[2] ?? m[1])
  const unit = m[3].toLowerCase()
  const seconds = Math.round(unit.startsWith('h') ? n * 3600 : unit.startsWith('m') ? n * 60 : n)
  return seconds > 0 ? { seconds, label: m[0] } : null
}

export const findRecipe = (id: string) => RECIPES.find((r) => r.id === id)
