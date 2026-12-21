import { splitQuotedVerses } from '@thekra/practice-core';

interface IQuotedVerseTextProps {
  text: string;
  /** The verse wordings the API found in the text (`QuoteDto.quotedVerses`). */
  quotedVerses?: readonly string[];
}

/** A hadith's text with the verses it quotes between ﴿ ﴾ in the Quran face; the rest stays in the reading face. */
export function QuotedVerseText({ text, quotedVerses }: IQuotedVerseTextProps) {
  let offset = 0;
  return splitQuotedVerses(text, quotedVerses).map((part) => {
    const key = offset;
    offset += part.text.length;
    return part.verse ? (
      <span key={key} className="font-quran text-[1.1em] leading-none">
        ﴿{part.text}﴾
      </span>
    ) : (
      <span key={key}>{part.text}</span>
    );
  });
}
