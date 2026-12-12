import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chatGameAction } from "@/domain/chat-game";
import { playChatGame } from "./chat-game.server";

export const chatGame = createServerFn({ method:"POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => chatGameAction.parse(input))
  .handler(({ context, data }) => playChatGame(context, data));
