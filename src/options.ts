import { HeaderOverride } from './http/header-overrides.js';

interface Options
{
    port?: number,
    domain?: string,
    setApiKey?: string,
    headerOverrides?: HeaderOverride[]
}

export { Options };
