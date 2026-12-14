import { BLANK, type Pack, type SourcePage } from '../lib/pack'

/**
 * Built-in sample packs: a keyless demo of Study Packs and a seed for shared links. Sources must
 * be public domain (US government works, published before 1929) or written for this repo.
 * Every quote must appear verbatim on its page (checked in tests).
 */

export interface SamplePack {
  slug: string
  pack: Pack
  pages: SourcePage[]
}

const CONSTITUTION_PAGES: SourcePage[] = [
  {
    page: 1,
    text: `Article I.

Section 1.
All legislative Powers herein granted shall be vested in a Congress of the United States, which shall consist of a Senate and House of Representatives.

Section 2.
The House of Representatives shall be composed of Members chosen every second Year by the People of the several States, and the Electors in each State shall have the Qualifications requisite for Electors of the most numerous Branch of the State Legislature.

No Person shall be a Representative who shall not have attained to the Age of twenty five Years, and been seven Years a Citizen of the United States, and who shall not, when elected, be an Inhabitant of that State in which he shall be chosen.`,
  },
  {
    page: 2,
    text: `Section 3.
The Senate of the United States shall be composed of two Senators from each State, chosen by the Legislature thereof, for six Years; and each Senator shall have one Vote.

No Person shall be a Senator who shall not have attained to the Age of thirty Years, and been nine Years a Citizen of the United States, and who shall not, when elected, be an Inhabitant of that State for which he shall be chosen.

The Vice President of the United States shall be President of the Senate, but shall have no Vote, unless they be equally divided.`,
  },
  {
    page: 3,
    text: `Section 7.
All Bills for raising Revenue shall originate in the House of Representatives; but the Senate may propose or concur with Amendments as on other Bills.

Section 8.
The Congress shall have Power To lay and collect Taxes, Duties, Imposts and Excises, to pay the Debts and provide for the common Defence and general Welfare of the United States;

To declare War, grant Letters of Marque and Reprisal, and make Rules concerning Captures on Land and Water;`,
  },
]

const SAMPLE_AT = Date.UTC(2026, 11, 14)

