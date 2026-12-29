import React from 'react';

interface RichContentViewProps {
  content: string;
}

type Block =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'p'; text: string };

function parseBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let listBuffer: string[] = [];
  let paragraphBuffer: string[] = [];

  const flushList = () => {
    if (listBuffer.length > 0) {
      blocks.push({ type: 'list', items: listBuffer });
      listBuffer = [];
    }
  };

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      blocks.push({ type: 'p', text: paragraphBuffer.join(' ') });
      paragraphBuffer = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      flushParagraph();
      continue;
    }

    if (trimmed.startsWith('### ')) {
      flushList();
      flushParagraph();
      blocks.push({ type: 'h3', text: trimmed.slice(4).trim() });
    } else if (trimmed.startsWith('## ')) {
      flushList();
      flushParagraph();
      blocks.push({ type: 'h2', text: trimmed.slice(3).trim() });
    } else if (trimmed.startsWith('# ')) {
      flushList();
      flushParagraph();
      blocks.push({ type: 'h2', text: trimmed.slice(2).trim() });
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      flushParagraph();
      listBuffer.push(trimmed.slice(2).trim());
    } else {
      flushList();
      paragraphBuffer.push(trimmed);
    }
  }

  flushList();
  flushParagraph();
  return blocks;
}

function renderInlineEmphasis(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#111111]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const RichContentView: React.FC<RichContentViewProps> = ({ content }) => {
  const blocks = parseBlocks(content);

  if (blocks.length === 0) {
    return <p className="text-sm text-[#6B6760]">No content added yet.</p>;
  }

  return (
    <div className="space-y-4 text-[#3F3F46] leading-relaxed">
      {blocks.map((block, idx) => {
        if (block.type === 'h2') {
          return (
            <h2
              key={idx}
              className="font-display text-xl sm:text-2xl font-bold text-[#111111] pt-3"
            >
              {block.text}
            </h2>
          );
        }
        if (block.type === 'h3') {
          return (
            <h3 key={idx} className="font-display text-lg font-semibold text-[#111111] pt-2">
              {block.text}
            </h3>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={idx} className="list-disc pl-6 space-y-1.5 text-sm sm:text-base">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInlineEmphasis(item)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} className="text-sm sm:text-base">
            {renderInlineEmphasis(block.text)}
          </p>
        );
      })}
    </div>
  );
};
