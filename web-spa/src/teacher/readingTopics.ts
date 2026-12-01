// Language-neutral subject directions; the Live model writes the actual reading.
export const READING_TOPICS=[
 "morning routines","food and cooking","shopping and markets","public transport",
 "travel and sightseeing","hotels and accommodation","weather and seasons","friends and family",
 "sports and exercise","music and performances","books and storytelling","film and entertainment",
 "hobbies and crafts","pets and animals","nature and plants","space and astronomy",
 "science and discoveries","technology and inventions","work and teamwork","school and learning",
 "festivals and traditions","history and culture","art and design","health and wellbeing",
 "the environment","community and volunteering","unexpected everyday events","humorous situations",
 "emotions and personal experiences","future plans and ambitions"
] as const;

export function pickReadingTopic(previous="",random=Math.random):string{
 const choices=READING_TOPICS.filter(topic=>topic!==previous);
 return choices[Math.floor(random()*choices.length)]!;
}
