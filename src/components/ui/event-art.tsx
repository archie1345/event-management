import { Trophy } from "lucide-react";

export function EventArt({
  date,
  poster,
}: {
  date: string;
  poster?: string | null;
}) {
  return (
    <div aria-hidden="true" className="event-art">
      {poster ? (
        <img
          src={`/api/files/${poster}`}
          alt=""
          width={480}
          height={360}
          decoding="async"
        />
      ) : (
        <>
          <Trophy strokeWidth={1.75} />
          <strong>{date.match(/\b\d{4}\b/)?.[0] ?? "Joonbi"}</strong>
          <span>Taekwondo</span>
        </>
      )}
    </div>
  );
}