const constitution: Pack = {
  v: 1,
  title: 'US Constitution: Article I',
  language: 'en',
  aiGenerated: true,
  generator: { model: 'sample', at: SAMPLE_AT },
  source: { kind: 'sample', name: 'Constitution of the United States (public domain)', pages: 3 },
  items: [
    {
      id: 'c1',
      type: 'mcq',
      page: 1,
      quote: 'which shall consist of a Senate and House of Representatives',
      prompt: 'Under Article I, Section 1, which body holds the legislative powers the Constitution grants?',
      answer: 'A Congress made up of a Senate and a House of Representatives',
      accept: [],
      explanation: 'Section 1 vests all granted legislative powers in Congress, which has two chambers.',
      hints: ['Think of the branch that makes laws.', 'It has two chambers.'],
      bloom: 'remember',
      options: [
        { text: 'A two-chamber Congress', correct: true, why: '' },
        { text: 'The President and the Cabinet', correct: false, why: 'The President leads the executive branch (Article II), not the legislature.' },
        { text: 'The Supreme Court', correct: false, why: 'The courts hold judicial power under Article III.' },
        { text: 'The state legislatures', correct: false, why: 'State legislatures appear in Article I, but federal law-making is vested in Congress.' },
      ],
    },
    {
      id: 'c2',
      type: 'cloze',
      page: 1,
      quote: 'chosen every second Year by the People of the several States',
      prompt: `Members of the House of Representatives are chosen every ${BLANK} year.`,
      answer: 'second',
      accept: ['2nd', 'two', '2', 'other'],
      explanation: 'House members serve two-year terms, so every seat is up every second year.',
      hints: ['It is shorter than a Senate term.', 'Count in years: one, ...'],
      bloom: 'remember',
    },
    {
      id: 'c3',
      type: 'mcq',
      page: 1,
      quote: 'attained to the Age of twenty five Years, and been seven Years a Citizen',
      prompt: 'What are the minimum age and years of citizenship for a Representative?',
      answer: '25 years old and 7 years a citizen',
      accept: [],
      explanation: 'Article I, Section 2 sets 25 years of age and seven years of citizenship.',
      hints: ['The House requirements are lower than the Senate requirements.', 'The age is a quarter of a century.'],
      bloom: 'remember',
      confusedWith: 'c5',
      options: [
        { text: '25 years old, 7 years a citizen', correct: true, why: '' },
        { text: '30 years old, 9 years a citizen', correct: false, why: 'Those are the requirements for a Senator (Section 3).' },
        { text: '35 years old, 14 years a resident', correct: false, why: 'Those are the President’s requirements in Article II.' },
        { text: '21 years old, 5 years a citizen', correct: false, why: 'Too low: the Constitution sets 25 and seven.' },
      ],
    },
    {
      id: 'c4',
      type: 'cloze',
      page: 2,
      quote: 'composed of two Senators from each State',
      prompt: `The Senate is composed of ${BLANK} Senators from each State.`,
      answer: 'two',
      accept: ['2'],
      explanation: 'Every state, whatever its population, has two Senators.',
      hints: ['It does not depend on population.', 'A pair.'],
      bloom: 'remember',
    },
    {
      id: 'c5',
      type: 'mcq',
      page: 2,
      quote: 'attained to the Age of thirty Years, and been nine Years a Citizen',
      prompt: 'What are the minimum age and years of citizenship for a Senator?',
      answer: '30 years old and 9 years a citizen',
      accept: [],
      explanation: 'Section 3 sets thirty years of age and nine years of citizenship, higher than the House.',
      hints: ['Higher than the House’s requirements.', 'The age is a round number.'],
      bloom: 'remember',
      confusedWith: 'c3',
      options: [
        { text: '30 years old, 9 years a citizen', correct: true, why: '' },
        { text: '25 years old, 7 years a citizen', correct: false, why: 'Those are the House requirements (Section 2).' },
        { text: '35 years old, 14 years a resident', correct: false, why: 'Those are the President’s requirements.' },
        { text: '40 years old, 10 years a citizen', correct: false, why: 'Too high: Section 3 says thirty and nine.' },
      ],
    },
    {
      id: 'c6',
      type: 'short',
      page: 2,
      quote: 'shall be President of the Senate, but shall have no Vote, unless they be equally divided',
      prompt: 'What role does the Vice President have in the Senate, and when can they vote?',
      answer: 'The Vice President is President of the Senate but votes only to break a tie.',
      accept: [],
      explanation: 'The Vice President presides over the Senate and casts a vote only when Senators are equally divided.',
      hints: ['They preside.', 'Their vote matters when the Senate is split evenly.'],
      bloom: 'understand',
      rubric: ['Says the Vice President is President of (presides over) the Senate', 'Says they vote only when the Senate is equally divided (a tie)'],
    },
    {
      id: 'c7',
      type: 'card',
      page: 3,
      quote: 'All Bills for raising Revenue shall originate in the House of Representatives',
      prompt: 'Where must bills for raising revenue start?',
      answer: 'In the House of Representatives (the Senate may propose or concur with amendments).',
      accept: [],
      explanation: 'The Origination Clause keeps tax bills with the chamber elected most often and directly.',
      hints: ['The chamber elected every two years.', 'Not the Senate.'],
      bloom: 'remember',
    },
    {
      id: 'c8',
      type: 'mcq',
      page: 3,
      quote: 'To declare War, grant Letters of Marque and Reprisal',
      prompt: 'Which of these powers does Section 8 give to Congress?',
      answer: 'To declare war',
      accept: [],
      explanation: 'Declaring war is one of Congress’s enumerated powers in Section 8.',
      hints: ['Think about the decision to go to war.', 'It is next to "Letters of Marque and Reprisal".'],
      bloom: 'remember',
      options: [
        { text: 'To declare war', correct: true, why: '' },
        { text: 'To veto bills', correct: false, why: 'The veto belongs to the President (Section 7 describes it).' },
        { text: 'To appoint judges', correct: false, why: 'The President nominates judges; the Senate confirms them (Article II).' },
        { text: 'To pardon crimes', correct: false, why: 'The pardon power belongs to the President (Article II).' },
      ],
    },
    {
      id: 'c9',
      type: 'short',
      page: 3,
      quote: 'to pay the Debts and provide for the common Defence and general Welfare of the United States',
      prompt: 'Section 8 lets Congress lay and collect taxes. For what purposes does it say?',
      answer: 'To pay the debts and provide for the common defence and general welfare of the United States.',
      accept: [],
      explanation: 'The Taxing and Spending Clause names paying debts, common defence and general welfare.',
      hints: ['Three purposes.', 'One is about money owed, one about protection, one about wellbeing.'],
      bloom: 'remember',
      rubric: ['Mentions paying debts', 'Mentions common defence', 'Mentions general welfare'],
    },
  ],
}

