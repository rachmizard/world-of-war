import type { Kind } from '../sim.ts';

// The shapes live in src/index.html
const Icon = ({ k }: { k: Kind }) => <svg className="i" aria-hidden="true"><use href={'#' + k} /></svg>;

export { Icon };
