import { queryOptions } from "@tanstack/react-query";
import { getDemonstration } from "./demonstrations.functions";

// retry explícito: vale também no loader do servidor, onde o padrão do Query é não tentar de novo.
export const demoQuery = (id: string) => queryOptions({
  queryKey: ["demonstration", id],
  queryFn: () => getDemonstration({ data: { id } }),
  retry: 2,
  retryDelay: (attempt) => 800 * 2 ** attempt,
});