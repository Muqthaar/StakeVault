import type { ReactNode } from "react";
import Image from "next/image";
import { getPublicImageSource } from "@/lib/public-image";

const tokenPattern = /(!\[([^\]]{0,200})\]\((https:\/\/[^\s)]+)\)|\[([^\]]{1,200})\]\((https:\/\/[^\s)]+)\)|\*\*([^*]{1,500})\*\*)/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const result: ReactNode[] = [];
  let cursor = 0;
  let tokenIndex = 0;

  for (const match of text.matchAll(tokenPattern)) {
    const index = match.index ?? 0;
    if (index > cursor) result.push(text.slice(cursor, index));
    const key = `${keyPrefix}-${tokenIndex++}`;
    if (match[2] !== undefined && match[3]) {
      const imageSource = getPublicImageSource(match[3]);
      if (imageSource) {
        result.push(<Image key={key} src={imageSource} alt={match[2]} width={1200} height={800} className="my-2 h-auto max-h-96 max-w-full rounded-xl object-contain" />);
      } else {
        result.push(match[0]);
      }
    } else if (match[4] && match[5]) {
      result.push(<a key={key} href={match[5]} target="_blank" rel="noreferrer" className="text-primary underline">{match[4]}</a>);
    } else if (match[6]) {
      result.push(<strong key={key}>{match[6]}</strong>);
    }
    cursor = index + match[0].length;
  }

  if (cursor < text.length) result.push(text.slice(cursor));
  return result;
}

export function RichTextLite({ body }: { body: string }) {
  const paragraphs = body.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return (
    <div className="space-y-2 text-sm leading-6 text-muted">
      {paragraphs.map((paragraph, index) => (
        <p key={index}>{renderInline(paragraph, `paragraph-${index}`)}</p>
      ))}
    </div>
  );
}
