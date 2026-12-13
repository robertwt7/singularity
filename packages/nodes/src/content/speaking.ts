/**
 * Things to say in the Speaking Coach. Pure data, so the app, the landing and tests share it.
 * Famous speeches are public domain only (US government works or published before 1929);
 * everything else is original writing for this app.
 */

export type ScriptGroup = 'warmup' | 'everyday' | 'work' | 'moments' | 'famous'

export interface Script {
  id: string
  title: string
  group: ScriptGroup
  /** 1 = easy, 3 = hard (long sentences, rhythm, emotion). */
  difficulty: 1 | 2 | 3
  /** Who wrote it, for famous speeches. */
  source?: string
  text: string
}

export const SCRIPT_GROUPS: { id: ScriptGroup; label: string }[] = [
  { id: 'warmup', label: 'Warm-ups' },
  { id: 'everyday', label: 'Everyday' },
  { id: 'work', label: 'Work' },
  { id: 'moments', label: 'Big moments' },
  { id: 'famous', label: 'Famous speeches' },
]

export const SCRIPTS: Script[] = [
  // Warm-ups
  {
    id: 'twisters',
    title: 'Tongue twisters',
    group: 'warmup',
    difficulty: 2,
    text: `Red lorry, yellow lorry, red lorry, yellow lorry. Six slippery snails slid slowly seaward. A proper copper coffee pot. Unique New York, unique New York, you know you need unique New York. Fresh fried fish, fish fresh fried, fried fish fresh. She sells sea shells by the sea shore, and the shells she sells are sea shells, I am sure.`,
  },
  {
    id: 'pace-ladder',
    title: 'Pace ladder',
    group: 'warmup',
    difficulty: 1,
    text: `Read this first line slowly, and let every word land. Now a little faster, like you are telling a friend something good. Now quicker again, as if the bus is pulling up and you have one sentence left. And now come all the way back down. Slow. Calm. Clear. Notice which speed felt like you. That is the speed to aim for when you are nervous, because nerves always push you faster than you think.`,
  },
  {
    id: 'pauses',
    title: 'The power of the pause',
    group: 'warmup',
    difficulty: 1,
    text: `Here is a secret. The pause is not a mistake. It is the moment the room catches up with you. Say a sentence. Stop. Let it sit. Then say the next one. When you replace every um with a breath, you sound more certain, not less. Try it now. Breathe. Look up. Carry on. The silence feels long to you. To everyone else, it sounds like confidence.`,
  },
  {
    id: 'crisp-consonants',
    title: 'Crisp consonants',
    group: 'warmup',
    difficulty: 2,
    text: `Big black bugs bleed blue blood. Tiny timid toads trying to trot to Tetbury. Good blood, bad blood, good blood, bad blood. Kittens knit kind mittens in the kitchen. Practise these slowly first, then speed up only as long as every final letter stays sharp. The end of a word is where clarity lives, and it is the first thing to go when you rush.`,
  },

  // Everyday
  {
    id: 'standup',
    title: 'Daily standup',
    group: 'everyday',
    difficulty: 1,
    text: `Morning, everyone. Yesterday I finished the checkout fixes and got them through review. Today I am picking up the search page, starting with the slow filters that support flagged last week. One blocker: I need access to the analytics dashboard to check the numbers before and after. If someone can sort that out this morning, I should have a first version up for review by tomorrow afternoon. That is it from me.`,
  },
  {
    id: 'introduce-yourself',
    title: 'Introduce yourself at a meetup',
    group: 'everyday',
    difficulty: 1,
    text: `Hi, I am new here, so I will keep it short. I moved to the city about two months ago for work, and I have been looking for people who like building things on the weekend. During the week I work on mobile apps, and in my spare time I am learning to make furniture, badly. I came tonight because I would love to meet people working on side projects, and maybe find someone to swap skills with. If that sounds like you, come and say hello.`,
  },
  {
    id: 'voicemail',
    title: 'Leave a clear voicemail',
    group: 'everyday',
    difficulty: 1,
    text: `Hi, this is Sam calling about the flat on Hill Street, number twelve. It is Tuesday at about ten in the morning. The kitchen tap has been leaking since the weekend, and it is getting worse, so I would like to book someone to have a look this week. I am home on Thursday and Friday mornings. You can reach me on this number any time. Thanks very much, and again, it is Sam at twelve Hill Street.`,
  },
  {
    id: 'polite-complaint',
    title: 'A polite complaint',
    group: 'everyday',
    difficulty: 2,
    text: `Thanks for taking a moment. I ordered a table from you three weeks ago and it arrived yesterday with a cracked leg. I have taken photos, and the box was not damaged, so I think it happened before it was packed. I am not upset with you, and I know this is not your fault. What I would like is either a replacement leg or a replacement table, whichever is quicker. Could you tell me what the options are, and roughly how long each would take?`,
  },
  {
    id: 'bedtime',
    title: 'A bedtime story opening',
    group: 'everyday',
    difficulty: 2,
    text: `Once upon a time, at the very top of a very tall lighthouse, there lived a small grey mouse called Pip. Every night, when the sea went dark, Pip climbed the spiral stairs, all three hundred and twelve of them, to polish the great lamp until it shone. The ships never knew Pip was there. They only knew that the light was always bright. But one stormy night, the lamp would not light at all, and Pip had to decide just how brave a very small mouse could be.`,
  },
  {
    id: 'directions',
    title: 'Give directions',
    group: 'everyday',
    difficulty: 1,
    text: `Sure, it is easy from here. Walk to the end of this street and turn left at the bakery. Keep going for about two blocks until you see a little park on your right. Cut straight through the park, and when you come out the other side, the station is right in front of you. It takes about ten minutes. If you reach the big roundabout, you have gone too far, so just come back one street.`,
  },

  // Work
  {
    id: 'four-day-week',
    title: 'Pitch a four-day week',
    group: 'work',
    difficulty: 2,
    text: `Good morning everyone. Today I want to make the case for moving our team to a four day week. For the last three months we ran a quiet experiment with six volunteers. They shipped the same amount of work, they took fewer sick days, and every one of them asked to keep going. So here is my proposal: starting next quarter, we try it with the whole team for eight weeks, we measure the same numbers, and we decide together whether to keep it.`,
  },
  {
    id: 'elevator-pitch',
    title: 'Sixty-second pitch',
    group: 'work',
    difficulty: 2,
    text: `Every week, small restaurants throw away food they paid for, because guessing tomorrow's orders is hard. We built a tool that reads their sales, the weather, and local events, and tells the kitchen exactly what to prep each morning. Our first twenty restaurants cut waste by a third in their first month, and they spend less time on spreadsheets. We are raising a small round to reach two hundred kitchens by the end of the year. I would love fifteen minutes to show you the numbers.`,
  },
  {
    id: 'slide-walkthrough',
    title: 'Walk through a chart',
    group: 'work',
    difficulty: 2,
    text: `Let me walk you through this chart, because it tells the whole story. On the left is January, on the right is June. The blue line is new sign-ups, and you can see it climbing steadily. The orange line is people who are still active after thirty days, and that is the one I want you to watch. It stays flat until April, and then it jumps. That jump is the week we launched the new welcome tour. So the question for today is simple: what else can we fix in the first week?`,
  },
  {
    id: 'project-delay',
    title: 'Tell a client about a delay',
    group: 'work',
    difficulty: 3,
    text: `I want to be upfront with you about the timeline. We are going to miss the launch date of the fourteenth by about two weeks. The reason is that the payment provider changed their requirements last month, and we chose to rebuild that part properly rather than patch it. I know that is not what you wanted to hear. Here is what we are doing about it: the rest of the site is ready, we have added a second engineer to payments, and I will send you a short progress note every Friday until it ships.`,
  },
  {
    id: 'thank-the-team',
    title: 'Thank your team',
    group: 'work',
    difficulty: 1,
    text: `Before we get into the agenda, I want to take one minute to say thank you. The last six weeks were hard. We had a deadline that moved twice, a system that fell over on the busiest day of the year, and a lot of late evenings. And through all of it, you looked after each other. Nobody pointed fingers. People stayed to help on work that was not theirs. That is the kind of team I am proud to be part of. So, thank you. Genuinely.`,
  },
  {
    id: 'ask-for-raise',
    title: 'Ask for a raise',
    group: 'work',
    difficulty: 3,
    text: `Thanks for making time for this. I would like to talk about my pay. Over the past year my role has grown: I now lead the onboarding project, I mentor two new starters, and I took over the vendor contracts in March, which saved us about forty thousand a year. I have looked at what similar roles pay in our area, and I think a fair salary for what I do now is around ten percent above where I am today. I would like to understand what it would take to get there.`,
  },

  // Big moments
  {
    id: 'wedding-toast',
    title: 'Wedding toast',
    group: 'moments',
    difficulty: 2,
    text: `For those who do not know me, I have been Alex's best friend since we were eleven, which means I have seen every haircut, and I have the photos. When Alex first told me about Jordan, I noticed something new. Alex stopped talking about what might go wrong, and started talking about plans. That is what Jordan does. Jordan makes the future feel like something to look forward to. So please, raise your glasses, to Alex and Jordan, and to all the plans still to come.`,
  },
  {
    id: 'eulogy',
    title: 'A short eulogy',
    group: 'moments',
    difficulty: 3,
    text: `My grandmother was not a woman of grand speeches, so I will try to keep this short, the way she would have wanted. She believed in three things: a full teapot, an open door, and never leaving a job half done. If you came to her house, you left with food, whether you wanted it or not. If you were in trouble, she was already on her way. She taught me that love is mostly showing up. So today, we showed up for her. And I think she would have been very pleased, and then offered us all a cup of tea.`,
  },
  {
    id: 'award-thanks',
    title: 'Accept an award',
    group: 'moments',
    difficulty: 2,
    text: `Thank you, truly. I did not prepare a speech because I genuinely did not think I would be standing here. This award has my name on it, but the work behind it belongs to a lot of people. To my team, who rewrote the plan three times without complaining, mostly. To my family, who put up with a year of me talking about nothing else. And to everyone in this room doing the same quiet, stubborn work. Keep going. It matters more than you know.`,
  },
  {
    id: 'graduation',
    title: 'A word to graduates',
    group: 'moments',
    difficulty: 2,
    text: `Graduates, congratulations. Today you will hear a lot of advice, so here is the only piece I am sure of. You do not need to know what you want to do with your life. Almost nobody does. What you need is to be curious, to be kind, and to say yes to things that scare you a little. The path will not be straight. Mine certainly was not. But every wrong turn taught me something the right turns never could. So go and get a bit lost. You are ready.`,
  },
  {
    id: 'farewell',
    title: 'Farewell to a colleague',
    group: 'moments',
    difficulty: 1,
    text: `We are here to say goodbye to Priya, which nobody in this room actually agreed to. Priya joined us nine years ago, when we were twelve people in a room above a bike shop. She built the first support system on a laptop and a lot of coffee. Since then she has trained half of the people here, and calmed the other half down. Priya, wherever you go next is very lucky. We will miss you, and the door is always open.`,
  },

  // Famous speeches (public domain)
  {
    id: 'gettysburg',
    title: 'The Gettysburg Address',
    group: 'famous',
    difficulty: 3,
    source: 'Abraham Lincoln, 1863',
    text: `Four score and seven years ago our fathers brought forth on this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal. Now we are engaged in a great civil war, testing whether that nation, or any nation so conceived and so dedicated, can long endure. We are met on a great battle-field of that war. We have come to dedicate a portion of that field, as a final resting place for those who here gave their lives that that nation might live. It is altogether fitting and proper that we should do this. But, in a larger sense, we can not dedicate, we can not consecrate, we can not hallow, this ground. The brave men, living and dead, who struggled here, have consecrated it, far above our poor power to add or detract. The world will little note, nor long remember what we say here, but it can never forget what they did here. It is for us the living, rather, to be dedicated here to the unfinished work which they who fought here have thus far so nobly advanced. It is rather for us to be here dedicated to the great task remaining before us, that from these honored dead we take increased devotion to that cause for which they gave the last full measure of devotion, that we here highly resolve that these dead shall not have died in vain, that this nation, under God, shall have a new birth of freedom, and that government of the people, by the people, for the people, shall not perish from the earth.`,
  },
  {
    id: 'malice-toward-none',
    title: 'With malice toward none',
    group: 'famous',
    difficulty: 3,
    source: 'Abraham Lincoln, second inaugural, 1865 (excerpt)',
    text: `Fondly do we hope, fervently do we pray, that this mighty scourge of war may speedily pass away. With malice toward none, with charity for all, with firmness in the right as God gives us to see the right, let us strive on to finish the work we are in, to bind up the nation's wounds, to care for him who shall have borne the battle and for his widow and his orphan, to do all which may achieve and cherish a just and lasting peace among ourselves and with all nations.`,
  },
  {
    id: 'fear-itself',
    title: 'Nothing to fear but fear itself',
    group: 'famous',
    difficulty: 3,
    source: 'Franklin D. Roosevelt, first inaugural, 1933 (excerpt)',
    text: `This is preeminently the time to speak the truth, the whole truth, frankly and boldly. Nor need we shrink from honestly facing conditions in our country today. This great Nation will endure as it has endured, will revive and will prosper. So, first of all, let me assert my firm belief that the only thing we have to fear is fear itself, nameless, unreasoning, unjustified terror which paralyzes needed efforts to convert retreat into advance. In every dark hour of our national life a leadership of frankness and vigor has met with that understanding and support of the people themselves which is essential to victory.`,
  },
  {
    id: 'ask-not',
    title: 'Ask not what your country can do for you',
    group: 'famous',
    difficulty: 3,
    source: 'John F. Kennedy, inaugural address, 1961 (excerpt)',
    text: `In the long history of the world, only a few generations have been granted the role of defending freedom in its hour of maximum danger. I do not shrink from this responsibility, I welcome it. I do not believe that any of us would exchange places with any other people or any other generation. The energy, the faith, the devotion which we bring to this endeavor will light our country and all who serve it, and the glow from that fire can truly light the world. And so, my fellow Americans: ask not what your country can do for you, ask what you can do for your country.`,
  },
  {
    id: 'man-in-the-arena',
    title: 'The man in the arena',
    group: 'famous',
    difficulty: 3,
    source: 'Theodore Roosevelt, 1910 (excerpt)',
    text: `It is not the critic who counts; not the man who points out how the strong man stumbles, or where the doer of deeds could have done them better. The credit belongs to the man who is actually in the arena, whose face is marred by dust and sweat and blood; who strives valiantly; who errs, who comes short again and again, because there is no effort without error and shortcoming; but who does actually strive to do the deeds; who knows great enthusiasms, the great devotions; who spends himself in a worthy cause; who at the best knows in the end the triumph of high achievement, and who at the worst, if he fails, at least fails while daring greatly, so that his place shall never be with those cold and timid souls who neither know victory nor defeat.`,
  },
  {
    id: 'fourth-of-july',
    title: 'What to the slave is the Fourth of July?',
    group: 'famous',
    difficulty: 3,
    source: 'Frederick Douglass, 1852 (excerpt)',
    text: `What, to the American slave, is your 4th of July? I answer: a day that reveals to him, more than all other days in the year, the gross injustice and cruelty to which he is the constant victim. To him, your celebration is a sham; your boasted liberty, an unholy license; your national greatness, swelling vanity; your sounds of rejoicing are empty and heartless; your denunciations of tyrants, brass fronted impudence; your shouts of liberty and equality, hollow mockery.`,
  },
  {
    id: 'right-to-vote',
    title: 'On women’s right to vote',
    group: 'famous',
    difficulty: 2,
    source: 'Susan B. Anthony, 1873 (excerpt)',
    text: `Friends and fellow citizens: I stand before you tonight under indictment for the alleged crime of having voted at the last presidential election, without having a lawful right to vote. It shall be my work this evening to prove to you that in thus voting, I not only committed no crime, but, instead, simply exercised my citizen's rights, guaranteed to me and all United States citizens by the National Constitution, beyond the power of any state to deny.`,
  },
]

