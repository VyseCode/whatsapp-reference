export function Avatar({
  name,
  color = "#147d63",
  size = "md",
  online = false,
}: {
  name: string;
  color?: string;
  size?: "sm" | "md" | "lg";
  online?: boolean;
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const dimension =
    size === "sm" ? "h-8 w-8 text-xs" : size === "lg" ? "h-14 w-14 text-lg" : "h-10 w-10 text-sm";

  return (
    <span className="relative inline-flex shrink-0" aria-hidden="true">
      <span
        className={`inline-flex items-center justify-center rounded-full font-semibold text-white ${dimension}`}
        style={{ backgroundColor: color }}
      >
        {initials || "?"}
      </span>
      {online && (
        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#2fa36b]" />
      )}
    </span>
  );
}
