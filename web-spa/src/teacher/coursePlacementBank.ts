// Authored starter items. CEFR tags are curriculum targets, not calibrated test scores.
export type PlacementLevel="A1"|"A2"|"B1"|"B2";
export type PlacementSkill="grammar"|"vocabulary"|"reading"|"listening";
export type PlacementItem={id:string;level:PlacementLevel;skill:PlacementSkill;topic:string;prompt:string;passage?:string;answers:string[]};
export const COURSE_PLACEMENT_BANK:PlacementItem[]=[
 {
  "id": "A1-grammar-1",
  "level": "A1",
  "skill": "grammar",
  "topic": "be",
  "prompt": "I ___ a student.",
  "answers": [
   "am",
   "is",
   "are",
   "be"
  ]
 },
 {
  "id": "A1-grammar-2",
  "level": "A1",
  "skill": "grammar",
  "topic": "present-simple",
  "prompt": "She ___ coffee every morning.",
  "answers": [
   "drinks",
   "drink",
   "drinking",
   "drank"
  ]
 },
 {
  "id": "A1-grammar-3",
  "level": "A1",
  "skill": "grammar",
  "topic": "plural",
  "prompt": "There are two ___ on the desk.",
  "answers": [
   "books",
   "book",
   "book's",
   "booking"
  ]
 },
 {
  "id": "A1-grammar-4",
  "level": "A1",
  "skill": "grammar",
  "topic": "articles",
  "prompt": "He has ___ orange.",
  "answers": [
   "an",
   "a",
   "many",
   "these"
  ]
 },
 {
  "id": "A1-grammar-5",
  "level": "A1",
  "skill": "grammar",
  "topic": "questions",
  "prompt": "___ you like music?",
  "answers": [
   "Do",
   "Does",
   "Are",
   "Is"
  ]
 },
 {
  "id": "A1-grammar-6",
  "level": "A1",
  "skill": "grammar",
  "topic": "prepositions",
  "prompt": "The keys are ___ the table.",
  "answers": [
   "on",
   "at to",
   "into from",
   "of"
  ]
 },
 {
  "id": "A1-grammar-7",
  "level": "A1",
  "skill": "grammar",
  "topic": "can",
  "prompt": "My sister can ___ very well.",
  "answers": [
   "swim",
   "swims",
   "swimming",
   "swam"
  ]
 },
 {
  "id": "A1-grammar-8",
  "level": "A1",
  "skill": "grammar",
  "topic": "possessives",
  "prompt": "Tom has a bike. It is ___ bike.",
  "answers": [
   "his",
   "he",
   "him",
   "he's"
  ]
 },
 {
  "id": "A1-vocabulary-1",
  "level": "A1",
  "skill": "vocabulary",
  "topic": "daily-routine",
  "prompt": "I eat breakfast in the ___.",
  "answers": [
   "morning",
   "kitchenware",
   "wallet",
   "station"
  ]
 },
 {
  "id": "A1-vocabulary-2",
  "level": "A1",
  "skill": "vocabulary",
  "topic": "family",
  "prompt": "My mother's brother is my ___.",
  "answers": [
   "uncle",
   "cousin",
   "nephew",
   "son"
  ]
 },
 {
  "id": "A1-vocabulary-3",
  "level": "A1",
  "skill": "vocabulary",
  "topic": "food",
  "prompt": "Which one is a fruit?",
  "answers": [
   "apple",
   "bread",
   "rice",
   "cheese"
  ]
 },
 {
  "id": "A1-vocabulary-4",
  "level": "A1",
  "skill": "vocabulary",
  "topic": "places",
  "prompt": "You buy medicine at a ___.",
  "answers": [
   "pharmacy",
   "library",
   "cinema",
   "bank"
  ]
 },
 {
  "id": "A1-vocabulary-5",
  "level": "A1",
  "skill": "vocabulary",
  "topic": "time",
  "prompt": "A week has seven ___.",
  "answers": [
   "days",
   "months",
   "years",
   "hours"
  ]
 },
 {
  "id": "A1-vocabulary-6",
  "level": "A1",
  "skill": "vocabulary",
  "topic": "transport",
  "prompt": "I take a ___ to school. It stops at bus stops.",
  "answers": [
   "bus",
   "plane",
   "boat",
   "bike"
  ]
 },
 {
  "id": "A1-vocabulary-7",
  "level": "A1",
  "skill": "vocabulary",
  "topic": "clothes",
  "prompt": "You wear these on your feet inside shoes.",
  "answers": [
   "socks",
   "gloves",
   "hats",
   "belts"
  ]
 },
 {
  "id": "A1-vocabulary-8",
  "level": "A1",
  "skill": "vocabulary",
  "topic": "weather",
  "prompt": "When it rains, I use an ___.",
  "answers": [
   "umbrella",
   "oven",
   "mirror",
   "pillow"
  ]
 },
 {
  "id": "A1-reading-1",
  "level": "A1",
  "skill": "reading",
  "topic": "time",
  "prompt": "When does Mia have lunch?",
  "passage": "Mia works from nine to five. She has lunch at noon.",
  "answers": [
   "At noon",
   "At five",
   "At nine",
   "At midnight"
  ]
 },
 {
  "id": "A1-reading-2",
  "level": "A1",
  "skill": "reading",
  "topic": "places",
  "prompt": "When is the library closed?",
  "passage": "The library is next to the park. It is closed on Sunday.",
  "answers": [
   "Sunday",
   "Monday",
   "Friday",
   "Saturday"
  ]
 },
 {
  "id": "A1-reading-3",
  "level": "A1",
  "skill": "reading",
  "topic": "family",
  "prompt": "How many brothers does Ben have?",
  "passage": "Ben has one sister and two brothers.",
  "answers": [
   "Two",
   "One",
   "Three",
   "Four"
  ]
 },
 {
  "id": "A1-reading-4",
  "level": "A1",
  "skill": "reading",
  "topic": "daily-routine",
  "prompt": "How do I get home?",
  "passage": "I go to school by bus, but I walk home.",
  "answers": [
   "On foot",
   "By bus",
   "By train",
   "By car"
  ]
 },
 {
  "id": "A1-reading-5",
  "level": "A1",
  "skill": "reading",
  "topic": "shopping",
  "prompt": "Which shirt costs less?",
  "passage": "The red shirt is ten dollars. The blue shirt is eight dollars.",
  "answers": [
   "The blue one",
   "The red one",
   "Both cost the same",
   "Neither is for sale"
  ]
 },
 {
  "id": "A1-reading-6",
  "level": "A1",
  "skill": "reading",
  "topic": "food",
  "prompt": "What does Sara want to drink?",
  "passage": "Sara wants tea, not coffee. She also wants a sandwich.",
  "answers": [
   "Tea",
   "Coffee",
   "Milk",
   "Juice"
  ]
 },
 {
  "id": "A1-reading-7",
  "level": "A1",
  "skill": "reading",
  "topic": "instructions",
  "prompt": "What should you close?",
  "passage": "Open the window and close the door.",
  "answers": [
   "The door",
   "The window",
   "The book",
   "The bag"
  ]
 },
 {
  "id": "A1-listening-1",
  "level": "A1",
  "skill": "listening",
  "topic": "time",
  "prompt": "When does the train leave?",
  "passage": "The train leaves at seven in the morning.",
  "answers": [
   "7 a.m.",
   "7 p.m.",
   "11 a.m.",
   "Noon"
  ]
 },
 {
  "id": "A1-listening-2",
  "level": "A1",
  "skill": "listening",
  "topic": "places",
  "prompt": "Where is the house?",
  "passage": "My house is behind the supermarket.",
  "answers": [
   "Behind the supermarket",
   "Inside the supermarket",
   "Next to the school",
   "Across from the bank"
  ]
 },
 {
  "id": "A1-listening-3",
  "level": "A1",
  "skill": "listening",
  "topic": "numbers",
  "prompt": "How many tickets?",
  "passage": "I need three tickets, please.",
  "answers": [
   "Three",
   "Two",
   "Four",
   "Five"
  ]
 },
 {
  "id": "A1-listening-4",
  "level": "A1",
  "skill": "listening",
  "topic": "food",
  "prompt": "What does the speaker want?",
  "passage": "I'd like a glass of water, please.",
  "answers": [
   "Water",
   "Tea",
   "Coffee",
   "Milk"
  ]
 },
 {
  "id": "A1-listening-5",
  "level": "A1",
  "skill": "listening",
  "topic": "daily-routine",
  "prompt": "When does the speaker play?",
  "passage": "I play football on Fridays.",
  "answers": [
   "Friday",
   "Tuesday",
   "Sunday",
   "Monday"
  ]
 },
 {
  "id": "A1-listening-6",
  "level": "A1",
  "skill": "listening",
  "topic": "weather",
  "prompt": "What should you take?",
  "passage": "It's cold today. Take your coat.",
  "answers": [
   "A coat",
   "A hat",
   "A book",
   "A bag"
  ]
 },
 {
  "id": "A1-listening-7",
  "level": "A1",
  "skill": "listening",
  "topic": "shopping",
  "prompt": "When does it open?",
  "passage": "The shop opens at ten.",
  "answers": [
   "Ten",
   "Two",
   "Six",
   "Eight"
  ]
 },
 {
  "id": "A2-grammar-1",
  "level": "A2",
  "skill": "grammar",
  "topic": "past-simple",
  "prompt": "Yesterday, we ___ to the museum.",
  "answers": [
   "went",
   "go",
   "goes",
   "going"
  ]
 },
 {
  "id": "A2-grammar-2",
  "level": "A2",
  "skill": "grammar",
  "topic": "past-simple",
  "prompt": "Did you ___ the email last night?",
  "answers": [
   "send",
   "sent",
   "sending",
   "sends"
  ]
 },
 {
  "id": "A2-grammar-3",
  "level": "A2",
  "skill": "grammar",
  "topic": "future",
  "prompt": "Look at those clouds! It ___ rain.",
  "answers": [
   "is going to",
   "went to",
   "has been",
   "used to"
  ]
 },
 {
  "id": "A2-grammar-4",
  "level": "A2",
  "skill": "grammar",
  "topic": "comparatives",
  "prompt": "This bag is ___ than that one.",
  "answers": [
   "heavier",
   "heaviest",
   "heavy",
   "more heavy"
  ]
 },
 {
  "id": "A2-grammar-5",
  "level": "A2",
  "skill": "grammar",
  "topic": "quantifiers",
  "prompt": "There isn't ___ milk left.",
  "answers": [
   "much",
   "many",
   "few",
   "several"
  ]
 },
 {
  "id": "A2-grammar-6",
  "level": "A2",
  "skill": "grammar",
  "topic": "past-continuous",
  "prompt": "I ___ dinner when the phone rang.",
  "answers": [
   "was cooking",
   "cook",
   "have cooked",
   "will cook"
  ]
 },
 {
  "id": "A2-grammar-7",
  "level": "A2",
  "skill": "grammar",
  "topic": "modals",
  "prompt": "You ___ bring your passport to enter; it's required.",
  "answers": [
   "must",
   "might",
   "could",
   "would"
  ]
 },
 {
  "id": "A2-grammar-8",
  "level": "A2",
  "skill": "grammar",
  "topic": "present-perfect",
  "prompt": "I have lived here ___ 2020.",
  "answers": [
   "since",
   "for",
   "during",
   "until"
  ]
 },
 {
  "id": "A2-vocabulary-1",
  "level": "A2",
  "skill": "vocabulary",
  "topic": "travel",
  "prompt": "The flight was ___, so we waited two extra hours.",
  "answers": [
   "delayed",
   "delivered",
   "divided",
   "described"
  ]
 },
 {
  "id": "A2-vocabulary-2",
  "level": "A2",
  "skill": "vocabulary",
  "topic": "work",
  "prompt": "I have an ___ with my dentist at three.",
  "answers": [
   "appointment",
   "advertisement",
   "announcement",
   "argument"
  ]
 },
 {
  "id": "A2-vocabulary-3",
  "level": "A2",
  "skill": "vocabulary",
  "topic": "shopping",
  "prompt": "The shoes don't fit. Can I ___ them for a larger pair?",
  "answers": [
   "exchange",
   "explain",
   "expect",
   "expand"
  ]
 },
 {
  "id": "A2-vocabulary-4",
  "level": "A2",
  "skill": "vocabulary",
  "topic": "directions",
  "prompt": "Go straight and turn left at the next ___.",
  "answers": [
   "intersection",
   "invitation",
   "instruction",
   "introduction"
  ]
 },
 {
  "id": "A2-vocabulary-5",
  "level": "A2",
  "skill": "vocabulary",
  "topic": "feelings",
  "prompt": "I was ___ when I heard the good news.",
  "answers": [
   "delighted",
   "exhausted",
   "confused",
   "worried"
  ]
 },
 {
  "id": "A2-vocabulary-6",
  "level": "A2",
  "skill": "vocabulary",
  "topic": "daily-routine",
  "prompt": "Please ___ me to call my mother tomorrow.",
  "answers": [
   "remind",
   "remember",
   "repeat",
   "reply"
  ]
 },
 {
  "id": "A2-vocabulary-7",
  "level": "A2",
  "skill": "vocabulary",
  "topic": "food",
  "prompt": "A person who does not eat meat is a ___.",
  "answers": [
   "vegetarian",
   "customer",
   "waiter",
   "baker"
  ]
 },
 {
  "id": "A2-vocabulary-8",
  "level": "A2",
  "skill": "vocabulary",
  "topic": "work",
  "prompt": "The opposite of arriving late is arriving ___.",
  "answers": [
   "on time",
   "at once",
   "in public",
   "by chance"
  ]
 },
 {
  "id": "A2-reading-1",
  "level": "A2",
  "skill": "reading",
  "topic": "schedule",
  "prompt": "When will Leo see the doctor?",
  "passage": "The doctor moved Leo's appointment from Monday to Wednesday because she is away on Monday.",
  "answers": [
   "Wednesday",
   "Monday",
   "Tuesday",
   "Friday"
  ]
 },
 {
  "id": "A2-reading-2",
  "level": "A2",
  "skill": "reading",
  "topic": "travel",
  "prompt": "Which option is no longer available?",
  "passage": "The last bus has already left. We can either take a taxi or walk for forty minutes.",
  "answers": [
   "Taking the bus",
   "Taking a taxi",
   "Walking",
   "Choosing between two options"
  ]
 },
 {
  "id": "A2-reading-3",
  "level": "A2",
  "skill": "reading",
  "topic": "shopping",
  "prompt": "What must customers keep?",
  "passage": "Customers can return unused items within fourteen days if they keep the receipt.",
  "answers": [
   "The receipt",
   "The original shopping bag",
   "A new item",
   "A bank card"
  ]
 },
 {
  "id": "A2-reading-4",
  "level": "A2",
  "skill": "reading",
  "topic": "work",
  "prompt": "Where will Nina work this Friday?",
  "passage": "Nina usually works from home on Fridays, but this week she has to attend a meeting at the office.",
  "answers": [
   "At the office",
   "At home",
   "At the library",
   "On a train"
  ]
 },
 {
  "id": "A2-reading-5",
  "level": "A2",
  "skill": "reading",
  "topic": "social",
  "prompt": "Why did they change the time?",
  "passage": "Jack invited me to dinner, but I have a class until eight. We agreed to meet at nine instead.",
  "answers": [
   "The speaker has a class",
   "Jack is cooking late",
   "The restaurant is closed",
   "They missed a bus"
  ]
 },
 {
  "id": "A2-reading-6",
  "level": "A2",
  "skill": "reading",
  "topic": "travel",
  "prompt": "What is included at no extra cost?",
  "passage": "The hotel offers free breakfast, but guests have to pay to use the swimming pool.",
  "answers": [
   "Breakfast",
   "Swimming",
   "Dinner",
   "Parking"
  ]
 },
 {
  "id": "A2-reading-7",
  "level": "A2",
  "skill": "reading",
  "topic": "instructions",
  "prompt": "What should you do first?",
  "passage": "If you lose your card, call the office immediately. You can collect a new one the next day.",
  "answers": [
   "Call the office",
   "Collect a card immediately",
   "Wait a week",
   "Send a letter"
  ]
 },
 {
  "id": "A2-listening-1",
  "level": "A2",
  "skill": "listening",
  "topic": "schedule",
  "prompt": "What is the new meeting time?",
  "passage": "We were going to meet at six, but the restaurant is busy. Let's meet at half past seven.",
  "answers": [
   "7:30",
   "6:30",
   "6:00",
   "7:00"
  ]
 },
 {
  "id": "A2-listening-2",
  "level": "A2",
  "skill": "listening",
  "topic": "travel",
  "prompt": "When is admission free?",
  "passage": "The museum is free on Tuesdays, but on other days adults pay twelve dollars.",
  "answers": [
   "Tuesday",
   "Thursday",
   "Every day",
   "Saturday"
  ]
 },
 {
  "id": "A2-listening-3",
  "level": "A2",
  "skill": "listening",
  "topic": "shopping",
  "prompt": "Why is the jacket being returned?",
  "passage": "I'm returning this jacket because the sleeves are too short, not because of the color.",
  "answers": [
   "The sleeves are too short",
   "The color is wrong",
   "It costs too much",
   "It has a hole"
  ]
 },
 {
  "id": "A2-listening-4",
  "level": "A2",
  "skill": "listening",
  "topic": "directions",
  "prompt": "Which turn should you take?",
  "passage": "Walk past the bank, then take the second right. The cafe is on your left.",
  "answers": [
   "The second right",
   "The first right",
   "The second left",
   "The first left"
  ]
 },
 {
  "id": "A2-listening-5",
  "level": "A2",
  "skill": "listening",
  "topic": "work",
  "prompt": "What still needs to happen?",
  "passage": "I finished the report yesterday, but I haven't emailed it to my manager yet.",
  "answers": [
   "Email the report",
   "Write the report",
   "Meet the manager",
   "Print the report"
  ]
 },
 {
  "id": "A2-listening-6",
  "level": "A2",
  "skill": "listening",
  "topic": "social",
  "prompt": "Why can't the speaker attend?",
  "passage": "I'm sorry I can't come to your party. My parents are visiting from another city.",
  "answers": [
   "Family is visiting",
   "The party was canceled",
   "The speaker is ill",
   "The speaker has lost the invitation"
  ]
 },
 {
  "id": "A2-listening-7",
  "level": "A2",
  "skill": "listening",
  "topic": "food",
  "prompt": "What is suggested for someone avoiding dairy?",
  "passage": "The soup contains milk, so if you can't have dairy, choose the salad instead.",
  "answers": [
   "The salad",
   "The soup",
   "Both dishes",
   "A glass of milk"
  ]
 },
 {
  "id": "B1-grammar-1",
  "level": "B1",
  "skill": "grammar",
  "topic": "present-perfect",
  "prompt": "She ___ three books so far this month.",
  "answers": [
   "has read",
   "reads",
   "had read",
   "is reading"
  ]
 },
 {
  "id": "B1-grammar-2",
  "level": "B1",
  "skill": "grammar",
  "topic": "first-conditional",
  "prompt": "If it rains tomorrow, we ___ the picnic.",
  "answers": [
   "will cancel",
   "canceled",
   "would have canceled",
   "had canceled"
  ]
 },
 {
  "id": "B1-grammar-3",
  "level": "B1",
  "skill": "grammar",
  "topic": "second-conditional",
  "prompt": "If I had more free time, I ___ a new language.",
  "answers": [
   "would learn",
   "will learn",
   "learned",
   "had learned"
  ]
 },
 {
  "id": "B1-grammar-4",
  "level": "B1",
  "skill": "grammar",
  "topic": "passive",
  "prompt": "The bridge ___ in 2010.",
  "answers": [
   "was built",
   "has build",
   "built",
   "was building"
  ]
 },
 {
  "id": "B1-grammar-5",
  "level": "B1",
  "skill": "grammar",
  "topic": "relative-clauses",
  "prompt": "The woman ___ helped us is a nurse.",
  "answers": [
   "who",
   "which",
   "whose",
   "where"
  ]
 },
 {
  "id": "B1-grammar-6",
  "level": "B1",
  "skill": "grammar",
  "topic": "reported-speech",
  "prompt": "He said he ___ tired and needed a break.",
  "answers": [
   "was",
   "has",
   "does",
   "be"
  ]
 },
 {
  "id": "B1-grammar-7",
  "level": "B1",
  "skill": "grammar",
  "topic": "gerunds",
  "prompt": "She enjoys ___ in the park.",
  "answers": [
   "running",
   "to running",
   "run",
   "runs"
  ]
 },
 {
  "id": "B1-grammar-8",
  "level": "B1",
  "skill": "grammar",
  "topic": "past-perfect",
  "prompt": "By the time we arrived, the concert ___.",
  "answers": [
   "had started",
   "starts",
   "has started",
   "is starting"
  ]
 },
 {
  "id": "B1-vocabulary-1",
  "level": "B1",
  "skill": "vocabulary",
  "topic": "work",
  "prompt": "We need to ___ a solution before the deadline.",
  "answers": [
   "come up with",
   "get away from",
   "look down on",
   "run out of"
  ]
 },
 {
  "id": "B1-vocabulary-2",
  "level": "B1",
  "skill": "vocabulary",
  "topic": "travel",
  "prompt": "The hotel is within walking ___ of the station.",
  "answers": [
   "distance",
   "direction",
   "departure",
   "duration"
  ]
 },
 {
  "id": "B1-vocabulary-3",
  "level": "B1",
  "skill": "vocabulary",
  "topic": "work",
  "prompt": "She is ___ for organizing the conference.",
  "answers": [
   "responsible",
   "available",
   "convenient",
   "familiar"
  ]
 },
 {
  "id": "B1-vocabulary-4",
  "level": "B1",
  "skill": "vocabulary",
  "topic": "social",
  "prompt": "I didn't ___ to offend you; I was only joking.",
  "answers": [
   "intend",
   "pretend",
   "extend",
   "attend"
  ]
 },
 {
  "id": "B1-vocabulary-5",
  "level": "B1",
  "skill": "vocabulary",
  "topic": "planning",
  "prompt": "The event was ___ due to heavy snow and will take place next month.",
  "answers": [
   "postponed",
   "permitted",
   "promoted",
   "prepared"
  ]
 },
 {
  "id": "B1-vocabulary-6",
  "level": "B1",
  "skill": "vocabulary",
  "topic": "communication",
  "prompt": "Could you ___ what you mean by that?",
  "answers": [
   "clarify",
   "classify",
   "calculate",
   "combine"
  ]
 },
 {
  "id": "B1-vocabulary-7",
  "level": "B1",
  "skill": "vocabulary",
  "topic": "work",
  "prompt": "The team made significant ___ toward its goal.",
  "answers": [
   "progress",
   "process",
   "promise",
   "project"
  ]
 },
 {
  "id": "B1-vocabulary-8",
  "level": "B1",
  "skill": "vocabulary",
  "topic": "daily-routine",
  "prompt": "I try to ___ spending too much time on my phone.",
  "answers": [
   "avoid",
   "admit",
   "allow",
   "afford"
  ]
 },
 {
  "id": "B1-reading-1",
  "level": "B1",
  "skill": "reading",
  "topic": "inference",
  "prompt": "What helped Maya succeed?",
  "passage": "Although Maya had prepared carefully for the presentation, the projector stopped working. She gave the talk without slides and received positive feedback.",
  "answers": [
   "Adapting to a technical problem",
   "Canceling the presentation",
   "Replacing the projector before speaking",
   "Reading all her slides"
  ]
 },
 {
  "id": "B1-reading-2",
  "level": "B1",
  "skill": "reading",
  "topic": "cause-effect",
  "prompt": "What disadvantage was reported?",
  "passage": "A company introduced flexible hours. Staff reported less stress, but managers noticed that scheduling meetings became more difficult.",
  "answers": [
   "Coordinating meetings was harder",
   "Staff became more stressed",
   "Work hours became fixed",
   "Employees stopped attending meetings"
  ]
 },
 {
  "id": "B1-reading-3",
  "level": "B1",
  "skill": "reading",
  "topic": "main-idea",
  "prompt": "What is the main point?",
  "passage": "Many people buy reusable bottles to reduce waste. However, the benefit depends on using them repeatedly rather than replacing them frequently.",
  "answers": [
   "Reuse bottles many times for environmental benefit",
   "Buy new reusable bottles regularly",
   "Avoid drinking water outside",
   "All bottles have the same environmental impact"
  ]
 },
 {
  "id": "B1-reading-4",
  "level": "B1",
  "skill": "reading",
  "topic": "inference",
  "prompt": "Which worry proved unfounded?",
  "passage": "When the cafe opened a second branch, its original customers worried that service would change. Six months later, the original cafe still had the same staff and menu.",
  "answers": [
   "The original cafe would change its service",
   "The second branch would close",
   "The menu would become cheaper",
   "The staff would open a third branch"
  ]
 },
 {
  "id": "B1-reading-5",
  "level": "B1",
  "skill": "reading",
  "topic": "contrast",
  "prompt": "Why might commuters avoid cycling?",
  "passage": "Cycling is often faster than driving in the city centre during rush hour. Yet in areas without safe cycle lanes, many commuters prefer public transport.",
  "answers": [
   "A lack of safe cycle lanes",
   "The cost of bus tickets",
   "Driving is always faster",
   "Bicycles cannot be used in cities"
  ]
 },
 {
  "id": "B1-reading-6",
  "level": "B1",
  "skill": "reading",
  "topic": "purpose",
  "prompt": "What is the purpose of the scheme?",
  "passage": "To help new employees settle in, the firm pairs each one with an experienced colleague for the first month.",
  "answers": [
   "Supporting new employees",
   "Assessing experienced workers",
   "Reducing salaries",
   "Replacing training permanently"
  ]
 },
 {
  "id": "B1-reading-7",
  "level": "B1",
  "skill": "reading",
  "topic": "cause-effect",
  "prompt": "What change increased participation?",
  "passage": "The community garden attracted few volunteers until organizers offered weekend sessions. Participation then doubled.",
  "answers": [
   "Offering weekend sessions",
   "Closing the garden on weekends",
   "Hiring a new gardener",
   "Reducing available sessions"
  ]
 },
 {
  "id": "B1-listening-1",
  "level": "B1",
  "skill": "listening",
  "topic": "inference",
  "prompt": "What prevented a late submission?",
  "passage": "I thought I'd miss the deadline, but a colleague helped me finish the last section, so we submitted everything on time.",
  "answers": [
   "A colleague helped",
   "The deadline was extended",
   "The task was canceled",
   "The last section was removed"
  ]
 },
 {
  "id": "B1-listening-2",
  "level": "B1",
  "skill": "listening",
  "topic": "contrast",
  "prompt": "What is the drawback?",
  "passage": "I enjoy living in the city because everything is close, although the traffic noise sometimes makes it hard to sleep.",
  "answers": [
   "Traffic noise",
   "Long distances",
   "Lack of shops",
   "High train fares"
  ]
 },
 {
  "id": "B1-listening-3",
  "level": "B1",
  "skill": "listening",
  "topic": "purpose",
  "prompt": "Why offer a free trial?",
  "passage": "We're offering a free trial so customers can decide whether the service suits them before paying.",
  "answers": [
   "To let customers evaluate the service",
   "To raise prices immediately",
   "To avoid customer feedback",
   "To replace all paid plans"
  ]
 },
 {
  "id": "B1-listening-4",
  "level": "B1",
  "skill": "listening",
  "topic": "cause-effect",
  "prompt": "Why is the cause uncertain?",
  "passage": "Sales rose after we changed the website, but we can't tell whether the redesign caused the increase because a holiday promotion was running too.",
  "answers": [
   "A promotion was happening at the same time",
   "The website never changed",
   "Sales declined",
   "There was no holiday"
  ]
 },
 {
  "id": "B1-listening-5",
  "level": "B1",
  "skill": "listening",
  "topic": "inference",
  "prompt": "Why did the speaker choose the train?",
  "passage": "I'd planned to drive, but the forecast said roads might freeze. I booked a train ticket instead.",
  "answers": [
   "Concern about icy roads",
   "The train was canceled",
   "The car was sold",
   "The destination changed"
  ]
 },
 {
  "id": "B1-listening-6",
  "level": "B1",
  "skill": "listening",
  "topic": "main-idea",
  "prompt": "What support is needed?",
  "passage": "Our new colleague knows the software well, so she doesn't need technical training. What she needs is time to understand how our team makes decisions.",
  "answers": [
   "Learning team procedures",
   "Basic software training",
   "Buying new software",
   "Changing teams"
  ]
 },
 {
  "id": "B1-listening-7",
  "level": "B1",
  "skill": "listening",
  "topic": "schedule",
  "prompt": "When will it be sent today?",
  "passage": "We can send the draft today, provided everyone approves it by noon. Otherwise we'll send it tomorrow.",
  "answers": [
   "If approval arrives by noon",
   "Regardless of approval",
   "Only after tomorrow",
   "If nobody replies"
  ]
 },
 {
  "id": "B2-grammar-1",
  "level": "B2",
  "skill": "grammar",
  "topic": "third-conditional",
  "prompt": "If they had checked the address, they ___ the wrong building.",
  "answers": [
   "would not have entered",
   "will not enter",
   "would not enter",
   "had not entered"
  ]
 },
 {
  "id": "B2-grammar-2",
  "level": "B2",
  "skill": "grammar",
  "topic": "mixed-conditional",
  "prompt": "If I had accepted that job, I ___ in London now.",
  "answers": [
   "would be living",
   "will be living",
   "had lived",
   "would have lived"
  ]
 },
 {
  "id": "B2-grammar-3",
  "level": "B2",
  "skill": "grammar",
  "topic": "inversion",
  "prompt": "Rarely ___ such a convincing argument.",
  "answers": [
   "have I heard",
   "I have heard",
   "I heard",
   "I had hear"
  ]
 },
 {
  "id": "B2-grammar-4",
  "level": "B2",
  "skill": "grammar",
  "topic": "concession",
  "prompt": "___ the considerable expense, the project was approved.",
  "answers": [
   "Despite",
   "Although",
   "Even though",
   "Because"
  ]
 },
 {
  "id": "B2-grammar-5",
  "level": "B2",
  "skill": "grammar",
  "topic": "modal-deduction",
  "prompt": "The lights are off and nobody answers. They ___ have gone out.",
  "answers": [
   "must",
   "should to",
   "can to",
   "ought"
  ]
 },
 {
  "id": "B2-grammar-6",
  "level": "B2",
  "skill": "grammar",
  "topic": "causative",
  "prompt": "We had the documents ___ before the meeting.",
  "answers": [
   "translated",
   "translate",
   "translating",
   "to translate"
  ]
 },
 {
  "id": "B2-grammar-7",
  "level": "B2",
  "skill": "grammar",
  "topic": "relative-clauses",
  "prompt": "The proposal, ___ aim is to reduce waste, was accepted.",
  "answers": [
   "whose",
   "which",
   "who",
   "where"
  ]
 },
 {
  "id": "B2-grammar-8",
  "level": "B2",
  "skill": "grammar",
  "topic": "subjunctive",
  "prompt": "The committee recommended that the report ___ published immediately.",
  "answers": [
   "be",
   "is",
   "was",
   "been"
  ]
 },
 {
  "id": "B2-vocabulary-1",
  "level": "B2",
  "skill": "vocabulary",
  "topic": "precision",
  "prompt": "The evidence is too ___ to draw a firm conclusion.",
  "answers": [
   "inconclusive",
   "inevitable",
   "indispensable",
   "intact"
  ]
 },
 {
  "id": "B2-vocabulary-2",
  "level": "B2",
  "skill": "vocabulary",
  "topic": "work",
  "prompt": "We need to ___ the potential risks against the expected benefits.",
  "answers": [
   "weigh",
   "withdraw",
   "withstand",
   "widen"
  ]
 },
 {
  "id": "B2-vocabulary-3",
  "level": "B2",
  "skill": "vocabulary",
  "topic": "argument",
  "prompt": "The report ___ the assumption that higher spending always improves results.",
  "answers": [
   "challenges",
   "enables",
   "distributes",
   "retains"
  ]
 },
 {
  "id": "B2-vocabulary-4",
  "level": "B2",
  "skill": "vocabulary",
  "topic": "communication",
  "prompt": "Her apology sounded sincere, but she failed to ___ the underlying issue.",
  "answers": [
   "address",
   "allocate",
   "anticipate",
   "assemble"
  ]
 },
 {
  "id": "B2-vocabulary-5",
  "level": "B2",
  "skill": "vocabulary",
  "topic": "work",
  "prompt": "The two departments reached a ___ after several rounds of negotiation.",
  "answers": [
   "compromise",
   "contradiction",
   "comparison",
   "composition"
  ]
 },
 {
  "id": "B2-vocabulary-6",
  "level": "B2",
  "skill": "vocabulary",
  "topic": "precision",
  "prompt": "The new policy is intended to ___ existing inequalities rather than increase them.",
  "answers": [
   "mitigate",
   "magnify",
   "maintain",
   "multiply"
  ]
 },
 {
  "id": "B2-vocabulary-7",
  "level": "B2",
  "skill": "vocabulary",
  "topic": "argument",
  "prompt": "The findings are ___ with earlier studies; they support the same conclusion.",
  "answers": [
   "consistent",
   "consecutive",
   "conditional",
   "considerate"
  ]
 },
 {
  "id": "B2-vocabulary-8",
  "level": "B2",
  "skill": "vocabulary",
  "topic": "communication",
  "prompt": "He gave a ___ account of the event, acknowledging both strengths and shortcomings.",
  "answers": [
   "balanced",
   "biased",
   "dismissive",
   "one-sided"
  ]
 },
 {
  "id": "B2-reading-1",
  "level": "B2",
  "skill": "reading",
  "topic": "inference",
  "prompt": "What condition do critics emphasize?",
  "passage": "The council's plan was welcomed for its environmental ambitions, but critics argued that its benefits would be unevenly distributed unless low-income households received support.",
  "answers": [
   "Support for low-income households",
   "Abandoning environmental goals",
   "Increasing benefits only for wealthy households",
   "Removing all household costs immediately"
  ]
 },
 {
  "id": "B2-reading-2",
  "level": "B2",
  "skill": "reading",
  "topic": "argument",
  "prompt": "What can reasonably be concluded?",
  "passage": "The study found an association between sleep and exam performance. Its authors warned that they had not controlled for factors such as study habits.",
  "answers": [
   "The association does not establish causation",
   "More sleep necessarily causes better grades",
   "Study habits have no effect",
   "The authors proved sleep has no relationship to grades"
  ]
 },
 {
  "id": "B2-reading-3",
  "level": "B2",
  "skill": "reading",
  "topic": "contrast",
  "prompt": "What does the author qualify?",
  "passage": "Although automation reduces repetitive work, it may shift the burden toward monitoring and resolving exceptional cases. The overall workload therefore depends on implementation.",
  "answers": [
   "The assumption that automation always reduces workload",
   "The existence of repetitive tasks",
   "The need for computers",
   "The fact that implementation takes time"
  ]
 },
 {
  "id": "B2-reading-4",
  "level": "B2",
  "skill": "reading",
  "topic": "inference",
  "prompt": "What is the manager's position?",
  "passage": "The manager endorsed the proposal in principle but refused to commit funds until a pilot demonstrated measurable savings.",
  "answers": [
   "Conditional support",
   "Unconditional approval",
   "Complete rejection",
   "No interest in savings"
  ]
 },
 {
  "id": "B2-reading-5",
  "level": "B2",
  "skill": "reading",
  "topic": "main-idea",
  "prompt": "What is the central warning?",
  "passage": "A policy designed around the average user may work for most people while excluding those with less common needs. Testing only with typical users can conceal this problem.",
  "answers": [
   "Typical-user testing may miss exclusion",
   "Average users should never be studied",
   "Rare needs are always easy to identify",
   "Policies must exclude most users"
  ]
 },
 {
  "id": "B2-reading-6",
  "level": "B2",
  "skill": "reading",
  "topic": "argument",
  "prompt": "Why might the policy miss its intended goal?",
  "passage": "Public transport fares were reduced to attract drivers. Ridership rose, but surveys showed many new passengers had previously walked rather than driven.",
  "answers": [
   "New riders may not have switched from cars",
   "Ridership fell after the change",
   "Drivers received cheaper fuel",
   "Walking became legally restricted"
  ]
 },
 {
  "id": "B2-reading-7",
  "level": "B2",
  "skill": "reading",
  "topic": "inference",
  "prompt": "Why was a range appropriate?",
  "passage": "The researcher deliberately reported a range rather than a single estimate because small changes in assumptions produced substantially different results.",
  "answers": [
   "The estimate was sensitive to assumptions",
   "The researcher had exact results",
   "The assumptions were identical",
   "A range removes all uncertainty"
  ]
 },
 {
  "id": "B2-listening-1",
  "level": "B2",
  "skill": "listening",
  "topic": "argument",
  "prompt": "What limitation is identified?",
  "passage": "The pilot produced encouraging results, but the participants volunteered, so they may have been more motivated than the wider population.",
  "answers": [
   "Volunteer selection may bias results",
   "The results were entirely negative",
   "The study had no participants",
   "The wider population was tested first"
  ]
 },
 {
  "id": "B2-listening-2",
  "level": "B2",
  "skill": "listening",
  "topic": "inference",
  "prompt": "What does the speaker favor now?",
  "passage": "I'd support the expansion if we had evidence that demand would remain high. For now, I think a temporary increase in capacity is less risky.",
  "answers": [
   "A temporary capacity increase",
   "Permanent expansion immediately",
   "Reducing capacity permanently",
   "Ignoring demand entirely"
  ]
 },
 {
  "id": "B2-listening-3",
  "level": "B2",
  "skill": "listening",
  "topic": "contrast",
  "prompt": "Who may face greater difficulty?",
  "passage": "The policy appears straightforward on paper. In practice, however, small businesses may struggle with the reporting requirements, even if larger firms can absorb the cost.",
  "answers": [
   "Small businesses",
   "Larger firms",
   "Policy authors",
   "Customers only"
  ]
 },
 {
  "id": "B2-listening-4",
  "level": "B2",
  "skill": "listening",
  "topic": "argument",
  "prompt": "What conclusion is cautioned against?",
  "passage": "Our costs declined after the new software was introduced, but the improvement could also reflect falling supplier prices. We should avoid attributing the entire change to technology.",
  "answers": [
   "Technology alone caused the savings",
   "Supplier prices fell",
   "Costs declined",
   "Several factors may matter"
  ]
 },
 {
  "id": "B2-listening-5",
  "level": "B2",
  "skill": "listening",
  "topic": "purpose",
  "prompt": "Why collect specific examples?",
  "passage": "Rather than asking employees whether they're satisfied in general, we're collecting specific examples of barriers they face, so we can make changes that are actionable.",
  "answers": [
   "To identify practical improvements",
   "To avoid making changes",
   "To measure general satisfaction only",
   "To rank employees by performance"
  ]
 },
 {
  "id": "B2-listening-6",
  "level": "B2",
  "skill": "listening",
  "topic": "inference",
  "prompt": "What was her concern?",
  "passage": "She didn't reject the idea outright. She simply questioned whether the team had enough capacity to implement it before the launch.",
  "answers": [
   "The team's available capacity",
   "The idea's legality",
   "The price of the launch",
   "The lack of any idea"
  ]
 },
 {
  "id": "B2-listening-7",
  "level": "B2",
  "skill": "listening",
  "topic": "main-idea",
  "prompt": "What is the main point?",
  "passage": "A cheaper product may seem like a better deal, yet if it needs frequent replacement, the total cost over several years can exceed that of a durable alternative.",
  "answers": [
   "Consider total cost over time",
   "Always buy the cheapest product",
   "Durable products never cost more",
   "Replacement cost is irrelevant"
  ]
 }
];
