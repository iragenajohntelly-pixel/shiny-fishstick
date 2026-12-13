import { handleChatRequest } from "../../server/chat-handler.mjs";

export default async function chat(request, context) {
  return handleChatRequest(request, context);
}
