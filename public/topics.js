// Every subject lives here: its words, its colours, its moving picture (scene) and its questions.
// The server reads the ids from this file, the website reads everything else.
// To add a subject, copy a block, give it a new id, and pick a scene from scenes.js.
(function (root) {
  const TOPICS = [
    {
      id: 'talk', title: 'Hudai adda', scene: 'crowd',
      blurb: 'Nothing in particular. That is the point.',
      colors: { bg: '#1c3a35', panel: '#275047', ink: '#eef6f1', soft: '#aecbc1', accent: '#f0b35b', onAccent: '#2a1a02', second: '#f3a3bd' },
      prompts: [
        'What made you smile today?',
        'Best cha in your city?',
        'What are you avoiding right now?',
        'Which song is stuck in your head?',
        'What would you do with one free day?',
      ],
    },
    {
      id: 'lonely', title: 'Feeling lonely', scene: 'windows',
      blurb: 'You don’t need a reason or a topic. Just start talking.',
      colors: { bg: '#1a2040', panel: '#262e57', ink: '#f3ecdc', soft: '#b9bddb', accent: '#f6bd60', onAccent: '#241a05', second: '#8fb8ff' },
      prompts: [
        'What does a good evening look like for you?',
        'When did you last feel properly understood?',
        'Is it people you miss, or one person?',
        'What do you do when the house goes quiet?',
        'What would you like someone to ask you today?',
      ],
    },
    {
      id: 'heart', title: 'Love and family', scene: 'circles',
      blurb: 'Relationships, breakups, parents, the things you can’t say at home.',
      colors: { bg: '#5b1f33', panel: '#73304a', ink: '#ffeee6', soft: '#e9bcc0', accent: '#ff9f7d', onAccent: '#35101a', second: '#f3cbe8' },
      prompts: [
        'What do you wish they knew without you having to say it?',
        'What did your family teach you about love?',
        'Which argument do you keep replaying?',
        'What does being cared for look like to you?',
        'Is there something you’d forgive now that you couldn’t before?',
      ],
    },
    {
      id: 'books', title: 'Books and stories', scene: 'lines',
      blurb: 'What you’re reading, what you gave up on, what stayed with you.',
      colors: { bg: '#d5e0c6', panel: '#e6edda', ink: '#1d3324', soft: '#476049', accent: '#933519', onAccent: '#fff4ec', second: '#2f6b4a' },
      prompts: [
        'Which book would you hand to a stranger?',
        'Which character do you quietly relate to?',
        'What did you read too young, or too late?',
        'Is there a famous book you just don’t like?',
        'Which story did someone tell you out loud that you still remember?',
      ],
    },
    {
      id: 'mind', title: 'Big questions', scene: 'rings',
      blurb: 'Meaning, belief, right and wrong. No one has to win.',
      colors: { bg: '#d8d3ee', panel: '#e8e4f7', ink: '#261d4d', soft: '#5a5085', accent: '#5a36c2', onAccent: '#f6f2ff', second: '#b23a6e' },
      prompts: [
        'What do you believe now that you didn’t five years ago?',
        'Can a person really change?',
        'What makes a life a good one?',
        'Is it better to be kind or to be honest?',
        'If nobody remembered you, would it still have mattered?',
      ],
    },
    {
      id: 'science', title: 'Science and technology', scene: 'lattice',
      blurb: 'AI, space, medicine, and how any of it works.',
      colors: { bg: '#bfe0e6', panel: '#d8eef1', ink: '#0b2f3a', soft: '#33606c', accent: '#b03a0c', onAccent: '#fff3ec', second: '#0c6c80' },
      prompts: [
        'What piece of science still feels like magic to you?',
        'Which technology would you un-invent?',
        'Would you live on another planet if you couldn’t come back?',
        'What should an AI never be allowed to decide?',
        'What do most people get wrong about your field?',
      ],
    },
    {
      id: 'society', title: 'Society and history', scene: 'crowd',
      blurb: 'The country, the past, and how people live together.',
      colors: { bg: '#efb68f', panel: '#f7cdaf', ink: '#3a180a', soft: '#6d3b23', accent: '#7f2410', onAccent: '#fff1e8', second: '#20506b' },
      prompts: [
        'Which year in history would you visit for a day?',
        'What has changed most since your parents were your age?',
        'What custom should we keep, and which should we drop?',
        'Who deserves to be in the textbooks but isn’t?',
        'What would make your city kinder?',
      ],
    },
    {
      id: 'arts', title: 'Music, film and art', scene: 'ribbons',
      blurb: 'The song on repeat, the film you can’t explain to anyone.',
      colors: { bg: '#f7cf46', panel: '#fbdf82', ink: '#2c1746', soft: '#5d4562', accent: '#a5134d', onAccent: '#fff0f5', second: '#23419b' },
      prompts: [
        'Which song knows too much about you?',
        'What film would you watch again for the first time?',
        'What did you make as a child that you were proud of?',
        'Can you love the art and not the artist?',
        'What does your city sound like?',
      ],
    },
    {
      id: 'work', title: 'Study and work', scene: 'steps',
      blurb: 'Exams, job hunting, burnout, and what you’d rather be doing.',
      colors: { bg: '#17467f', panel: '#255997', ink: '#eff5ff', soft: '#bcd2f0', accent: '#ffd05c', onAccent: '#2a1f00', second: '#8ee0c4' },
      prompts: [
        'What would you do if results didn’t matter?',
        'Whose expectations are you carrying?',
        'What are you good at that no certificate shows?',
        'What is the best mistake you’ve made?',
        'What does “enough” look like for you?',
      ],
    },
    {
      id: 'english', title: 'English practice', scene: 'rings',
      blurb: 'Speak slowly, make mistakes, keep going.',
      colors: { bg: '#123c4f', panel: '#1b5068', ink: '#ecf6fa', soft: '#a9cbd9', accent: '#7fd1c7', onAccent: '#05272a', second: '#ffc98a' },
      prompts: [
        'Tell me about your day, from the morning.',
        'What do you want to use English for?',
        'Describe your best friend in five sentences.',
        'What is a word you like the sound of?',
        'Tell me about a place you know well.',
      ],
    },
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = TOPICS;
  else root.TOPICS = TOPICS;
})(typeof self !== 'undefined' ? self : this);
