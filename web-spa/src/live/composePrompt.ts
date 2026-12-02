/** Join authored instruction blocks in order, retaining the last exact duplicate.
 * Keep block contents opaque: never rewrite examples, tool syntax or user data. */
export function composePrompt(blocks:readonly string[]):string{
 return blocks.filter((block,index)=>Boolean(block)&&blocks.lastIndexOf(block)===index).join("\n");
}
