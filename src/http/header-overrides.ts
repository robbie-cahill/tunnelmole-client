import { Headers } from './headers.js';

interface HeaderOverride
{
    name: string,
    value: string
}

class HeaderOverrideError extends Error
{
    constructor(message : string) {
        super(message);
        this.name = 'HeaderOverrideError';
    }
}

// RFC 7230 header field names are tokens
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

// Control characters (including CR and LF) would allow header injection
const containsControlCharacters = (value : string) : boolean => {
    for (let index = 0; index < value.length; index++) {
        const characterCode = value.charCodeAt(index);

        if (characterCode <= 0x1F || characterCode === 0x7F) {
            return true;
        }
    }

    return false;
}

// Framing and hop-by-hop headers are owned by Node's http client. Overriding Content-Length
// for example desyncs the body from the advertised length and hangs the local server.
const DENIED_HEADERS = [
    'content-length',
    'transfer-encoding',
    'connection',
    'upgrade',
    'keep-alive',
    'te',
    'trailer'
];

/**
 * Parses raw command line values such as "Host: example.test" into header overrides.
 * Fails fast with an actionable message rather than letting invalid input surface as a
 * confusing error on the first request.
 * Colon (":") is a valid character in header values. So we cannot use split(":") to simplify, as this would split on all colons, including those in header values
 */
const parseHeaderOverrides = (raw : string[]) : HeaderOverride[] => {
    return raw.map((rawOverride) => {
        const separatorIndex = rawOverride.indexOf(':');

        if (separatorIndex === -1) {
            throw invalidOverride(rawOverride, 'expected "Name: value"');
        }

        return validateHeaderOverride(
            rawOverride.slice(0, separatorIndex).trim(),
            rawOverride.slice(separatorIndex + 1).trim(),
            rawOverride
        );
    });
}

/**
 * Validates overrides passed to the programmatic API, where the caller supplies the parsed form.
 */
const validateHeaderOverrides = (overrides : HeaderOverride[]) : HeaderOverride[] => {
    return overrides.map((override) => validateHeaderOverride(
        String(override.name ?? '').trim(),
        String(override.value ?? '').trim(),
        `${override.name}: ${override.value}`
    ));
}

const validateHeaderOverride = (name : string, value : string, rawOverride : string) : HeaderOverride => {
    if (name === '') {
        throw invalidOverride(rawOverride, 'header name is empty');
    }

    if (!HEADER_NAME_PATTERN.test(name)) {
        throw invalidOverride(rawOverride, `"${name}" is not a valid header name`);
    }

    if (value === '') {
        throw invalidOverride(rawOverride, 'header value is empty');
    }

    if (containsControlCharacters(value)) {
        throw invalidOverride(rawOverride, 'header value contains control characters');
    }

    if (isDeniedHeader(name)) {
        throw invalidOverride(rawOverride, `"${name}" is managed by Tunnelmole and cannot be overridden`);
    }

    return { name, value };
}

const isDeniedHeader = (name : string) : boolean => {
    const lowerCaseName = name.toLowerCase();

    return DENIED_HEADERS.includes(lowerCaseName) || lowerCaseName.startsWith('proxy-');
}

const invalidOverride = (rawOverride : string, reason : string) : HeaderOverrideError => {
    // JSON.stringify escapes CR/LF and other control characters so the message stays on one line
    return new HeaderOverrideError(`Invalid --header-override ${JSON.stringify(rawOverride)}: ${reason}`);
}

/**
 * Returns a new header map with the overrides applied. The incoming map is left untouched because
 * it is also used for logging.
 *
 * Existing header names are matched case-insensitively and rewritten using their existing casing,
 * which avoids sending a duplicate header (for example both "Host" and "host") to the local server.
 */
const applyHeaderOverrides = (headers : Headers, overrides : HeaderOverride[]) : Headers => {
    const overriddenHeaders : Headers = { ...headers };

    for (const override of overrides) {
        const existingKey = Object.keys(overriddenHeaders).find(
            (key) => key.toLowerCase() === override.name.toLowerCase()
        );

        overriddenHeaders[existingKey ?? override.name] = override.value;
    }

    return overriddenHeaders;
}

export { HeaderOverride, HeaderOverrideError, applyHeaderOverrides, parseHeaderOverrides, validateHeaderOverrides };