export type QuestionGroup = 'interview' | 'smalltalk' | 'explain' | 'opinion'

export const QUESTION_GROUPS: { id: QuestionGroup; label: string }[] = [
  { id: 'interview', label: 'Interview' },
  { id: 'smalltalk', label: 'Small talk' },
  { id: 'explain', label: 'Explain it simply' },
  { id: 'opinion', label: 'Opinion' },
]

export const QUESTIONS: Record<QuestionGroup, string[]> = {
  interview: [
    'Tell me about yourself in under a minute.',
    'Describe a project you are proud of and what you did on it.',
    'Tell me about a time you disagreed with someone at work. What happened?',
    'Tell me about a mistake you made and what you learned from it.',
    'Why do you want this job?',
    'What is your biggest weakness, honestly?',
    'Tell me about a time you had to learn something fast.',
    'Where do you want to be in three years?',
    'Describe a time you had to deliver bad news.',
    'What would your last manager say about you?',
  ],
  smalltalk: [
    'What did you get up to this weekend?',
    'What is the best thing you have eaten recently?',
    'How did you end up doing what you do?',
    'Where is somewhere you would love to travel next, and why?',
    'What is a hobby you picked up as an adult?',
    'What is something small that made you happy this week?',
    'Describe your perfect lazy Sunday.',
    'What show or book would you recommend to a stranger?',
    'What did you want to be when you were ten?',
    'Tell me about the place you grew up.',
  ],
  explain: [
    'Explain what you do to a smart twelve-year-old.',
    'Explain how the internet gets a web page to your phone.',
    'Explain why the sky is blue, as simply as you can.',
    'Explain how a mortgage works to a friend.',
    'Explain your favourite sport to someone who has never seen it.',
    'Explain how to cook your signature dish, step by step.',
    'Explain what inflation is without using the word money.',
    'Explain how vaccines work to a curious child.',
    'Explain a hobby of yours so someone else wants to try it.',
    'Explain the plot of your favourite film without spoilers.',
  ],
  opinion: [
    'What is something you changed your mind about recently?',
    'Pitch your product or idea to someone who has never heard of it.',
    'Give a toast at your best friend’s wedding.',
    'Convince me to read your favourite book.',
    'Should everyone learn to cook? Make the case.',
    'Is working from home better than the office? Pick a side.',
    'What is one rule you would change about your city?',
    'Convince me to take up your favourite form of exercise.',
    'What makes a great teacher?',
    'What is the most useful thing you have ever learned?',
  ],
}

/** Days since the epoch for the local calendar date. */
const dayNumber = (date: Date) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)

/** FNV-1a, for a stable shuffle that does not depend on list order. */
function hash(text: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return h >>> 0
}

/**
 * Everyone gets the same script on the same day, and it walks through every script before one
 * repeats. The order is a stable shuffle, so neighbouring days land in different groups.
 * Warm-ups are left out: they are not a "today" pick.
 */
export function scriptOfTheDay(date = new Date()): Script {
  const pool = SCRIPTS.filter((s) => s.group !== 'warmup').sort((a, b) => hash(a.id) - hash(b.id))
  return pool[dayNumber(date) % pool.length]
}

/** Rough reading time in seconds at a comfortable 145 words a minute. */
export function readingSeconds(text: string) {
  const count = text.split(/\s+/).filter(Boolean).length
  return Math.round((count / 145) * 60)
}

export const findScript = (id: string) => SCRIPTS.find((s) => s.id === id)
