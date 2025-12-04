export const CHAT_TYPE = ['user', 'assistant'] as const;

export type ChatType = (typeof CHAT_TYPE)[number];
