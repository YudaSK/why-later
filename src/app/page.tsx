import RescueFlow from "@/components/RescueFlow";

type SearchParams = Promise<{
  rescue?: string | string[];
  task?: string | string[];
}>;

/** Extract one clean non-empty string from a possible array param. */
function cleanParam(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first !== "string") return null;
  const trimmed = first.trim();
  return trimmed === "" ? null : trimmed;
}

export default async function Home({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const rescue = cleanParam(params.rescue);
  const task = cleanParam(params.task);
  return <RescueFlow initialRescueSource={rescue} initialTask={task} />;
}
