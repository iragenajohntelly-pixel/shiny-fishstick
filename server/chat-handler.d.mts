type ChatRequest = {
  method: string;
  url: string;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
};

type ChatResponse = {
  status: number;
  headers: { forEach(callback: (value: string, key: string) => void): void };
  arrayBuffer(): Promise<ArrayBuffer>;
};

export function handleChatRequest(request: ChatRequest, context?: { ip?: string }): Promise<ChatResponse>;
