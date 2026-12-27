import type { Kind } from '../sim.ts';

// The shapes live in src/index.html
const Icon = ({ k, className = '' }: { k: Kind; className?: string }) => <svg className={'size-[26px] flex-none fill-current ' + className} aria-hidden="true"><use href={'#' + k} /></svg>;

export { Icon };
