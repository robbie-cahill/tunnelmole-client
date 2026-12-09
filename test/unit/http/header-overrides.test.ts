import {
    applyHeaderOverrides,
    HeaderOverride,
    HeaderOverrideError,
    parseHeaderOverrides,
    validateHeaderOverrides
} from '../../../src/http/header-overrides.js';

const override = (name : string, value : string) : HeaderOverride => ({ name, value });

describe('parseHeaderOverrides', () => {
    it('parses a header name and value', () => {
        expect(parseHeaderOverrides(['Host: example.test'])).toEqual([
            override('Host', 'example.test')
        ]);
    });

    it('keeps colons that appear after the first one in the value', () => {
        expect(parseHeaderOverrides(['Authorization: Bearer a:b:c'])).toEqual([
            override('Authorization', 'Bearer a:b:c')
        ]);
    });

    it('trims whitespace around the name and the value', () => {
        expect(parseHeaderOverrides(['  X-Forwarded-Proto :   https   '])).toEqual([
            override('X-Forwarded-Proto', 'https')
        ]);
    });

    it('parses multiple overrides in the order they were given', () => {
        expect(parseHeaderOverrides(['Host: example.test', 'User-Agent: abcd'])).toEqual([
            override('Host', 'example.test'),
            override('User-Agent', 'abcd')
        ]);
    });

    it('rejects an override without a colon', () => {
        expect(() => parseHeaderOverrides(['Host example.test']))
            .toThrow(/Invalid --header-override "Host example.test": expected "Name: value"/);
    });

    it('rejects an empty header name', () => {
        expect(() => parseHeaderOverrides([': value']))
            .toThrow(/header name is empty/);
    });

    it('rejects an empty header value', () => {
        expect(() => parseHeaderOverrides(['Host: ']))
            .toThrow(/header value is empty/);
    });

    it('rejects header values containing CR or LF', () => {
        expect(() => parseHeaderOverrides(['Host: a\r\nX-Evil: 1']))
            .toThrow(/header value contains control characters/);
    });

    it('rejects invalid header names', () => {
        expect(() => parseHeaderOverrides(['Bad Name: v']))
            .toThrow(/is not a valid header name/);
    });

    it('rejects framing headers that the client manages', () => {
        expect(() => parseHeaderOverrides(['Content-Length: 5']))
            .toThrow(/is managed by Tunnelmole and cannot be overridden/);
    });

    it('rejects proxy headers', () => {
        expect(() => parseHeaderOverrides(['Proxy-Authorization: secret']))
            .toThrow(/is managed by Tunnelmole and cannot be overridden/);
    });

    it('throws a HeaderOverrideError', () => {
        expect(() => parseHeaderOverrides(['nope'])).toThrow(HeaderOverrideError);
    });
});

describe('validateHeaderOverrides', () => {
    it('accepts already parsed overrides', () => {
        expect(validateHeaderOverrides([
            override('Host', 'example.test')
        ])).toEqual([
            override('Host', 'example.test')
        ]);
    });

    it('rejects invalid overrides passed to the programmatic API', () => {
        expect(() => validateHeaderOverrides([override('Bad Name', 'value')]))
            .toThrow(/is not a valid header name/);
    });
});

describe('applyHeaderOverrides', () => {
    it('overrides an existing header without creating a second key', () => {
        const result = applyHeaderOverrides({ Host: 'tunnel.example', 'X-Other': 'yes' }, [
            override('Host', 'example.test')
        ]);

        expect(result).toEqual({
            Host: 'example.test',
            'X-Other': 'yes'
        });

        const keysForHost = Object.keys(result).filter((key) => key.toLowerCase() === 'host');
        expect(keysForHost).toHaveLength(1);
    });

    it('matches existing headers case-insensitively and keeps their casing', () => {
        const result = applyHeaderOverrides({ 'user-agent': 'original' }, [
            override('User-Agent', 'abcd')
        ]);

        expect(result).toEqual({ 'user-agent': 'abcd' });
    });

    it('matches a lowercase override name against an existing mixed case header', () => {
        const result = applyHeaderOverrides({ Host: 'google.com' }, [
            override('host', 'test.com')
        ]);

        expect(result).toEqual({ Host: 'test.com' });
    });

    it('adds a header that was not present using the override casing', () => {
        const result = applyHeaderOverrides({}, [
            override('X-Forwarded-Proto', 'https')
        ]);

        expect(result).toEqual({ 'X-Forwarded-Proto': 'https' });
    });

    it('applies multiple overrides', () => {
        const result = applyHeaderOverrides({
            Host: 'tunnel.example',
            'User-Agent': 'tunnelmole-test'
        }, [
            override('Host', 'example.test'),
            override('User-Agent', 'abcd')
        ]);

        expect(result).toEqual({
            Host: 'example.test',
            'User-Agent': 'abcd'
        });
    });

    it('returns the headers unchanged when there are no overrides', () => {
        const headers = {
            Host: 'original.example',
            'X-Test-Header': 'yes'
        };

        expect(applyHeaderOverrides(headers, [])).toEqual(headers);
    });

    it('leaves unrelated headers untouched and lets overrides win', () => {
        const headers = {
            Host: 'tunnel.example',
            'X-Keep-Me': 'unchanged',
            'X-Replace-Me': 'original'
        };

        const result = applyHeaderOverrides(headers, [
            override('X-Replace-Me', 'replaced')
        ]);

        expect(result).toEqual({
            Host: 'tunnel.example',
            'X-Keep-Me': 'unchanged',
            'X-Replace-Me': 'replaced'
        });
    });

    it('does not mutate the input headers', () => {
        const headers = {
            Host: 'tunnel.example',
            'X-Test': 'original'
        };
        const original = { ...headers };

        applyHeaderOverrides(headers, [
            override('Host', 'example.test'),
            override('X-Test', 'changed'),
            override('X-New', 'added')
        ]);

        expect(headers).toEqual(original);
    });
});
