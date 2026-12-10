export const TWENTY_ACTION_NAME:"record_twenty_action";
export const MYSTERY_ACTION_NAME:"record_mystery_action";
export const TWENTY_ACTION_TOOL:Record<string,unknown>;
export const MYSTERY_ACTION_TOOL:Record<string,unknown>;
export function isWordGameScope(value:unknown):value is "twenty-questions"|"mystery";
export function wordGameTools(value:unknown):Array<{functionDeclarations:Array<Record<string,unknown>>}>;
export function validWordGameRequest(input:Record<string,unknown>):boolean;
