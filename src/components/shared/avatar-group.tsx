import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getInitials } from "@/lib/utils/format";

export interface AvatarMember {
  id: string;
  name: string;
  image?: string | null;
}

export function AvatarGroup({
  members,
  max = 4,
}: {
  members: AvatarMember[];
  max?: number;
}) {
  const visible = members.slice(0, max);
  const overflow = Math.max(0, members.length - max);

  return (
    <div className="flex -space-x-2">
      {visible.map((m) => (
        <Avatar key={m.id} className="h-7 w-7 border-2 border-surface">
          {m.image ? <AvatarImage src={m.image} alt={m.name} /> : null}
          <AvatarFallback className="text-[10px]">
            {getInitials(m.name)}
          </AvatarFallback>
        </Avatar>
      ))}
      {overflow > 0 && (
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-soft text-[10px] font-bold text-foreground ring-2 ring-surface">
          +{overflow}
        </div>
      )}
    </div>
  );
}
