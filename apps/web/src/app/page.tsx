import Link from 'next/link';
import { CopyButton } from '@/components/copy-button';
import { HomeInspect } from '@/components/home-inspect';
import { oneKeyCount, ProjectLinks } from '@/components/project-rows';
import { Words } from '@/components/words';
import { buildEcosystemReport, mapData } from '@/lib/report';

/** One contract per kind of answer. Each also has a full recording, so its report opens at once. */
const EXAMPLES = [
  { id: 'CBIJBDNZNF4X35BJ4FFZWCDBSCKOP5NB4PLG4SNENRMLAPYG4P5FM6VN', label: 'SolvBTC' },
  { id: 'CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK', label: 'Aquarius' },
  { id: 'CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD', label: 'Blend' },
];
const LISTED = 9;
const COMMAND = 'stellar keyholder inspect <contract>';

export default function InspectPage() {
  const eco = buildEcosystemReport();
  const oneKey = eco.protocols
    .filter((p) => oneKeyCount(p) > 0)
    .sort((a, b) => oneKeyCount(b) - oneKeyCount(a));
  return (
    <>
      <HomeInspect data={mapData()} examples={EXAMPLES} />
      <section
        aria-labelledby="projects-title"
        className="pad bg-paper pb-[clamp(48px,6vw,90px)] pt-[clamp(56px,7vw,110px)]"
      >
        <h2
          id="projects-title"
          data-anim=""
          className="display type-2 mb-[clamp(28px,4vw,60px)] max-w-[19ch]"
        >
          <Words
            text={`In ${eco.protocolsOneSignature} of ${eco.protocolsReplaceable} projects, one key is enough.`}
          />
        </h2>
        <ProjectLinks projects={oneKey.slice(0, LISTED)} />
        <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-5 border-t border-line pt-6">
          <Link href="/report" className="link-strong text-[19px]">
            All {eco.protocols.length} projects
          </Link>
          <p className="flex items-center gap-2 font-mono text-[16px] text-ink-2">
            {COMMAND} <CopyButton value={COMMAND} />
          </p>
        </div>
      </section>
    </>
  );
}