const PHOTOSYNTHESIS_PAGES: SourcePage[] = [
  {
    page: 1,
    text: `Photosynthesis is the process plants, algae and some bacteria use to turn light energy into chemical energy stored in sugar.

It happens mostly in the leaves, inside small structures called chloroplasts. Chloroplasts contain chlorophyll, a green pigment that absorbs red and blue light and reflects green light, which is why most leaves look green.

The overall reaction uses carbon dioxide and water. Carbon dioxide enters the leaf through tiny pores called stomata, and water travels up from the roots through the xylem. Using light energy, the plant combines them into glucose, and oxygen is released as a by-product.`,
  },
  {
    page: 2,
    text: `Photosynthesis has two stages. The light-dependent reactions take place in the thylakoid membranes. They split water molecules, release oxygen, and make ATP and NADPH, which carry energy to the next stage.

The second stage is the Calvin cycle, which takes place in the stroma, the fluid around the thylakoids. It uses ATP and NADPH to fix carbon dioxide into sugar. The Calvin cycle does not need light directly, but it depends on the products of the light-dependent reactions.

Respiration is not the reverse of photosynthesis in the plant's daily life: plants respire all the time, day and night, releasing energy from sugar for their cells.`,
  },
]

const photosynthesis: Pack = {
  v: 1,
  title: 'Photosynthesis basics',
  language: 'en',
  aiGenerated: true,
  generator: { model: 'sample', at: SAMPLE_AT },
  source: { kind: 'sample', name: 'An original primer written for Singularity', pages: 2 },
  items: [
    {
      id: 'p1',
      type: 'mcq',
      page: 1,
      quote: 'chlorophyll, a green pigment that absorbs red and blue light and reflects green light',
      prompt: 'Why do most leaves look green?',
      answer: 'Chlorophyll reflects green light while absorbing red and blue light',
      accept: [],
      explanation: 'We see the light a pigment reflects. Chlorophyll absorbs red and blue, so green is what bounces back.',
      hints: ['Think about which light the pigment does not use.', 'We see reflected light.'],
      bloom: 'understand',
      options: [
        { text: 'Chlorophyll reflects green light', correct: true, why: '' },
        { text: 'Chlorophyll absorbs green light', correct: false, why: 'Absorbed light is used, not seen; we see what is reflected.' },
        { text: 'Glucose in leaves is green', correct: false, why: 'Glucose is colourless; the colour comes from a pigment.' },
        { text: 'Stomata filter out red light', correct: false, why: 'Stomata are pores for gases, not light filters.' },
      ],
    },
    {
      id: 'p2',
      type: 'cloze',
      page: 1,
      quote: 'Carbon dioxide enters the leaf through tiny pores called stomata',
      prompt: `Carbon dioxide enters the leaf through tiny pores called ${BLANK}.`,
      answer: 'stomata',
      accept: ['stoma', 'stomates'],
      explanation: 'Stomata open and close to let gases in and out of the leaf.',
      hints: ['They are on the leaf surface.', 'Starts with "sto".'],
      bloom: 'remember',
    },
    {
      id: 'p3',
      type: 'card',
      page: 1,
      quote: 'the plant combines them into glucose, and oxygen is released as a by-product',
      prompt: 'What are the products of photosynthesis?',
      answer: 'Glucose (sugar), with oxygen released as a by-product.',
      accept: [],
      explanation: 'Carbon dioxide and water go in; glucose and oxygen come out.',
      hints: ['One is a sugar.', 'The other is a gas we breathe.'],
      bloom: 'remember',
    },
    {
      id: 'p4',
      type: 'mcq',
      page: 2,
      quote: 'The light-dependent reactions take place in the thylakoid membranes',
      prompt: 'Where do the light-dependent reactions happen?',
      answer: 'In the thylakoid membranes',
      accept: [],
      explanation: 'The thylakoid membranes hold the pigments and machinery that capture light.',
      hints: ['Inside the chloroplast.', 'Membranes, not fluid.'],
      bloom: 'remember',
      confusedWith: 'p5',
      options: [
        { text: 'The thylakoid membranes', correct: true, why: '' },
        { text: 'The fluid of the stroma', correct: false, why: 'The stroma is where the Calvin cycle runs.' },
        { text: 'The stomata on the leaf', correct: false, why: 'Stomata are leaf pores for gas exchange.' },
        { text: 'The xylem in the stem', correct: false, why: 'Xylem carries water up from the roots.' },
      ],
    },
    {
      id: 'p5',
      type: 'cloze',
      page: 2,
      quote: 'the Calvin cycle, which takes place in the stroma',
      prompt: `The Calvin cycle takes place in the ${BLANK}, the fluid around the thylakoids.`,
      answer: 'stroma',
      accept: [],
      explanation: 'The stroma surrounds the thylakoids and holds the enzymes that fix carbon.',
      hints: ['It is a fluid, not a membrane.', 'Not "stomata".'],
      bloom: 'remember',
      confusedWith: 'p4',
    },
    {
      id: 'p6',
      type: 'short',
      page: 2,
      quote: 'The Calvin cycle does not need light directly, but it depends on the products of the light-dependent reactions',
      prompt: 'Does the Calvin cycle need light? Explain.',
      answer: 'Not directly, but it depends on ATP and NADPH made by the light-dependent reactions, which do need light.',
      accept: [],
      explanation: 'The Calvin cycle runs on ATP and NADPH; without light those run out, so it stops too.',
      hints: ['What fuels the Calvin cycle?', 'Where do ATP and NADPH come from?'],
      bloom: 'analyse',
      rubric: ['Says it does not need light directly', 'Explains it depends on ATP/NADPH from the light-dependent reactions'],
    },
    {
      id: 'p7',
      type: 'mcq',
      page: 2,
      quote: 'plants respire all the time, day and night',
      prompt: 'When do plants carry out respiration?',
      answer: 'All the time, day and night',
      accept: [],
      explanation: 'Cells always need energy, so respiration never stops; photosynthesis only adds to it in the light.',
      hints: ['Cells always need energy.', 'Not only in the dark.'],
      bloom: 'understand',
      options: [
        { text: 'All the time, day and night', correct: true, why: '' },
        { text: 'Only at night, in the dark', correct: false, why: 'A common misconception: respiration also runs in daylight.' },
        { text: 'Only while light is falling on it', correct: false, why: 'That is photosynthesis; respiration does not need light.' },
        { text: 'Only in the cold of winter', correct: false, why: 'Respiration runs whenever cells are alive.' },
      ],
    },
  ],
}

export const SAMPLE_PACKS: SamplePack[] = [
  { slug: 'constitution-article-1', pack: constitution, pages: CONSTITUTION_PAGES },
  { slug: 'photosynthesis-basics', pack: photosynthesis, pages: PHOTOSYNTHESIS_PAGES },
]
