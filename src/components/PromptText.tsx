import { tokenizeTemplate } from '../lib/prompt';
import { cx } from '../lib/utils';

interface PromptTextProps {
  text: string;
  tone?: 'light' | 'dark';
}

/** Renders template text and highlights unresolved {{variables}}. */
export function PromptText({ text, tone = 'light' }: PromptTextProps) {
  const tokens = tokenizeTemplate(text);
  return (
    <>
      {tokens.map((token, index) =>
        token.type === 'variable' ? (
          <span
            key={index}
            className={cx(
              'rounded px-1 py-0.5 font-semibold',
              tone === 'dark'
                ? 'bg-accent/20 text-[#ffb39a]'
                : 'bg-accent/10 text-[#b93a0f]',
            )}
          >
            {token.value}
          </span>
        ) : (
          <span key={index}>{token.value}</span>
        ),
      )}
    </>
  );
}
