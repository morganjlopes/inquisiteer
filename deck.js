// The cards whose questions are public on the current site or legible in the product photos.
const DECK = [
  ["Sleep", "yellow", "Where is the most unusual place you’ve fallen asleep?", "What is your most frequent recurring dream?", "What fear keeps you up at night?"],
  ["Food", "periwinkle", "If you could cook one food better than anyone else in the world, what would it be?", "What meal have you recently had that you would rate a 10 out of 10?", "What’s your most memorable meal?"],
  ["Truth & Wisdom", "red", "What piece of advice will you never forget?", "What cliche saying do you disagree with?", "What’s a misconception that people have about you?"],
  ["Play", "sage", "On what game show would you like to be a contestant?", "What’s the best prank you’ve ever been a part of?", "Who or what makes you laugh the most?"],
  ["Superpowers", "orange", "With which superhero could you see yourself being good friends with?", "If you could teleport once a month, but could only go to one place, where would it be?", "If you could be invisible for one day, what would you do?"],
  ["Learning", "green", "What subject do you wish you had studied more in school?", "What’s a lesson you had to learn the hard way?", "What’s something you’re still unlearning?"],
  ["Driving", "pink", "What element do you think should be incorporated in the driver’s test?", "What makes you angry while driving?", "When have you been the most scared while driving?"],
  ["Celebrities", "coral", "Who is the most famous person you have ever met?", "What would you want to be famous for?", "Who is someone that you haven’t met who has had the greatest impact on your life?"],
  ["Sports", "gold", "In which sport do you wish you excelled?", "As a child, who was your favorite athlete?", "What would you give to see your team win it all?"],
  ["Creativity", "salmon", "When do you feel most creative?", "What’s something you’ve made that you’re proud of?", "What’s a creative risk you took that changed you?"],
].map(([title, tone, sip, savor, spill]) => ({ title, tone, qs: [["Sip", sip], ["Savor", savor], ["Spill", spill]] }));

const IN_THE_BOX = ["Aging", "Animals", "Annoyances", "Art", "Books", "Communication", "Conflict", "Culture & Society", "Death", "Discipline", "Dreams & Aspirations", "Faith", "Family", "Fashion", "Friends", "Games", "Giving", "History", "Holidays", "Home", "Identity & Self-Discovery", "Imagination", "Knowledge", "Memories", "Mental Health", "Money", "Movies", "Music", "Nature", "Perspective", "Question Asking", "Regret", "Risk", "Romance", "Silence", "Tactics", "Talking", "Technology", "Thoughts", "Travel", "Work", "Worldwide"];

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");

// Pass a deck entry for a two-sided card, or just { tone } for one that only ever shows its back.
function makeCard({ title, tone, qs }) {
  const el = document.createElement("article");
  el.className = `card tone--${tone}`;
  const front = qs ? `<h3>${title.replace("&", "&amp;")}</h3><dl>${qs.map(([name, q], i) =>
    `<div class="card__q"><dt><span>${name}</span><span class="wave wave--${i + 1}"></span></dt><dd>${q}</dd></div>`).join("")}</dl>` : "";
  el.innerHTML = `<div class="face-a">${front}</div><div class="face-b"><p><em>the</em><br>INQUISITEER</p></div>`;
  return el;
}
