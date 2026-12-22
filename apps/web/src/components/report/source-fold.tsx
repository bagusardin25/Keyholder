import type { SourceProof } from '@keyholder/analyzer';
import { Code, Fold } from '../ui';
import { Entry } from './parts';

const SOURCE_TITLE: Record<SourceProof['status'], string> = {
  verified: 'Built from public source code, proven',
  declared: 'Names a source, without proof',
  none: 'The code does not say',
  unchecked: 'Names a source that could not be checked',
};

export function SourceFold({ source }: { source: SourceProof }) {
  return (
    <Fold title="Where the code comes from" answer={SOURCE_TITLE[source.status]}>
      <ul>
        <Entry
          label={
            source.repo && (
              <Code>
                {source.repo}
                {source.commit && ` @ ${source.commit.slice(0, 7)}`}
                {source.ref && ` (${source.ref})`}
              </Code>
            )
          }
        >
          <p>{source.detail}</p>
          {source.evidence.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
              {source.evidence.map((e) => (
                <a key={e.url} className="link" href={e.url} target="_blank" rel="noreferrer">
                  {e.label}
                </a>
              ))}
            </p>
          )}
        </Entry>
      </ul>
    </Fold>
  );
}
